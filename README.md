# RASAD | رصد website

Live site: https://rasad.sy (deployed to Horanos Plesk via manual Git Pull; legacy GitHub Pages URL redirects to https://rasad.sy/ via branch `gh-pages`).

Static, dependency-free (HTML + CSS + JS), strict zero-inline Content-Security-Policy, zero trackers, zero third-party requests.

- **20 static HTML routes (+ 20 matching `.md` twins):**
  - 4 pure single-language homepages: `/` (AR), `/en/` (EN), `/fr/` (FR), `/de/` (DE) with reciprocal `hreflang`, connected Schema.org `@graph` JSON-LD (`Organization`, `ProfessionalService`, `WebSite`, `WebPage`, `BreadcrumbList`, `FAQPage`, 6 `VideoObject` entries), sticky glass topbar, interactive dot-field hero, factual trust pillars, 6 services with FLIP detail card + native HD explainer video player, IBM 2026 figures, approach, AML/CFT compliance with Syria map illustration, collapsible FAQ, direct call (`+963 989 834 620`) + email (`info@rasad.sy`) CTAs & 1-click copy pills, and institutional footer.
  - 2 bilingual Services Hub pages: `/services/` (AR) and `/en/services/` (EN) with `CollectionPage` + `ItemList` + `FAQPage` JSON-LD.
  - 14 dedicated bilingual service landing pages: `/services/<slug>/` and `/en/services/<slug>/` for Cybersecurity, Information Security, Risk Assessment, Digital Investigations, Security Consulting, Safe AI Services, and AML/CFT Compliance.
- **Discovery & AI Visibility layer:** `llms.txt`, `llms-full.txt`, `robots.txt` (`Content-Signal: ai-train=yes, search=yes, ai-input=yes`), `sitemap.xml` (20 URLs + 6 video entries), `feed.xml` (Atom 1.0 + WebSub), `.well-known/tdmrep.json`, `.well-known/security.txt`, and IndexNow verification key.
- **`assets/cs.css`, `assets/cs.min.css` & `assets/cs.js`, `assets/cs.min.js`:** Calibrated concentric corner tokens (`12px`/`14px`/`20px`), vector hairlines, zero-reflow FLIP card morph, and minified production bundles shared across all 20 routes.
- **`assets/video/RASAD_0N_*.mp4` + `assets/img/poster_0N.{webp,jpg}`:** Six 1080p HD service explainer videos (`+faststart`) and posters.
- **`assets/img/` & `assets/fonts/`:** Exact registered vector logo & emblem (`logo-v8-gold.svg`, `emblem-v8-gold.svg`), Syria map illustration, Open Graph image, icons, and self-hosted IBM Plex fonts (OFL licensed).
- **`.htaccess`:** Static caching, UTF-8 AI discovery MIME types, gzip compression, `.well-known` grants, and hidden/doc metadata protection compatible with Horanos Plesk + Cloudflare edge headers.

## Archived full website branch
The previous full website snapshot is preserved on branch `full-site-2026-11-22`.

Preview locally: `python -m http.server 8791` in this folder, then open http://127.0.0.1:8791
