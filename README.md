# RASAD | رصد website

Current page: "coming soon in Syria" teaser. Static, dependency-free (HTML + CSS + JS), strict Content-Security-Policy, no trackers, no third-party requests.

Live view: https://rasad.sy (deployed to Horanos Plesk via manual Git Pull; legacy GitHub Pages URL redirects to https://rasad.sy/ via branch `gh-pages`)

- `index.html` - the teaser: hero with the hidden dot, the six services (hover / tap opens a card with a "Watch the video" button), logo, platforms
- `assets/cs.css`, `assets/cs.js` - styles and scripts
- `assets/video/RASAD_0N_*.mp4` + `assets/img/poster_0N.jpg` - the six service explainer videos (16:9, 1080p, narrated) and their posters; the tile order in `index.html` maps 1-6 to 01-06
- `assets/img/` - logo, emblem, social image; `assets/fonts/` - self-hosted IBM Plex
- `assets/cs-v5.css` - polish round of 29 Nov: X-button animation, the compact blocks (figures from IBM Cost of a Data Breach Report 2026, how we work, AML/CFT for banks with the map illustration, our name, free consultation)
- Not brought over on purpose: the old overview and AML videos (their footage still says five services / carries grey-list and IMF claims not yet checked against primary pages), Verizon figures, the old dots emblem.
- `assets/cs-lang.css` and the language module in `assets/cs.js` - four languages (Arabic, English, French, German), one at a time like the old site: every text exists four times in `index.html` (`class="ar" lang="ar|en|fr|de"`), the switch top right shows one of them and sets `dir` (Arabic right-to-left, others left-to-right). Choice order: `?lang=` link, last choice (localStorage), browser language, Arabic.
- The old "Coming soon in Syria" poster picture is no longer on the page (it stays in git history, commit 66a63b7 and earlier)

## The full website (saved to the side)
The complete previous site (Arabic/English/French/German, videos, AML/CFT section, Syria map, and earlier Takreer product draft) is kept in this same repo on the branch `full-site-2026-11-22`.
To bring it back: `git checkout main && git checkout full-site-2026-11-22 -- . && git commit` (or merge that branch), then push.

Preview locally: `python -m http.server 8791` in this folder, then open http://localhost:8791
