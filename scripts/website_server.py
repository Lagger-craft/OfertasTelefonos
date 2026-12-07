"""Local website server with run-search and live stock-check endpoints.

Serves the static dashboard (index.html, script.js, styles.css, data/) and
adds POST /api/run-search, which executes scripts/update_prices.py once and
returns its outcome as JSON so the page can trigger a fresh price capture
for testing. GET /api/stock-check checks a linked store page through a strict
outbound allowlist and answers ``unknown`` when the store cannot be verified.
Localhost only: the handler must never be exposed beyond the bound loopback
address.
"""
from __future__ import annotations

import http.client
import json
import re
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit

REPO_ROOT = Path(__file__).resolve().parent.parent
COLLECTOR_SCRIPT = REPO_ROOT / "scripts" / "update_prices.py"
DEFAULT_SEARCH_TIMEOUT_S = 240

_search_lock = False  # only one collection at a time

# Server-side SSRF allowlist for outbound requests. It mirrors the merchant
# aliases used by dashboard-core.js's display allowlist, but it is deliberately
# separate: a URL that may be rendered in a link is not thereby safe to fetch.
OUTBOUND_HOSTS = frozenset({
    "reuse.cl",
    "www.reuse.cl",
    "reusecl.myshopify.com",
    "bodegaoportunidades.cl",
    "www.bodegaoportunidades.cl",
    "bogedaoportunidades.myshopify.com",
    "dlphone.cl",
    "www.dlphone.cl",
    "d8f7f8-76.myshopify.com",
    "comprala.cl",
    "www.comprala.cl",
    "comprala-cl.myshopify.com",
})
STOCK_USER_AGENT = "PixelPrice-StockCheck/1.0 (local price radar)"
STOCK_REQUEST_TIMEOUT_S = 8
STOCK_MAX_BYTES = 1_500_000
STOCK_CACHE_TTL_S = 15 * 60
STOCK_THROTTLE_S = 0.35
STOCK_MAX_HOPS = 3
STOCK_READ_CHUNK_BYTES = 65_536
STOCK_RATE_LIMIT_PAUSE_S = 600.0
_AVAILABILITY_RE = re.compile(
    r'"availability"\s*:\s*"https://schema\.org/(?P<state>OutOfStock|SoldOut|InStock)"',
    re.IGNORECASE,
)
_SHOPIFY_PATH_RE = re.compile(r"^/products/([^/?#]+?)/?$")
_stock_lock = threading.Lock()
_stock_cache: dict[str, tuple[str, str, str]] = {}
_stock_url_locks: dict[str, threading.Lock] = {}
_last_upstream_at = 0.0
_upstream_paused_until = 0.0  # monotonic deadline after a 429; guarded by _stock_lock

# Lock ordering: per-URL lock -> _stock_lock. Never acquire a per-URL lock
# while holding _stock_lock, and never hold _stock_lock across a sleep, an
# upstream fetch, or any other I/O. The per-URL lock may span that URL's
# fetch so concurrent checks of the same URL dedupe; other URLs are free.


def _normalize_host(host: str | None) -> str | None:
    if not host:
        return None
    try:
        return host.lower().rstrip(".").encode("idna").decode("ascii")
    except UnicodeError:
        return None


def _validate_outbound_url(url: str | None) -> tuple[str | None, str | None]:
    """Return a canonical https URL or a rejection reason, before any I/O."""
    if not isinstance(url, str) or not url.strip():
        return None, "url requerida"
    try:
        parts = urlsplit(url.strip())
        if parts.scheme.lower() != "https":
            return None, "solo https"
        if parts.username or parts.password:
            return None, "credenciales no permitidas"
        try:
            port = parts.port
        except ValueError:
            return None, "puerto no permitido"
        if port not in (None, 443):
            return None, "puerto no permitido"
        host = _normalize_host(parts.hostname)
        if host not in OUTBOUND_HOSTS:
            return None, "host no permitido"
        return parts._replace(netloc=host).geturl(), None
    except ValueError:
        return None, "url inválida"


def _http_get(url: str) -> dict:
    """One bounded GET, no redirects and no cookies or credentials.

    Validation is repeated here so a future internal caller cannot open an
    arbitrary host by skipping the handler's check. The 8 s budget is a
    cumulative deadline for this GET, not a per-socket-operation timeout.
    """
    canonical, error = _validate_outbound_url(url)
    if error or canonical is None:
        raise ValueError(error or "url inválida")
    parts = urlsplit(canonical)
    target = parts.path or "/"
    if parts.query:
        target += "?" + parts.query
    deadline = time.monotonic() + STOCK_REQUEST_TIMEOUT_S
    connection = http.client.HTTPSConnection(
        parts.hostname, parts.port or 443,
        timeout=max(0.001, deadline - time.monotonic()))
    try:
        connection.request("GET", target, headers={
            "User-Agent": STOCK_USER_AGENT,
            "Accept": "application/json,text/html;q=0.9,*/*;q=0.8",
            "Connection": "close",
        })
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("tiempo de espera agotado")
        if connection.sock is not None:
            connection.sock.settimeout(remaining)
        response = connection.getresponse()
        body = bytearray()
        truncated = False
        while len(body) < STOCK_MAX_BYTES:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                truncated = True
                break
            if connection.sock is not None:
                connection.sock.settimeout(remaining)
            chunk = response.read(min(STOCK_READ_CHUNK_BYTES,
                                      STOCK_MAX_BYTES - len(body) + 1))
            if not chunk:
                break
            room = STOCK_MAX_BYTES - len(body)
            if len(chunk) > room:
                body.extend(chunk[:room])
                truncated = True
                break
            body.extend(chunk)
        return {
            "status": response.status,
            "headers": {key.lower(): value for key, value in response.getheaders()},
            "body": bytes(body),
            "truncated": truncated,
        }
    finally:
        connection.close()


def _throttle(seconds: float) -> None:
    if seconds > 0:
        time.sleep(seconds)


def _reserve_upstream_slot() -> float:
    """Reserve the next outbound slot under _stock_lock; return the wait.

    Only bookkeeping is done while locked: the caller sleeps and fetches
    after releasing the lock, so unrelated cache hits never queue behind I/O.
    """
    global _last_upstream_at
    with _stock_lock:
        now = time.monotonic()
        slot = max(now, _last_upstream_at + STOCK_THROTTLE_S)
        _last_upstream_at = slot
        return max(0.0, slot - now)


def _throttle_upstream() -> None:
    """Spacing between actual outbound GETs, including redirects and probes."""
    _throttle(_reserve_upstream_slot())


def _shopify_probe_url(validated_url: str) -> str | None:
    parts = urlsplit(validated_url)
    match = _SHOPIFY_PATH_RE.match(parts.path)
    if not match:
        return None
    handle = re.sub(r"\.js$", "", match.group(1), flags=re.IGNORECASE)
    if not handle:
        return None
    return parts._replace(path=f"/products/{handle}.js", query="", fragment="").geturl()


def _resolve_upstream(url: str) -> tuple[tuple[str, dict] | None, str | None]:
    """Fetch with manual redirects, revalidating every hop."""
    global _upstream_paused_until
    current = url
    for hop in range(STOCK_MAX_HOPS):
        validated, error = _validate_outbound_url(current)
        if error:
            return None, "redirect_no_permitido" if hop else error
        with _stock_lock:
            paused_until = _upstream_paused_until
        if time.monotonic() < paused_until:
            # Collector rule: a 429 is never retried; the whole endpoint
            # stands down until the store's limit window passes.
            return None, "rate_limited"
        _throttle_upstream()
        response = _http_get(validated)
        if int(response.get("status", 0)) == 429:
            with _stock_lock:
                _upstream_paused_until = time.monotonic() + STOCK_RATE_LIMIT_PAUSE_S
            return None, "rate_limited"
        location = response.get("headers", {}).get("location")
        if response.get("status") in (301, 302, 303, 307, 308) and location:
            if hop == STOCK_MAX_HOPS - 1:
                return None, "demasiadas_redirecciones"
            current = urljoin(validated, location)
            continue
        return (validated, response), None
    return None, "demasiadas_redirecciones"


def _parse_shopify(response: dict, variant_id: str | None) -> tuple[str | None, str | None, bool]:
    """Return (state, detail, definitive) from a Shopify product .js file."""
    if response.get("truncated"):
        return "unknown", "respuesta_incompleta", True
    headers = response.get("headers", {})
    if "json" not in str(headers.get("content-type", "")).lower():
        return None, "shopify_no_json", False
    if not (200 <= int(response.get("status", 0)) < 300):
        return None, "shopify_status", False
    try:
        payload = json.loads(response.get("body", b"").decode("utf-8", "replace"))
    except (AttributeError, UnicodeError, ValueError):
        return None, "shopify_parse_error", False
    variants = payload.get("variants") if isinstance(payload, dict) else None
    if not isinstance(variants, list):
        return None, "shopify_sin_variantes", False
    if variant_id:
        match = next((item for item in variants
                      if isinstance(item, dict) and str(item.get("id")) == variant_id), None)
        if match is None:
            return "unknown", "variant_no_encontrado", True
        available = match.get("available")
        if not isinstance(available, bool):
            return "unknown", "variant_sin_estado", True
        return "in_stock" if available else "out_of_stock", None, True
    available = [item.get("available") for item in variants if isinstance(item, dict)]
    return "in_stock" if any(item is True for item in available) else "out_of_stock", None, True


def _parse_jsonld(response: dict) -> tuple[str, str | None, str]:
    """Return (state, detail, source) from a store HTML document."""
    if response.get("truncated"):
        return "unknown", "respuesta_incompleta", "jsonld"
    headers = response.get("headers", {})
    if "html" not in str(headers.get("content-type", "")).lower():
        return "unknown", "no_html", "jsonld"
    if not (200 <= int(response.get("status", 0)) < 300):
        return "unknown", "upstream_status", "jsonld"
    text = response.get("body", b"").decode("utf-8", "replace")
    states = [match.group("state").lower()
              for match in _AVAILABILITY_RE.finditer(text)]
    if any(state in ("outofstock", "soldout") for state in states):
        return "out_of_stock", None, "jsonld"
    if "instock" in states:
        return "in_stock", None, "jsonld"
    return "unknown", "sin_marcador", "jsonld"


def _lookup_stock(url: str) -> dict:
    validated, error = _validate_outbound_url(url)
    if error:
        return {"state": "unknown", "source": "unknown", "detail": error}
    variant_ids = parse_qs(urlsplit(validated).query).get("variant", [])
    variant_id = variant_ids[0] if variant_ids else None
    probe = _shopify_probe_url(validated)
    if probe:
        resolved, redirect_error = _resolve_upstream(probe)
        if resolved:
            state, detail, definitive = _parse_shopify(resolved[1], variant_id)
            if definitive:
                return {"state": state, "source": "shopify-variant", "detail": detail}
        elif redirect_error in ("redirect_no_permitido", "rate_limited"):
            return {"state": "unknown", "source": "unknown", "detail": redirect_error}
        # A missing/broken .js probe falls through to the page's JSON-LD.
    resolved, redirect_error = _resolve_upstream(validated)
    if not resolved:
        return {"state": "unknown", "source": "unknown",
                "detail": redirect_error or "upstream_error"}
    state, detail, source = _parse_jsonld(resolved[1])
    return {"state": state, "source": source, "detail": detail}


def _cache_is_fresh(checked_at: str, now: datetime) -> bool:
    try:
        stamp = datetime.fromisoformat(str(checked_at).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return False
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return 0 <= (now - stamp).total_seconds() < STOCK_CACHE_TTL_S


def _check_stock(url: str) -> dict:
    """Cached, throttled lookup; the global lock never covers network I/O."""
    def cached_response() -> dict | None:
        cached = _stock_cache.get(url)
        if not cached or not _cache_is_fresh(cached[2], datetime.now(timezone.utc)):
            return None
        state, source, checked_at = cached
        return {"ok": True, "url": url, "state": state,
                "source": source, "checked_at": checked_at}

    # Fast path: a fresh hit returns without waiting on any other URL.
    with _stock_lock:
        hit = cached_response()
        if hit is not None:
            return hit
        url_lock = _stock_url_locks.get(url)
        if url_lock is None:
            url_lock = threading.Lock()
            _stock_url_locks[url] = url_lock

    # Only checks of this same URL serialize; the per-URL lock may span its
    # fetch, but _stock_lock is always released before sleeping or fetching.
    with url_lock:
        with _stock_lock:
            hit = cached_response()
            if hit is not None:
                return hit
        try:
            result = _lookup_stock(url)
        except Exception:  # upstream failures are answers, never endpoint errors
            result = {"state": "unknown", "source": "unknown", "detail": "error de upstream"}
        checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with _stock_lock:
            _stock_cache[url] = (result["state"], result["source"], checked_at)
            response = {"ok": True, "url": url, "state": result["state"],
                        "source": result["source"], "checked_at": checked_at}
            if result.get("detail"):
                response["detail"] = result["detail"]
            return response


def run_search(collector_script: str = str(COLLECTOR_SCRIPT), timeout: int = DEFAULT_SEARCH_TIMEOUT_S,
               extra_args: list[str] | None = None) -> dict:
    """Run the price collector once and return a JSON-serializable outcome."""
    started = time.monotonic()
    tail = ""
    exit_code: int | None = None
    try:
        completed = subprocess.run(
            [sys.executable, collector_script, *(extra_args or [])],
            cwd=str(REPO_ROOT), capture_output=True, text=True, timeout=timeout,
        )
        exit_code = completed.returncode
        output = (completed.stdout or "") + (completed.stderr or "")
        tail = "\n".join(output.strip().splitlines()[-12:])
    except subprocess.TimeoutExpired:
        tail = f"La búsqueda superó {timeout} s y se canceló."
    except Exception as error:  # report anything unexpected without crashing the handler
        tail = f"Error al iniciar el collector: {error}"
    duration = round(time.monotonic() - started, 1)
    return {
        "ok": exit_code == 0,
        "exit_code": exit_code,
        "duration_s": duration,
        "tail": tail,
        "finished_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


class WebsiteHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Always revalidate: without this the browser's heuristic freshness
        # (10% of Last-Modified age) serves stale script.js/styles.css after
        # an edit, and the page silently runs the old code.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):  # noqa: N802 (stdlib naming)
        parts = urlsplit(self.path)
        if parts.path != "/api/stock-check":
            super().do_GET()
            return
        values = parse_qs(parts.query, keep_blank_values=True)
        url = values.get("url", [None])[0]
        _, error = _validate_outbound_url(url)
        if error:
            self._send_json(400, {"ok": False, "error": error})
            return
        self._send_json(200, _check_stock(url))

    def do_POST(self):  # noqa: N802 (stdlib naming)
        global _search_lock
        if self.path != "/api/run-search":
            self._send_json(404, {"ok": False, "tail": "Endpoint no reconocido."})
            return
        if _search_lock:
            self._send_json(409, {"ok": False, "tail": "Ya hay una búsqueda ejecutándose; esperá a que termine."})
            return
        _search_lock = True
        try:
            self._send_json(200, run_search())
        finally:
            _search_lock = False

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # quieter console for the dev server
        pass


def build_server(port: int, directory: str = str(REPO_ROOT)) -> ThreadingHTTPServer:
    handler = partial(WebsiteHandler, directory=directory)
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    server.daemon_threads = True
    return server


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    port = int(argv[0]) if argv else 8000
    server = build_server(port)
    print(f"Sirviendo la web en http://localhost:{port}/ (Ctrl+C para detener)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
