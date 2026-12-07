# RASAD | رصد website

Current page: "coming soon in Syria" teaser. Static, dependency-free (HTML + CSS + JS), strict zero-inline Content-Security-Policy, no trackers, no third-party requests.

Live view: https://rasad.sy (deployed to Horanos Plesk via manual Git Pull; legacy GitHub Pages URL redirects to https://rasad.sy/ via branch `gh-pages`)

- `index.html`, `en/index.html`, `fr/index.html`, `de/index.html` - 4 pure single-language static routes (AR/EN/FR/DE) with reciprocal `hreflang`, connected Schema.org `@graph` JSON-LD (Organization, ProfessionalService, WebSite, WebPage, BreadcrumbList, 6 VideoObjects), sticky glass topbar, interactive dot-field hero, factual trust pillars, six services (single source of copy; hover/tap opens detail card + explainer video player), IBM 2026 figures with vector SVG dot matrices, approach, AML/CFT compliance with Syria map illustration, our name, free consultation (WhatsApp messages only `+963 989 834 620` via `https://wa.me/963989834620` with polite no-calls notice + email `info@rasad.sy` CTAs & 1-click copy pills), and institutional footer
- `index.md`, `en/index.md`, `fr/index.md`, `de/index.md`, `llms.txt`, `llms-full.txt`, `robots.txt`, `sitemap.xml`, `feed.xml`, `.well-known/tdmrep.json`, `.well-known/security.txt` - static AI & search discovery layer (zero 404 routes)
- `assets/cs.css`, `assets/cs.min.css` - consolidated source stylesheet and minified production bundle (1 HTTP request, shared across all 4 routes)
- `assets/cs.js`, `assets/cs.min.js` - zero-reflow interactive controller source and minified production bundle
- `assets/video/RASAD_0N_*.mp4` + `assets/img/poster_0N.webp` (with `poster_0N.jpg` fallback) - the six service explainer videos (16:9, 1080p HD, `+faststart`) and their posters
- `assets/img/` - exact registered vector logo & emblem (`logo-v8-gold.svg`, `emblem-v8-gold.svg`), Syria illustration map, Open Graph image, icons
- `assets/fonts/` - self-hosted IBM Plex (OFL licensed)
- `.htaccess` - static caching, UTF-8 AI discovery MIME types, gzip compression, `.well-known` grants, and hidden/doc metadata protection compatible with Horanos Plesk + Cloudflare edge headers

## The full website (saved to the side)
The complete previous site (Arabic/English/French/German, videos, AML/CFT section, Syria map, and earlier Takreer product draft) is kept in this same repo on the branch `full-site-2026-11-22`.
To bring it back: `git checkout main && git checkout full-site-2026-11-22 -- . && git commit` (or merge that branch), then push.

Preview locally: `python -m http.server 8791` in this folder, then open http://localhost:8791
