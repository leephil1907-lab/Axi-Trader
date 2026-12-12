# Reference media — provenance and rules

Assets under `public/media/axi/` were captured from the reference site
(`https://www.axi.com/int`) so the build matches it instead of inventing imagery.

**Nothing here is generated.** Every file is a byte-for-byte capture of an asset the
reference serves, re-encoded only to a web-appropriate size. No stock photos, no AI
imagery, no placeholder art.

## How it was captured

- `curl -L` against `media.axiglobal.net` with the reference page as `Referer`.
- 369 files fetched; 377 unique URLs in total (8 HEVC `.mov` encodes skipped — the
  `.webm` versions cover the same content at lower weight).
- Each asset exists upstream in a responsive ladder
  (`thumbnail_` / `small_` / `medium_` / `large_` / `xlarge_` / `xxlarge_` / `qhd_` / `uhd_`).
  For each logical asset the **largest sane variant** was kept and the rest discarded.
- Re-encoded to JPEG at the sizes below to keep the repo at ~7.5 MB rather than 31 MB.

## What is installed

| Path | Source asset | Size | Used on |
|---|---|---|---|
| `hero/climber-1440.webm` | `climber_webm_1440` | 1.4 MB | Homepage hero video (≤2559px) |
| `hero/climber-2560.webm` | `climber_webm_2560` | 1.4 MB | Homepage hero video (≥2560px) |
| `hero/climber-poster.jpg` | `climber_poster_2560` | 2560×832 | Hero fallback frame |
| `hero/traders-1440.webm`, `-2560.webm`, `traders-poster.jpg` | `traders_*` | — | Reserved for the second hero slide |
| `hero/hero.jpg` | `1_Dekstop_APAC_poster` | 2440×882 | Spare hero still |
| `products/forex.jpg` | `element_3` | 1354×862 | Product tile |
| `products/indices.jpg` | `enhanced_image_1` | 334×376 | Product tile |
| `products/{shares,etf,commodities,crypto,perpetuals}.jpg` | `*_CF_Ds` / `shares_trade_Fi` / `PO_CF_Ds` | 668×836 | Product tiles |
| `platforms/trading-247.jpg` | `Desktop_Trad_Fi` | 2000×652 | Session coverage band |
| `platforms/{mt4,mt5}.jpg` | `mt4_landscape` / `meta_trader_5_landscape` | 2000×416 | Platform cards |
| `platforms/margin.jpg` | `IMG_Slot` | 1128×800 | Available (Claude/MCP) |
| `climb/ridge.jpg`, `climb/phone.jpg` | `Desktop_19`, `Desktop_35` | 2560×870 / 2000×650 | Available |
| `people/app-hand.jpg`, `app-chart.jpg` | `Mobile_30`, `Mobile_29` | 750×1362 | Copy trading card |
| `select/edge-score.jpg` | `Frame_2147204760` | 514×234 | Available (Axi Select) |
| `mancity/banner.jpg` | `man_city_banner_desktop` | 2264×1000 | Partnership block |
| `icons/mancity.svg` | `mancity_Logo` | vector | Partnership block (on dark chip — the mark is white) |
| `brand/mcp.jpg`, `brand/agentic.jpg` | `mcp_trading_preview`, `agentic_trading_preview` | 700px | Available |

## Assets deliberately **not** installed

| Asset | Reason |
|---|---|
| `axi_trading_platform_user_interface`, `wallet_withdraw_dashboard`, `meta_trader_5_Desktop`, `mt5_mobile` | Only exist upstream at **334×418** or similar — far too small to render above card size |
| `newimg`, `Desktop_36`, `Desktop_3` | Show a **$1,618.34 total fund equity** and other account figures. A fabricated balance baked into pixels is the same defect we removed from `promo-select.jpg` |
| `Desktop_404`, `Mobile_404`, `Tablet_404`, `Ultrawide_404` | 404-page art, not used |
| `Fix_the_words_on_them_to_say_H_Nano_Banana_*` | Working files in Axi's CDN; not site assets |
| `Logo_4.svg` | Axi wordmark — we already ship `BrandMark` |
| 8 × `*.mov` (HEVC) | Duplicate encodes of the `.webm` set |

## Two capture defects worth knowing about

1. **Twelve files named `.webp` are actually PNG** — `Mobile_29`, `Mobile_30`, both
   `man_city_banner_*` and their size variants. Serving them from a CDN as `.webp`
   delivers a mismatched `Content-Type`. Anything re-using them must sniff the bytes,
   not trust the extension.
2. **`Desktop_double_hero` is 8000×1664** (25 MB before re-encode). Usable, but never
   send it un-resized.

## Rules for anything added later

- No generated or stock imagery. If the reference does not have it, the section does
  not need a picture.
- No asset that contains account numbers, balances or performance figures in its pixels.
- Every image gets an explicit `width`/`height`; every video gets a poster and a
  `prefers-reduced-motion` escape hatch (see `src/components/HeroVideo.tsx`).
- Keep the tree under ~10 MB. Re-encode, never commit the upstream original.
