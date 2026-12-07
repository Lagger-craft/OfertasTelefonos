"""Tests for the website server's search and stock-check endpoints (S6-S7, S12)."""
import json
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import website_server  # noqa: E402


def _stub_script(tmp: Path, body: str) -> str:
    script = tmp / "stub.py"
    script.write_text(body)
    return str(script)


class RunSearchTests(unittest.TestCase):
    def test_successful_search_returns_structured_result(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            stub = _stub_script(tmp_dir := Path(tmp_dir), "print('collected 4 offers')\n")
            result = website_server.run_search(stub, timeout=30)
            self.assertTrue(result["ok"])
            self.assertEqual(result["exit_code"], 0)
            self.assertIn("collected 4 offers", result["tail"])
            self.assertGreaterEqual(result["duration_s"], 0.0)
            self.assertIn("finished_at", result)

    def test_failing_search_reports_error_and_keeps_keys(self):
        with tempfile.TemporaryDirectory() as tmp:
            stub = _stub_script(Path(tmp), "import sys; sys.stderr.write('boom'); sys.exit(3)\n")
            result = website_server.run_search(stub, timeout=30)
            self.assertFalse(result["ok"])
            self.assertEqual(result["exit_code"], 3)
            self.assertIn("boom", result["tail"])
            for key in ("exit_code", "duration_s", "tail", "finished_at"):
                self.assertIn(key, result)

    def test_serialized_result_is_json_safe(self):
        with tempfile.TemporaryDirectory() as tmp:
            stub = _stub_script(Path(tmp), "print('ok')\n")
            result = website_server.run_search(stub, timeout=30)
            json.dumps(result)  # must not raise

    def test_hung_search_is_killed_by_timeout(self):
        with tempfile.TemporaryDirectory() as tmp:
            stub = _stub_script(Path(tmp), "import time; time.sleep(10)\n")
            started = time.monotonic()
            result = website_server.run_search(stub, timeout=1)
            self.assertFalse(result["ok"])
            self.assertLess(time.monotonic() - started, 9)
            self.assertTrue(result["tail"])


def _stock_response(status=200, body=b"", content_type="text/html; charset=utf-8",
                    location=None):
    """Fixture in the shape returned by the patched outbound fetcher."""
    headers = {}
    if content_type:
        headers["content-type"] = content_type
    if location:
        headers["location"] = location
    if isinstance(body, str):
        body = body.encode("utf-8")
    return {"status": status, "headers": headers, "body": body}


def _availability_html(*markers):
    payload = " ".join(
        '"availability":"https://schema.org/%s"' % marker for marker in markers)
    body = ('<html><body><script type="application/ld+json">'
            '{"@type":"Product", ' + payload + '}'
            '</script></body></html>')
    return _stock_response(body=body)


def _shopify_json(variants):
    return _stock_response(status=200, body=json.dumps({"variants": variants}),
                          content_type="application/json; charset=utf-8")


class _FakeClock:
    """Monotonic clock advanced by fake reads; no real time or network."""

    def __init__(self, start=1000.0):
        self.now = start

    def monotonic(self):
        return self.now

    def advance(self, seconds):
        self.now += seconds


class HttpGetBoundaryTests(unittest.TestCase):
    """Defense in depth and the cumulative read deadline of the raw GET."""

    def test_http_get_revalidates_outbound_url_without_connecting(self):
        with mock.patch.object(website_server.http.client, "HTTPSConnection") as connection:
            with self.assertRaises(ValueError):
                website_server._http_get("https://evil.example/x")
        connection.assert_not_called()

    def test_http_get_stops_reading_at_cumulative_deadline(self):
        clock = _FakeClock()
        marker = b'"availability":"https://schema.org/InStock"'
        response = mock.Mock()
        response.status = 200
        response.getheaders.return_value = [("Content-Type", "text/html")]

        def read(_amount):
            clock.advance(3.0)
            return marker

        response.read.side_effect = read
        connection = mock.Mock()
        connection.getresponse.return_value = response
        fake_time = mock.Mock()
        fake_time.monotonic.side_effect = clock.monotonic
        fake_time.sleep.side_effect = lambda _seconds: None

        with mock.patch.object(website_server.http.client, "HTTPSConnection",
                               return_value=connection) as factory, \
                mock.patch.object(website_server, "time", fake_time):
            result = website_server._http_get("https://reuse.cl/collections/a")

        connection.request.assert_called_once()
        self.assertLessEqual(factory.call_args.kwargs["timeout"],
                             website_server.STOCK_REQUEST_TIMEOUT_S)
        self.assertTrue(result["truncated"])
        self.assertEqual(response.read.call_count, 3)
        self.assertEqual(website_server._parse_jsonld(result)[0], "unknown")
        connection.close.assert_called_once()


class StockCheckEndpointTests(unittest.TestCase):
    """S12: a link's stock is checked by the local server, never guessed."""

    def setUp(self):
        getattr(website_server, "_stock_cache", {}).clear()
        if hasattr(website_server, "_last_upstream_at"):
            website_server._last_upstream_at = 0.0
        if hasattr(website_server, "_upstream_paused_until"):
            website_server._upstream_paused_until = 0.0
        self.fetch_patch = mock.patch.object(website_server, "_http_get", create=True)
        self.fetch = self.fetch_patch.start()
        self.addCleanup(self.fetch_patch.stop)
        self.server = website_server.build_server(0)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self._stop_server)

    def _stop_server(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)

    def _request(self, target):
        url = ("http://127.0.0.1:%d/api/stock-check?url=%s"
               % (self.server.server_address[1], urllib.parse.quote(target, safe="")))
        try:
            with urllib.request.urlopen(url, timeout=5) as response:
                return response.status, response.read().decode("utf-8")
        except urllib.error.HTTPError as error:
            try:
                return error.code, error.read().decode("utf-8")
            finally:
                error.close()

    def _get(self, target):
        status, body = self._request(target)
        try:
            payload = json.loads(body)
        except ValueError:
            payload = None
        return status, payload or {}

    def _assert_rejected_without_fetch(self, target):
        status, payload = self._get(target)
        self.assertEqual(status, 400, target)
        self.assertFalse(payload.get("ok"), target)
        self.assertTrue(payload.get("error"), target)
        self.assertNotIn("state", payload, target)
        self.fetch.assert_not_called()

    def test_missing_url_is_rejected_without_fetch(self):
        status, body = self._request("")
        self.assertEqual(status, 400)
        self.fetch.assert_not_called()
        self.assertIn("ok", body)

    def test_plain_http_is_rejected_without_fetch(self):
        self._assert_rejected_without_fetch("http://reuse.cl/products/a")

    def test_foreign_host_is_rejected_without_fetch(self):
        self._assert_rejected_without_fetch("https://evil.example/x")

    def test_userinfo_is_rejected_without_fetch(self):
        self._assert_rejected_without_fetch("https://user:pass@reuse.cl/products/a")

    def test_non_443_port_is_rejected_without_fetch(self):
        self._assert_rejected_without_fetch("https://reuse.cl:8443/products/a")

    def test_allowlisted_host_is_fetched_and_reported(self):
        target = "https://www.bodegaoportunidades.cl/collections/samsung"
        self.fetch.return_value = _availability_html("InStock")
        status, payload = self._get(target)
        self.assertEqual(status, 200)
        self.assertTrue(payload.get("ok"))
        self.assertEqual(payload.get("url"), target)
        self.assertEqual(payload.get("state"), "in_stock")
        self.assertEqual(payload.get("source"), "jsonld")
        self.assertTrue(payload.get("checked_at"))
        self.fetch.assert_called_once_with(target)

    def test_shopify_variant_available_true_is_in_stock(self):
        self.fetch.return_value = _shopify_json([{"id": 123, "available": True}])
        status, payload = self._get("https://reuse.cl/products/s23?variant=123")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "in_stock")
        self.assertEqual(payload.get("source"), "shopify-variant")
        self.fetch.assert_called_once_with("https://reuse.cl/products/s23.js")

    def test_shopify_variant_available_false_is_out_of_stock(self):
        self.fetch.return_value = _shopify_json([{"id": 123, "available": False}])
        status, payload = self._get("https://dlphone.cl/products/s23?variant=123")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "out_of_stock")
        self.assertEqual(payload.get("source"), "shopify-variant")

    def test_shopify_variant_absent_from_json_is_unknown(self):
        self.fetch.return_value = _shopify_json([{"id": 999, "available": True}])
        status, payload = self._get("https://reuse.cl/products/s23?variant=123")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "unknown")
        self.assertTrue(payload.get("detail"))
        self.fetch.assert_called_once_with("https://reuse.cl/products/s23.js")

    def test_shopify_without_variant_id_uses_any_available_rule(self):
        self.fetch.return_value = _shopify_json([
            {"id": 1, "available": False}, {"id": 2, "available": True}])
        status, payload = self._get("https://comprala-cl.myshopify.com/products/a")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "in_stock")
        self.assertEqual(payload.get("source"), "shopify-variant")
        self.fetch.return_value = _shopify_json([{"id": 1, "available": False}])
        second = self._get("https://comprala-cl.myshopify.com/products/b")[1]
        self.assertEqual(second.get("state"), "out_of_stock")

    def test_jsonld_out_of_stock_marker_wins(self):
        self.fetch.return_value = _availability_html("OutOfStock", "InStock")
        status, payload = self._get("https://bodegaoportunidades.cl/collections/samsung")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "out_of_stock")
        self.assertEqual(payload.get("source"), "jsonld")

    def test_jsonld_soldout_marker_is_out_of_stock(self):
        self.fetch.return_value = _availability_html("SoldOut")
        payload = self._get("https://www.dlphone.cl/collections/phones")[1]
        self.assertEqual(payload.get("state"), "out_of_stock")

    def test_jsonld_in_stock_marker_is_in_stock(self):
        self.fetch.return_value = _availability_html("InStock")
        payload = self._get("https://www.comprala.cl/collections/phones")[1]
        self.assertEqual(payload.get("state"), "in_stock")
        self.assertEqual(payload.get("source"), "jsonld")

    def test_page_without_availability_marker_is_unknown(self):
        self.fetch.return_value = _stock_response(body="<html><body>sin stock data</body></html>")
        status, payload = self._get("https://reuse.cl/collections/phones")
        self.assertEqual(status, 200)
        self.assertTrue(payload.get("ok"))
        self.assertEqual(payload.get("state"), "unknown")
        self.assertTrue(payload.get("detail"))

    def test_non_html_response_is_unknown(self):
        body = '"availability":"https://schema.org/InStock"'
        self.fetch.return_value = _stock_response(body=body, content_type="application/json")
        payload = self._get("https://reuse.cl/collections/phones")[1]
        self.assertTrue(payload.get("ok"))
        self.assertEqual(payload.get("state"), "unknown")

    def test_upstream_exception_still_answers_unknown(self):
        self.fetch.side_effect = TimeoutError("timeout")
        status, payload = self._get("https://reuse.cl/collections/phones")
        self.assertEqual(status, 200)
        self.assertTrue(payload.get("ok"))
        self.assertEqual(payload.get("state"), "unknown")
        self.assertTrue(payload.get("detail"))
        self.assertNotIn("error", payload)

    def test_redirect_to_foreign_host_is_not_followed(self):
        self.fetch.return_value = _stock_response(
            status=302, body=b"", location="https://evil.example/products/a")
        status, payload = self._get("https://reuse.cl/collections/phones")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "unknown")
        self.fetch.assert_called_once_with("https://reuse.cl/collections/phones")

    def test_same_host_redirect_is_followed_manually(self):
        self.fetch.side_effect = [
            _stock_response(status=302, location="https://www.reuse.cl/collections/phones"),
            _availability_html("InStock"),
        ]
        status, payload = self._get("https://reuse.cl/collections/phones")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "in_stock")
        self.assertEqual(self.fetch.call_count, 2)

    def test_cached_answer_skips_the_fetcher(self):
        self.fetch.return_value = _availability_html("OutOfStock")
        first = self._get("https://reuse.cl/collections/phones")[1]
        second = self._get("https://reuse.cl/collections/phones")[1]
        self.assertEqual(first.get("state"), "out_of_stock")
        self.assertEqual(second.get("state"), "out_of_stock")
        self.assertEqual(second.get("checked_at"), first.get("checked_at"))
        self.fetch.assert_called_once_with("https://reuse.cl/collections/phones")

    def test_cached_hit_is_not_blocked_by_unrelated_upstream(self):
        gate_started = threading.Event()
        release_gate = threading.Event()

        def slow_fetch(_url):
            gate_started.set()
            release_gate.wait(timeout=2)
            return _availability_html("InStock")

        cached_url = "https://reuse.cl/collections/cached"
        slow_url = "https://www.reuse.cl/collections/slow"
        website_server._stock_cache[cached_url] = (
            "out_of_stock", "jsonld",
            datetime.now(timezone.utc).isoformat(timespec="seconds"),
        )
        self.fetch.side_effect = slow_fetch
        outcome = {}

        def request_slow_url():
            try:
                outcome["response"] = self._get(slow_url)
            except Exception as error:  # surfaced through outcome below
                outcome["error"] = error

        worker = threading.Thread(target=request_slow_url, daemon=True)
        worker.start()
        self.addCleanup(release_gate.set)
        self.addCleanup(lambda: worker.join(timeout=5))
        self.assertTrue(gate_started.wait(timeout=2))

        started = time.monotonic()
        status, payload = self._get(cached_url)
        elapsed = time.monotonic() - started

        self.assertLess(elapsed, 0.5, "fresh unrelated cache hit waited on upstream I/O")
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "out_of_stock")
        self.assertFalse(release_gate.is_set())
        release_gate.set()
        worker.join(timeout=5)
        self.assertNotIn("error", outcome)
        self.assertEqual(outcome["response"][1].get("state"), "in_stock")

    def test_normalization_maps_only_to_allowlisted_dns_name(self):
        for target in ("https://REUSE.CL./products/a",
                       "https://ＲＥＵＳＥ．ＣＬ./products/a"):
            with self.subTest(target=target):
                website_server._stock_cache.clear()
                self.fetch.reset_mock()
                self.fetch.return_value = _shopify_json([{"id": 1, "available": True}])
                status, payload = self._get(target)
                self.assertEqual(status, 200)
                self.assertEqual(payload.get("state"), "in_stock")
                self.fetch.assert_called_once()
                fetched = urllib.parse.urlsplit(self.fetch.call_args.args[0])
                self.assertEqual(fetched.hostname, "reuse.cl")

    def test_encoded_host_credentials_ipv6_and_schemes_rejected(self):
        for target in (
            "https://%72euse.cl/products/a",
            "https://reuse%2ecl/products/a",
            "https://allowed@evil.example/products/a",
            "https://[::1]/products/a",
            "file:///etc/passwd",
            "ftp://reuse.cl/x",
        ):
            with self.subTest(target=target):
                self._assert_rejected_without_fetch(target)

    def test_redirect_chain_capped_at_three_fetches(self):
        target = "https://reuse.cl/collections/a"
        self.fetch.side_effect = [
            _stock_response(status=302, location=target),
            _stock_response(status=302, location=target),
            _stock_response(status=302, location=target),
        ]
        status, payload = self._get(target)
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("state"), "unknown")
        self.assertEqual(payload.get("detail"), "demasiadas_redirecciones")
        self.assertEqual(self.fetch.call_count, 3)

    def test_upstream_exception_body_leaks_no_paths_or_traceback(self):
        self.fetch.side_effect = TimeoutError("boom /home/secret")
        status, body = self._request("https://reuse.cl/collections/a")
        self.assertEqual(status, 200)
        payload = json.loads(body)
        self.assertEqual(payload.get("state"), "unknown")
        self.assertEqual(payload.get("detail"), "error de upstream")
        self.assertNotIn("Traceback", body)
        self.assertNotIn("/home/", body)

    def test_rate_limit_pauses_upstream_and_stays_honest(self):
        """A 429 stops ALL upstream checks (collector rule: never retried)."""
        self.fetch.return_value = _stock_response(
            status=429, body=b"local_rate_limited", content_type="text/plain")
        status, payload = self._get("https://reuse.cl/products/a")
        self.assertEqual(status, 200)
        self.assertEqual((payload["state"], payload["detail"]),
                         ("unknown", "rate_limited"))
        self.assertEqual(self.fetch.call_count, 1)
        # While the pause window is open, a different URL must not cause I/O.
        status, payload = self._get("https://dlphone.cl/products/b")
        self.assertEqual(status, 200)
        self.assertEqual((payload["state"], payload["detail"]),
                         ("unknown", "rate_limited"))
        self.assertEqual(self.fetch.call_count, 1)

    def test_api_response_keeps_no_cache_header(self):
        self.fetch.return_value = _availability_html("InStock")
        target = "https://reuse.cl/collections/a"
        url = ("http://127.0.0.1:%d/api/stock-check?url=%s"
               % (self.server.server_address[1], urllib.parse.quote(target, safe="")))
        with urllib.request.urlopen(url, timeout=5) as response:
            self.assertEqual(response.status, 200)
            self.assertEqual(response.headers.get("Cache-Control"), "no-cache")
            self.assertEqual(response.headers.get("Content-Type"),
                             "application/json; charset=utf-8")
            response.read()


if __name__ == "__main__":
    unittest.main()
