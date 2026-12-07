# Design system — Pixel Price (OfertasTelefonos)

Synced from the project CSS plus the five sibling CSS sources authorized for
this sync. Every row records a value **found literally in a source**; nothing
invented, nothing omitted from the sources that the artboards rely on.

Sources read:

- `styles.css` (project)
- `index.html` (project — font loading facts only, listed under Typography)
- `/home/lagger/Documents/GitHub/inir/defaults/matugen/templates/firefox/materialfox.css`
- `/home/lagger/Documents/GitHub/inir/defaults/matugen/templates/steam/millennium-material.css`
- `/home/lagger/Documents/GitHub/inir/scripts/colors/templates/pear-desktop-finish.css`
- `/home/lagger/Documents/GitHub/inir/scripts/colors/templates/spotify-finish.css`
- `/home/lagger/Documents/GitHub/inir/scripts/colors/templates/spotify-tui-finish.css`

Matugen sources carry `{{…}}` template placeholders instead of resolved
colors; those placeholders are recorded as-is and are **not** usable as color
values in artboards.

## Colors

### Project palette (`styles.css` `:root`)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--ink` | `#f6f3ff` | Primary text, headings | `styles.css` |
| `--muted` | `#aaa7c2` | Secondary text, meta, labels | `styles.css` |
| `--bg` | `#15152b` | Page background (`color-scheme: dark`) | `styles.css` |
| `--panel` | `#20203b` | Cards, panels, tables | `styles.css` |
| `--panel-light` | `#292947` | Raised surface, gradient end | `styles.css` |
| `--line` | `#454565` | Borders, dividers, gridlines | `styles.css` |
| `--violet` | `#b9a1ff` | Accent, brand, link buttons | `styles.css` |
| `--mint` | `#a7f3d0` | Positive state, primary button | `styles.css` |
| `--yellow` | `#ffe084` | Focus outline, warnings, sources | `styles.css` |
| `--coral` | `#ff9a9a` | Footer accent | `styles.css` |

### Component literal colors (`styles.css`)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--ink-strong` | `#fff` | Strongest table/model text (declared as `var(--ink-strong, #fff)`) | `styles.css` |
| `topbar-fill` | `#15152bf2` | Translucent top bar/footer fill | `styles.css` |
| `row-divider` | `#41415b` | Table row separator | `styles.css` |
| `text-body` | `#cbc9dc` | Table cell body text | `styles.css` |
| `text-lede` | `#cac7dc` | Hero lede text | `styles.css` |
| `on-mint` | `#17162a` | Text on the mint primary button | `styles.css` |
| `shadow-solid` | `#0d0d1e` | Offset shadow color (panels, strips) | `styles.css` |
| `shadow-deep` | `#0d0d1d` | Phone shadow | `styles.css` |
| `violet-deep` | `#7560b5` | Brand-mark and link-button shadow | `styles.css` |
| `mint-deep` | `#527b71` | Primary button shadow | `styles.css` |
| `accent-border` | `#8270ba` | Featured card border, dashed bench note | `styles.css` |
| `series-blue` | `#8ec5ff` | Fourth chart series | `styles.css` |
| `disclaimer-line` | `#81744e` | Disclaimer dashed border | `styles.css` |
| `disclaimer-text` | `#cac5b1` | Disclaimer body text | `styles.css` |

### Data-series colors (`styles.css`)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `series-mint` | `var(--mint)` | Galaxy S23 series / swatch | `styles.css` |
| `series-violet` | `var(--violet)` | Galaxy S23 FE series / swatch | `styles.css` |
| `series-yellow` | `var(--yellow)` | Galaxy S23+ series | `styles.css` |

### Matugen template tokens (unresolved placeholders)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--mf-accent-color` | `{{colors.primary.default.hex}}` | Firefox accent (template, unresolved) | `…/inir/defaults/matugen/templates/firefox/materialfox.css` |
| `--mf-bg-color` | `{{colors.surface.default.hex}}` | Firefox background (template, unresolved) | `…/inir/defaults/matugen/templates/firefox/materialfox.css` |
| `--theme-color` | `"Matugen"` | Steam theme name label | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--hue-rotate` | `220deg` | Steam hue rotation | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |

### Material roles (`millennium-material.css`, all `rgb({{…}})` templates)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--md-sys-color-primary` | `rgb({{colors.app_accent.default.rgb}})` | Material primary role (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-primary` | `rgb({{colors.app_on_accent.default.rgb}})` | On-primary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-primary-container` | `rgb({{colors.app_accent_container.default.rgb}})` | Primary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-primary-container` | `rgb({{colors.on_primary_container.default.rgb}})` | On primary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-primary-fixed` | `rgb({{colors.primary_fixed.default.rgb}})` | Fixed primary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-primary-fixed-dim` | `rgb({{colors.primary_fixed_dim.default.rgb}})` | Fixed primary dim (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-primary-fixed` | `rgb({{colors.on_primary_fixed.default.rgb}})` | On fixed primary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-primary-fixed-variant` | `rgb({{colors.on_primary_fixed_variant.default.rgb}})` | On fixed primary variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-secondary` | `rgb({{colors.secondary.default.rgb}})` | Material secondary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-secondary` | `rgb({{colors.on_secondary.default.rgb}})` | On secondary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-secondary-container` | `rgb({{colors.secondary_container.default.rgb}})` | Secondary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-secondary-container` | `rgb({{colors.on_secondary_container.default.rgb}})` | On secondary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-secondary-fixed` | `rgb({{colors.secondary_fixed.default.rgb}})` | Fixed secondary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-secondary-fixed-dim` | `rgb({{colors.secondary_fixed_dim.default.rgb}})` | Fixed secondary dim (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-secondary-fixed` | `rgb({{colors.on_secondary_fixed.default.rgb}})` | On fixed secondary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-secondary-fixed-variant` | `rgb({{colors.on_secondary_fixed_variant.default.rgb}})` | On fixed secondary variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-tertiary` | `rgb({{colors.tertiary.default.rgb}})` | Material tertiary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-tertiary` | `rgb({{colors.on_tertiary.default.rgb}})` | On tertiary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-tertiary-container` | `rgb({{colors.tertiary_container.default.rgb}})` | Tertiary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-tertiary-container` | `rgb({{colors.on_tertiary_container.default.rgb}})` | On tertiary container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-tertiary-fixed` | `rgb({{colors.tertiary_fixed.default.rgb}})` | Fixed tertiary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-tertiary-fixed-dim` | `rgb({{colors.tertiary_fixed_dim.default.rgb}})` | Fixed tertiary dim (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-tertiary-fixed` | `rgb({{colors.on_tertiary_fixed.default.rgb}})` | On fixed tertiary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-tertiary-fixed-variant` | `rgb({{colors.on_tertiary_fixed_variant.default.rgb}})` | On fixed tertiary variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-error` | `rgb({{colors.error.default.rgb}})` | Material error (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-error` | `rgb({{colors.on_error.default.rgb}})` | On error (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-error-container` | `rgb({{colors.error_container.default.rgb}})` | Error container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-error-container` | `rgb({{colors.on_error_container.default.rgb}})` | On error container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-background` | `rgb({{colors.app_background.default.rgb}})` | Background (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-background` | `rgb({{colors.app_foreground.default.rgb}})` | On background (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface` | `rgb({{colors.app_background.default.rgb}})` | Surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-surface` | `rgb({{colors.app_foreground.default.rgb}})` | On surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-variant` | `rgb({{colors.app_surface_elevated.default.rgb}})` | Surface variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-on-surface-variant` | `rgb({{colors.app_subtext.default.rgb}})` | On surface variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-dim` | `rgb({{colors.app_background.default.rgb}})` | Dim surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-bright` | `rgb({{colors.app_surface_popup.default.rgb}})` | Bright surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-container-lowest` | `rgb({{colors.app_background.default.rgb}})` | Surface container lowest (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-container-low` | `rgb({{colors.app_surface.default.rgb}})` | Surface container low (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-container` | `rgb({{colors.app_surface.default.rgb}})` | Surface container (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-container-high` | `rgb({{colors.app_surface_elevated.default.rgb}})` | Surface container high (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-container-highest` | `rgb({{colors.app_surface_popup.default.rgb}})` | Surface container highest (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-outline` | `rgb({{colors.app_border.default.rgb}})` | Outline (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-outline-variant` | `rgb({{colors.app_border_subtle.default.rgb}})` | Outline variant (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-inverse-surface` | `rgb({{colors.inverse_surface.default.rgb}})` | Inverse surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-inverse-on-surface` | `rgb({{colors.inverse_on_surface.default.rgb}})` | On inverse surface (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-inverse-primary` | `rgb({{colors.inverse_primary.default.rgb}})` | Inverse primary (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-shadow` | `rgb({{colors.shadow.default.rgb}})` | Shadow role (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-scrim` | `rgb({{colors.scrim.default.rgb}})` | Scrim role (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-surface-tint` | `rgb({{colors.app_accent.default.rgb}})` | Surface tint (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |
| `--md-sys-color-source-color` | `rgb({{colors.source_color.default.rgb}})` | Source color (unresolved) | `…/inir/defaults/matugen/templates/steam/millennium-material.css` |

### Tinted and subdued layers (`spotify-finish.css`, `spotify-tui-finish.css`)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--background-tinted-base` | `rgba(var(--spice-rgb-text), 0.08)` | Quietest tinted fill | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--background-tinted-highlight` | `rgba(var(--spice-rgb-text), 0.12)` | Mid tinted fill | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--background-tinted-press` | `rgba(var(--spice-rgb-text), 0.16)` | Pressed tinted fill | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--essential-subdued` | `rgba(var(--spice-rgb-text), 0.3)` | Subdued essential content | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--decorative-subdued` | `rgba(var(--spice-rgb-text), 0.1)` | Decorative layer | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `field-tone` | `color-mix(in srgb, var(--spice-main) 72%, var(--spice-shadow))` | App field behind panes | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `scrollbar-rest` | `rgba(var(--spice-rgb-text), 0.22)` | Scrollbar handle at rest | `…/inir/scripts/colors/templates/spotify-finish.css`, `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `scrollbar-hover` | `rgba(var(--spice-rgb-text), 0.4)` | Scrollbar handle on hover | `…/inir/scripts/colors/templates/spotify-finish.css`, `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `progress-bg` | `rgba(var(--spice-rgb-text), 0.16)` | Progress track | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--spice-border-inactive` | `color-mix(in srgb, var(--spice-text) 22%, var(--spice-main))` | Resting pane border | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |

## Typography

### Declared font stacks

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--pixel` | `'Press Start 2P', 'Courier New', monospace` | Pixel display face (buttons, brand, tabs) | `styles.css` |
| `--body` | `'DM Sans', system-ui, sans-serif` | Body/UI face | `styles.css` |
| `--mono` | `'DM Mono', monospace` | Labels, prices, meta | `styles.css` |
| `--encore-title-font-stack` | `var(--inir-font), sans-serif` | Spotify title face | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--encore-body-font-stack` | `var(--inir-font), sans-serif` | Spotify body face | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--encore-variable-font-stack` | `var(--inir-font), sans-serif` | Spotify variable face | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--font-family` | `var(--inir-mono), "JetBrainsMono Nerd Font", "JetBrains Mono", monospace` | TUI monospace face | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `shell-typeface` | `var(--inir-font), "Roboto", sans-serif` | Shell face applied to the whole app | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |

Loading fact: `index.html` pulls `DM Sans`, `DM Mono` and `Press Start 2P`
from Google Fonts (`fonts.googleapis.com`). Artboards must never load remote
resources, so they render with the system fallbacks already present in the
declared stacks: `system-ui, sans-serif` and `monospace`.

### Type scale (`styles.css`)

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `type-display` | `clamp(38px, 5.8vw, 72px)` | `h1`, weight 800, line-height `.99`, letter-spacing `-.065em` | `styles.css` |
| `type-section` | `clamp(27px, 4vw, 43px)` | Section `h2`, letter-spacing `-.05em` | `styles.css` |
| `type-card` | `17px` | Card `h3` | `styles.css` |
| `type-lede` | `17px` | Hero lede, line-height `1.7` | `styles.css` |
| `type-section-note` | `14px` | Section intro paragraph, line-height `1.7` | `styles.css` |
| `type-table` | `13px` | Table cell text, line-height `1.55` | `styles.css` |
| `type-price` | `16px` `var(--mono)` | Price value | `styles.css` |
| `type-fine` | `11px` `var(--mono)` | Fine print / footnotes | `styles.css` |
| `type-eyebrow` | `9px` `var(--mono)` | Eyebrow label, letter-spacing `.1em` | `styles.css` |
| `type-label` | `8px` `var(--mono)` | Strip/table labels, letter-spacing `.08em`–`.1em` | `styles.css` |

## Spacing

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--inir-gap` | `8px` | Base shell gap between panes | `…/inir/scripts/colors/templates/spotify-finish.css` |
| `container-max` | `1180px` | Content max width | `styles.css` |
| `gutter` | `28px` | Section horizontal padding (desktop) | `styles.css` |
| `gutter-mobile` | `18px` | Section horizontal padding (≤620px) | `styles.css` |
| `gap-strip` | `24px` | Price strip item gap | `styles.css` |
| `gap-chart` | `16px` | Chart card grid gap | `styles.css` |
| `gap-chip` | `13px` | Card/chip grid gap | `styles.css` |
| `gap-hero` | `40px` | Hero column gap | `styles.css` |
| `section-space` | `28px` | Heading-to-content margin | `styles.css` |
| `page-bottom` | `24px` | Page content bottom padding before the island | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `island-inset` | `12px` | Floating sheet inset from left/right/bottom | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `pane-inset-margin` | `-10px 12px` | Pane pseudo-element margin | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `pane-inset-padding` | `0 5px` | Pane pseudo-element padding | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |

## Radius

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--inir-r-sheet` | `26px` | Floating sheet/player island | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--inir-r-plate` | `22px` | Plate level of the ladder | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `--inir-r-tile` | `14px` | Tiles, cards, artwork | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--inir-r-row` | `10px` | Rows, inputs, buttons, menus | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--inir-r-chip` | `7px` | Chips, thumbnails | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `--border-radius` | `10px` | TUI pane radius | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `tui-square-radius` | `6px` | TUI cards, tiles, chips, buttons, progress | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `progress-radius` | `4px` | Progress/scrollbar radius | `…/inir/scripts/colors/templates/spotify-finish.css`, `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `mini-progress-radius` | `3px` | Mini player progress bar | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `track-radius` | `2px` | Older player progress track | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `phone-radius` | `20px` | Phone illustration body | `styles.css` |
| `speaker-radius` | `3px` | Phone speaker slot | `styles.css` |
| `button-radius` | `4px` | Phone button | `styles.css` |
| `dot-radius` | `50%` | Camera dot / round controls | `styles.css`, `…/inir/scripts/colors/templates/pear-desktop-finish.css` |

## Shadows

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `sheet-shadow` | `0 10px 30px rgb(0 0 0 / 0.38)` | Floating sheet elevation | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `popup-shadow` | `0 6px 18px rgb(0 0 0 / 0.22)` | Popups/tooltips elevation | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `offset-panel` | `6px 6px 0 #0d0d1e` | Panels, strips, recommendation | `styles.css` |
| `offset-brand` | `4px 4px 0 #7560b5` | Brand mark | `styles.css` |
| `offset-button` | `5px 5px 0 #527b71` | Primary button | `styles.css` |
| `offset-link` | `3px 3px 0 #7560b5` | Link button | `styles.css` |
| `offset-card` | `4px 4px 0 #0d0d1e` | Chart cards | `styles.css` |
| `glow-mint` | `0 0 12px #a7f3d088` | Status dot glow | `styles.css` |
| `inset-hair` | `inset 0 0 0 2px #fff5` | Phone screen inner edge | `styles.css` |

## Component rules

| Rule | Value | Usage | Source |
| --- | --- | --- | --- |
| `focus-visible` | `outline: 3px solid var(--yellow); outline-offset: 4px` | Keyboard focus everywhere | `styles.css` |
| `skip-link` | Fixed `top: 8px; left: 8px`, revealed on `:focus` | First tab stop | `styles.css` |
| `sr-only` | Visually hidden utility | Accessible names for icon/blank cells | `styles.css` |
| `reduced-motion` | `animation-duration: .01ms; transition-duration: .01ms` under `prefers-reduced-motion: reduce` | Motion opt-out | `styles.css` |
| `breakpoint-lg` | `max-width: 900px` | Tablet reflow (grids collapse) | `styles.css` |
| `breakpoint-sm` | `max-width: 620px` | Phone reflow (tables become stacked rows) | `styles.css` |
| `tab-active` | Active tab: `--ink` text, `--line` border, `--panel` fill; tab strip separated by a `--line` rule | Filter/tab idiom | `styles.css` |
| `picker-chip` | Chip fill `--panel`, border `--line`; checked: border `--mint`, `box-shadow: 3px 3px 0 #0d0d1e`, `accent-color: var(--mint)` | Selection chips | `styles.css` |
| `empty-row` | Centered `--muted` message row in tables | Empty/missing state | `styles.css` |
| `link-button` | Violet fill, `--bg` text, `offset-link` shadow, translate on hover | Primary outbound action | `styles.css` |
| `price-tag` | Mint tint chip (`#a7f3d019`); warn variant yellow tint (`#ffe0841a`) | Price state label | `styles.css` |
| `source-link` | `--yellow` mono link, underline offset `3px`, hover `--mint` | Citations and sources | `styles.css` |
| `quiet-fills` | Controls are quiet fills, never outlines; `hr` and list dividers `border-color: transparent` | Shell control treatment | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `no-rules` | Nav bars/dividers: `border: 0; box-shadow: none` | Flat shell chrome | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `radius-application` | “tiles 14, rows 10, chips 7” applied per element role | Radius ladder in practice | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `tui-radius-application` | “cards 10, tiles and chips 6” applied per element role | TUI radius ladder in practice | `…/inir/scripts/colors/templates/spotify-tui-finish.css` |
| `island-sheet` | Floating sheet over the field: `--inir-r-sheet` radius, raised fill, `border: 0`, `sheet-shadow` | Detached panel pattern | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |
| `accent-container-active` | Active navigation item uses accent container fill + on-accent-container text | “Where you are is the accent’s container” | `…/inir/scripts/colors/templates/pear-desktop-finish.css` |
| `hover-quiet` | Hover raises tint one step (`.10 → .15`, `.22 → .4`) | Feedback without outlines | `…/inir/scripts/colors/templates/pear-desktop-finish.css`, `…/inir/scripts/colors/templates/spotify-finish.css` |

## Artboard policy (derived, not a token)

- Colors: only the project palette rows above (the matugen `{{…}}` rows have
  no resolved value and are never used as colors).
- Fonts: `system-ui, sans-serif` and `monospace` only — the system fallbacks
  of the declared stacks; no remote font loading.
- Motion: any transition must be neutralized under `prefers-reduced-motion`.
- Status is never color-only: every state carries a text label.
