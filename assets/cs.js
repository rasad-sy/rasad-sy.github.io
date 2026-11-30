// RASAD coming-soon teaser v4 (29 Nov 2026).
// 1) One fixed canvas: the RASAD dot field covers the whole screen (edge to edge, every size) and carries on behind the whole page.
//    Phone: a gold lens follows the finger. PC: the field is a 3D plane that tilts with the mouse; the lens magnifies like glass; a radar sweep
//    crosses the field; finding the one hidden dot sends a gold shockwave. Only inside the lens (or under the sweep as a hint) does the dot show signal red.
//    Redraws only while something moves (hero in view, pointer, scroll, easing); no per-dot strings or objects (dots are batched by alpha level).
// 2) The six services (the main feature): hover / focus / tap opens a navy-glass card over the tile (bottom sheet on phone) with a "Watch the video" button;
//    the button opens one native <dialog> player. Card text is read from the list in index.html (single source of text, nothing invented).
(() => {
  'use strict';
  const doc = document;
  doc.documentElement.classList.add('js');
  const $ = (s, el = doc) => el.querySelector(s);
  const $$ = (s, el = doc) => Array.from(el.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = 6.2832;
  const GOLD = '212,170,92', DOTC = '196,206,218', WAVEC = '232,196,120';

  /* ===================================================================== language: Arabic / English / French / German (one at a time, like the old site) */
  const LANGS = ['ar', 'en', 'fr', 'de'], KEY = 'rasad-lang';
  const TITLES = { ar: 'رَصَد · RASAD | قريباً في سوريا', en: 'RASAD · رَصَد | Coming soon in Syria', fr: 'RASAD · رَصَد | Bientôt en Syrie', de: 'RASAD · رَصَد | Bald in Syrien' };
  const DESCS = { ar: 'رَصَد — قريباً في سوريا. نراه أولاً.', en: 'RASAD — coming soon in Syria. We see it first.', fr: 'RASAD — bientôt en Syrie. Nous le voyons en premier.', de: 'RASAD — bald in Syrien. Wir sehen es zuerst.' };
  const CLOSE = { ar: 'إغلاق', en: 'Close', fr: 'Fermer', de: 'Schließen' };
  const ARIA = [                                              // [selector, text per language]
    ['#card-x', CLOSE], ['#p-x', CLOSE],
    ['#card', { ar: 'تفاصيل الخدمة', en: 'Service details', fr: 'Détails du service', de: 'Details zur Leistung' }],
    ['.down', { ar: 'خدماتنا', en: 'Our services', fr: 'Nos services', de: 'Unsere Leistungen' }],
    ['.follow', { ar: 'تابعنا', en: 'Follow us', fr: 'Suivez-nous', de: 'Folgen Sie uns' }]
  ];
  const langBtns = $$('[data-set-lang]');
  function setLang(lang, save) {
    const h = doc.documentElement;
    h.setAttribute('data-lang', lang); h.setAttribute('lang', lang); h.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    if (save) { try { localStorage.setItem(KEY, lang); } catch (e) { /* storage may be blocked */ } }
    langBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang)));
    ARIA.forEach(([s, t]) => { const el = $(s); if (el) el.setAttribute('aria-label', t[lang]); });
    doc.title = TITLES[lang]; const m = $('meta[name="description"]'); if (m) m.setAttribute('content', DESCS[lang]);
    if (typeof refit === 'function') refit();                  // the open card (if any) is re-placed for the new text
  }
  const pickLang = () => {                                     // a shared ?lang=de link, then the last choice, then the browser's language; Arabic first otherwise
    const q = /[?&]lang=([a-z]{2})/i.exec(location.search); if (q && LANGS.includes(q[1].toLowerCase())) return q[1].toLowerCase();
    let s = null; try { s = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (LANGS.includes(s)) return s;
    for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''])) { const c = String(l).slice(0, 2).toLowerCase(); if (LANGS.includes(c)) return c; }
    return 'ar';
  };
  langBtns.forEach(b => b.addEventListener('click', () => setLang(b.dataset.setLang, true)));
  var refit;                                                   // set below, once the card exists

  /* ===================================================================== the dot field */
  const cv = $('#field'), g = cv.getContext('2d');
  const hunt = $('#hunt'), hint = $('#hint'), found = $('#found'), btn = $('#reveal'), hud = $('#hud');
  const NB = 14;                                              // alpha levels (dots of one level are drawn in a single path)
  const styDot = [], styGold = [];
  for (let i = 0; i < NB; i++) { const a = (((i + 1) / NB) * 0.95).toFixed(3); styDot.push(`rgba(${DOTC},${a})`); styGold.push(`rgba(${WAVEC},${a})`); }
  const counts = new Int32Array(NB * 2);
  let bufs = null;
  let PC = false, PITCH = 26, LENS = 78, F = 900, K = 1;
  let W = 0, H = 0, HH = 0, dpr = 1, cols = 1, rows = 1;
  let tcO = 0, trO = 0, haveT = false;                        // the hidden dot, as grid offsets from the plane centre
  const mouse = { x: 0.5, y: 0.42 }, lens = { x: -999, y: -999 }, ease = { x: -999, y: -999 }, tilt = { ax: 0, ay: 0 }, tgt = { x: 0, y: 0 };
  let lock = 0, done = false, doneAt = 0, lastMove = performance.now(), raf = 0, idleUntil = 0, scrollY = 0, lastSec = -1, pointerSeen = false;
  const t0 = performance.now();

  function pickTarget() {
    const cy0 = HH * 0.46, rows0 = HH * 0.17 - cy0, rows1 = HH * (PC ? 0.42 : 0.46) - cy0, sx = HH * 0.42 - cy0;
    for (let i = 0; i < 120; i++) {
      const c = Math.round((Math.random() * 2 - 1) * (W * 0.4) / PITCH), r = Math.round((rows0 + Math.random() * (rows1 - rows0)) / PITCH);
      if (Math.hypot(c * PITCH, r * PITCH - sx) > LENS * 1.9) { tcO = c; trO = r; haveT = true; return; }
    }
    tcO = Math.round(W * 0.22 / PITCH); trO = Math.round(rows0 / PITCH); haveT = true;
  }
  function build() {
    PC = matchMedia('(pointer: fine)').matches && innerWidth >= 900;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight; HH = hunt.clientHeight || H;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    PITCH = PC ? clamp(Math.round(W / 64), 30, 42) : 26; K = PITCH / (PC ? 30 : 26);
    LENS = PC ? Math.round(clamp(W * 0.066, 120, 170)) : 78;
    F = PC ? W * 0.86 : 900;                                  // perspective scales with the screen, so the tilt never uncovers an edge on ultrawide screens
    const cy0 = HH * 0.46, mx = PC ? 1.65 : 1.12, my = PC ? 1.55 : 1.1;
    cols = (Math.floor(W * mx / PITCH) | 1) + 2; cols |= 1;
    rows = (Math.floor(2 * Math.max(cy0, H - cy0) * my / PITCH) | 1) + 2; rows |= 1;
    const cap = cols * rows * 3;
    if (!bufs || bufs[0].length < cap) bufs = Array.from({ length: NB * 2 }, () => new Float32Array(cap));
    if (!haveT) pickTarget();
    else { const rx = tcO * PITCH, ry = trO * PITCH + cy0; if (Math.abs(rx) > W * 0.46 || ry < HH * 0.1 || ry > HH * 0.56) pickTarget(); }
    if (ease.x < -900) { ease.x = lens.x = W / 2; ease.y = lens.y = HH * 0.42; }
  }
  function brackets(x, y, size, a, w) {
    const h = size / 2, arm = size / 4.2; g.strokeStyle = `rgba(${GOLD},${a})`; g.lineWidth = w; g.lineCap = 'square'; g.beginPath();
    for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, cx = x + sx * h, cy = y + sy * h; g.moveTo(cx - sx * arm, cy); g.lineTo(cx, cy); g.lineTo(cx, cy - sy * arm); }
    g.stroke();
  }
  let tAy = 0, tAx = 0;
  function frame(now) {
    raf = 0;
    scrollY = window.scrollY || 0;
    const t = (now - t0) / 1000;
    const heroLive = scrollY < HH * 0.92, lensOn = !done && scrollY < HH * 0.45;
    const ek = PC ? 0.18 : 0.22;
    ease.x += (lens.x - ease.x) * ek; ease.y += (lens.y - ease.y) * ek;
    if (PC && !reduce) {
      const sw = heroLive ? 1 : 0;                              // the slow idle sway only while the hero is on screen, so the loop can go to sleep below it
      tAy = (mouse.x - 0.5) * 0.5 + sw * 0.04 * Math.sin(t * 0.23); tAx = -(mouse.y - 0.5) * 0.34 + sw * 0.03 * Math.sin(t * 0.31 + 1);
      tilt.ay += (tAy - tilt.ay) * 0.06; tilt.ax += (tAx - tilt.ax) * 0.06;
    }
    const cx0 = W / 2, cy0 = HH * 0.46, ca = Math.cos(tilt.ay), sa = Math.sin(tilt.ay), cb = Math.cos(tilt.ax), sb = Math.sin(tilt.ax);
    const sh = reduce ? 0 : scrollY * 0.5, R0 = Math.floor(sh / PITCH), sOff = sh - R0 * PITCH;       // the field drifts slower than the page and wraps (endless)
    const mid = clamp(scrollY / (HH * 0.9), 0, 1), dim = 1 - 0.46 * mid * mid * (3 - 2 * mid);
    const midC = (cols - 1) / 2, midR = (rows - 1) / 2, tC = tcO + midC, tR = trO + midR - R0;
    // where the hidden dot sits (no lens push), for the lock-on logic
    { const u = tcO * PITCH, v = trO * PITCH - sh, x1 = u * ca, z1 = -u * sa, y2 = v * cb - z1 * sb, z2 = v * sb + z1 * cb, s = F / (F + z2); tgt.x = cx0 + x1 * s; tgt.y = cy0 + y2 * s; }
    const idle = (now - lastMove) / 1000, hintOn = !done && t > 14 && idle > 3 && lensOn;
    const sweepOn = heroLive && !reduce, sweepA = (t * 0.55) % TAU;
    const wave = done && !reduce ? ((now - doneAt) / 1000) * (PC ? 1100 : 700) : -1, waveLim = Math.max(W, H) * 1.3;
    const glowOn = PC && pointerSeen && !reduce, G = 210 * K, G2 = G * G, L2 = LENS * LENS;
    const pushK = LENS * (PC ? 0.26 : 0.18);
    let tx = 0, ty = 0, tr = 0, tShow = false;
    counts.fill(0);
    g.clearRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) {
      const v = (r - midR) * PITCH - sOff;
      for (let c = 0; c < cols; c++) {
        const u = (c - midC) * PITCH, x1 = u * ca, z1 = -u * sa, y2 = v * cb - z1 * sb, z2 = v * sb + z1 * cb, s = F / (F + z2);
        let x = cx0 + x1 * s, y = cy0 + y2 * s;
        if (x < -24 || y < -24 || x > W + 24 || y > H + 24) continue;
        const isT = r === tR && c === tC;
        const dx = x - ease.x, dy = y - ease.y, d2 = dx * dx + dy * dy;
        let k1 = 0;
        if (lensOn && d2 < L2) { const d = Math.sqrt(d2); k1 = 1 - d / LENS; if (d > 0.01) { const push = pushK * k1 * k1; x += (dx / d) * push; y += (dy / d) * push; } }   // magnifier bulge
        let a = (0.27 + 0.2 * (s - 0.7)) * dim + 0.5 * k1, rad = (1.5 + 0.35 * (s - 1) * 4) * K * (1 + 0.9 * k1), gold = 0;
        if (sweepOn && y < HH + 40) { let da = Math.atan2(y - cy0, x - cx0) - sweepA; da = ((da % TAU) + TAU) % TAU; if (da > 5.6) { const sw = (da - 5.6) / 0.68; a += 0.32 * sw * sw; } }
        if (glowOn && d2 < G2 && !k1) { let p = 1 - Math.sqrt(d2) / G; p *= p; a += 0.42 * p; rad *= 1 + 0.7 * p; if (p > 0.07) gold = 1; }
        if (wave > 0) { const dw = Math.abs(Math.hypot(x - tgt.x, y - tgt.y) - wave), f = Math.max(0, 1 - dw / 70) * Math.max(0, 1 - wave / waveLim); if (f > 0) { a += 0.6 * f; rad *= 1 + 0.8 * f; gold = 1; } }
        if (isT) { tx = x; ty = y; tr = rad; tShow = k1 > 0 || done || (hintOn && a > 0.45); if (tShow) continue; }
        if (a < 0.03) continue;
        const bi = (gold ? NB : 0) + Math.min(NB - 1, ((a * NB) / 0.95) | 0), n = counts[bi], b = bufs[bi];
        b[n * 3] = x; b[n * 3 + 1] = y; b[n * 3 + 2] = Math.max(0.6, rad); counts[bi] = n + 1;
      }
    }
    for (let bi = 0; bi < NB * 2; bi++) {
      const n = counts[bi]; if (!n) continue;
      const b = bufs[bi]; g.fillStyle = bi < NB ? styDot[bi] : styGold[bi - NB]; g.beginPath();
      for (let i = 0; i < n; i++) { const x = b[i * 3], y = b[i * 3 + 1], r = b[i * 3 + 2]; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
      g.fill();
    }
    if (tShow) {                                                // the one red dot
      const pulse = 0.78 + 0.22 * Math.sin(t * 5);
      const gr = g.createRadialGradient(tx, ty, 0, tx, ty, 26 * K); gr.addColorStop(0, `rgba(255,84,68,${0.4 * pulse})`); gr.addColorStop(1, 'rgba(255,84,68,0)'); g.fillStyle = gr; g.beginPath(); g.arc(tx, ty, 26 * K, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,84,68,${pulse})`; g.beginPath(); g.arc(tx, ty, tr + 1.8, 0, TAU); g.fill();
    }
    if (lensOn) {
      // the lens: glass ring, rotating scale ticks, corner brackets and (PC) a live readout
      g.strokeStyle = `rgba(${GOLD},.32)`; g.lineWidth = 1; g.beginPath(); g.arc(ease.x, ease.y, LENS, 0, TAU); g.stroke();
      if (PC) { g.save(); g.translate(ease.x, ease.y); g.rotate(t * 0.25); g.strokeStyle = `rgba(${GOLD},.55)`; g.beginPath(); for (let i = 0; i < 48; i++) { const L = i % 4 ? 5 : 11; g.moveTo(LENS - L, 0); g.lineTo(LENS, 0); g.rotate(TAU / 48); } g.stroke(); g.restore(); }
      brackets(ease.x, ease.y, PC ? 74 : 56, 0.9, PC ? 2.2 : 2);
      if (PC) {
        const gc = Math.round((ease.x - cx0) / PITCH) + 50, gr2 = Math.round((ease.y - cy0) / PITCH) + 30;
        g.font = '400 11px PlexMono, monospace'; g.fillStyle = `rgba(${GOLD},.88)`; g.textAlign = 'left';
        g.fillText(`X ${String(gc).padStart(3, '0')}  Y ${String(gr2).padStart(3, '0')}`, ease.x + LENS * 0.72 + 8, ease.y - LENS * 0.72);
        g.fillStyle = 'rgba(196,206,218,.58)'; g.fillText(`SIG ${(lock * 100).toFixed(0).padStart(3, '0')}%`, ease.x + LENS * 0.72 + 8, ease.y - LENS * 0.72 + 15);
      }
      const dT = Math.hypot(ease.x - tgt.x, ease.y - tgt.y);
      lock = dT < (PC ? 26 : 20) ? Math.min(1, lock + 0.035) : Math.max(0, lock - 0.06);
      if (lock > 0) brackets(tgt.x, tgt.y, 130 - 86 * lock, lock, 2.5);
      if (lock >= 1) win();
    } else if (done) {
      const k = Math.min(1, (now - doneAt) / 650), sz = 130 - 82 * (1 - Math.pow(1 - k, 3)); brackets(tgt.x, tgt.y, sz, 1, 2.6);
    }
    if (hud) { const sec = Math.floor(((done ? doneAt : now) - t0) / 1000); if (sec !== lastSec) { lastSec = sec; hud.textContent = `${done ? 'FOUND' : 'SCANNING'} · ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; } }
    const settling = Math.abs(lens.x - ease.x) > 0.3 || Math.abs(lens.y - ease.y) > 0.3 || (PC && !reduce && (Math.abs(tilt.ay - tAy) > 0.0008 || Math.abs(tilt.ax - tAx) > 0.0008));
    if ((heroLive && !reduce) || now < idleUntil || settling || (wave >= 0 && wave < waveLim)) raf = requestAnimationFrame(frame);
  }
  function wake(ms) { idleUntil = performance.now() + (ms || 2400); if (!raf) raf = requestAnimationFrame(frame); }
  function win() {
    if (done) return;
    done = true; doneAt = performance.now(); hint.classList.add('off'); hunt.classList.add('done'); if (hud) hud.classList.add('found');
    setTimeout(() => found.classList.add('on'), reduce ? 0 : 600); wake(4000);
  }
  function onMove(e) {
    if (e.pointerType === 'touch') { if (done || scrollY > HH * 0.5) return; } else pointerSeen = true;
    lens.x = e.clientX; lens.y = e.clientY; mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; lastMove = performance.now(); wake();
  }
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onMove, { passive: true });
  addEventListener('scroll', () => wake(1200), { passive: true });
  addEventListener('keydown', e => {
    if (done || scrollY > HH * 0.45) return;
    const ae = doc.activeElement; if (ae && ae !== doc.body && !hunt.contains(ae)) return;
    const step = PITCH;
    if (e.key === 'ArrowLeft') lens.x -= step; else if (e.key === 'ArrowRight') lens.x += step; else if (e.key === 'ArrowUp') lens.y -= step; else if (e.key === 'ArrowDown') lens.y += step; else return;
    lens.x = clamp(lens.x, 0, W); lens.y = clamp(lens.y, 0, HH); lastMove = performance.now(); e.preventDefault(); wake();
  });
  btn.addEventListener('click', () => { lens.x = ease.x = tgt.x; lens.y = ease.y = tgt.y; win(); });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const d = done; build(); if (d) { lens.x = ease.x = tgt.x; lens.y = ease.y = tgt.y; } wake(); }, 60); });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) wake(); });
  build();
  if (reduce) win();
  wake(3000);

  /* ===================================================================== the six services: card + explainer video */
  const card = $('#card'), tilesEl = $('#tiles'), tileBtns = $$('.tile-btn'), watch = $('#watch'), wimg = $('#w-img'), foot = $('#c-foot');
  const player = $('#player'), pv = $('#p-video'), pmiss = $('#p-miss');
  let cur = -1, hideT = 0, pinned = false, focusPin = false, muteFocus = false, lastPT = 'mouse', rafS = 0, opener = null, footBase = 'SVC 01/06';
  const sheetQ = matchMedia('(max-width: 899px), (pointer: coarse)');
  const pad3 = n => String(clamp(n, 0, 999)).padStart(3, '0');

  function fill(i) {                                           // card text is read from the list in index.html (single source of text)
    const b = tileBtns[i], li = b.closest('li');
    const cl = n => n.cloneNode(true);                           // every language variant is copied; the page's language rule shows the right one
    $('#c-ar').replaceChildren(...$$('.t-names .ar', li).map(cl));
    $('#c-prom').replaceChildren(...$$('.t-line .ar', li).map(cl));
    $('#c-ico use').setAttribute('href', $('.ico use', li).getAttribute('href'));   // the service icon (not the first <use>, which is the ring)
    const list = $('#c-what'), items = $$('.what > li', li).map(src => { const o = doc.createElement('li'); $$('span', src).forEach(sp => o.appendChild(sp.cloneNode(true))); return o; });
    list.replaceChildren(...items);
    const n = `0${i + 1}/06`; footBase = `SVC ${n}`; $('#c-idx').textContent = n; foot.textContent = footBase;
    if (wimg.getAttribute('src') !== b.dataset.poster) { wimg.classList.remove('bad'); wimg.src = b.dataset.poster; }
  }
  wimg.addEventListener('error', () => wimg.classList.add('bad'));   // poster missing: the strip shows just the play button
  function placeCard(a) {                                      // a = the tile rect in the viewport. PC: the card unfolds over the tile. Phone: CSS bottom sheet.
    if (sheetQ.matches) { card.style.left = ''; card.style.top = ''; card.style.width = ''; return; }
    const vw = innerWidth, vh = innerHeight, w = Math.min(clamp(a.w + 20, 340, 620), vw - 24);
    card.style.width = `${w.toFixed(0)}px`;
    const ch = card.offsetHeight;
    const left = clamp(a.l + a.w / 2 - w / 2, 12, vw - w - 12), top = clamp(a.t - 12, 12, Math.max(12, vh - ch - 12));
    card.style.left = `${left.toFixed(0)}px`; card.style.top = `${top.toFixed(0)}px`;
  }
  function show(i, o) {
    o = o || {}; clearTimeout(hideT); cur = i;
    if (o.pin !== undefined) { pinned = o.pin; focusPin = !!o.focus; }
    fill(i);
    const r = tileBtns[i].getBoundingClientRect(); placeCard({ l: r.left, t: r.top, w: r.width, h: r.height });
    card.classList.add('on');
    tileBtns.forEach((b, j) => b.setAttribute('aria-expanded', j === i ? 'true' : 'false'));
  }
  function hide(restore) {
    const was = cur; cur = -1; pinned = false; focusPin = false; clearTimeout(hideT);
    if (restore && was >= 0 && card.contains(doc.activeElement)) { muteFocus = true; tileBtns[was].focus({ preventScroll: true }); muteFocus = false; }
    card.classList.remove('on'); tileBtns.forEach(b => b.setAttribute('aria-expanded', 'false'));
  }
  const later = ms => { clearTimeout(hideT); hideT = setTimeout(() => { if (!pinned) hide(); }, ms || 200); };
  const overCard = e => { if (!card.classList.contains('on')) return false; const r = card.getBoundingClientRect(); return e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2; };

  addEventListener('pointerdown', e => { lastPT = e.pointerType || 'mouse'; if (cur >= 0 && !card.contains(e.target) && !e.target.closest('.tile-btn')) hide(); }, { passive: true, capture: true });
  tileBtns.forEach((b, i) => {
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(i, { pin: false }); });
    b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !overCard(e)) later(); });
    b.addEventListener('focus', () => { if (!muteFocus && b.matches(':focus-visible')) show(i, { pin: true, focus: true }); });
    b.addEventListener('click', e => {
      if (e.detail === 0) { show(i, { pin: true }); watch.focus({ preventScroll: true }); return; }          // keyboard / screen reader: straight to the Watch button
      if (lastPT === 'mouse') { show(i, { pin: true }); return; }
      if (cur === i && card.classList.contains('on')) hide(); else show(i, { pin: true });                  // touch: tap toggles the sheet
    });
  });
  card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') clearTimeout(hideT); });
  card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pinned) later(); });
  $('#card-x').addEventListener('click', () => hide(true));
  doc.addEventListener('focusin', e => { if (cur >= 0 && focusPin && !card.contains(e.target) && !tileBtns.includes(e.target)) hide(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && cur >= 0 && !player.open) hide(true); });
  tilesEl.addEventListener('keydown', e => {                    // Tab goes from the open tile into its card; arrow keys move between the six (RTL: Left = next)
    const i = tileBtns.indexOf(doc.activeElement); if (i < 0) return;
    if (e.key === 'Tab' && !e.shiftKey && cur === i && card.classList.contains('on')) { e.preventDefault(); watch.focus({ preventScroll: true }); return; }
    const nc = getComputedStyle(tilesEl).gridTemplateColumns.split(' ').length || 1; let j = i;
    if (e.key === 'ArrowLeft') j = i + 1; else if (e.key === 'ArrowRight') j = i - 1; else if (e.key === 'ArrowDown') j = i + nc; else if (e.key === 'ArrowUp') j = i - nc; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = 5; else return;
    e.preventDefault(); if (j >= 0 && j < 6) tileBtns[j].focus();
  });
  watch.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || cur < 0) return;
    if (e.shiftKey) { e.preventDefault(); tileBtns[cur].focus(); } else if (cur < 5) { e.preventDefault(); tileBtns[cur + 1].focus(); }
  });
  const refresh = () => { rafS = 0; if (cur < 0) return; const r = tileBtns[cur].getBoundingClientRect(); if (!sheetQ.matches && (r.bottom < 0 || r.top > innerHeight)) { hide(); return; } show(cur); };
  addEventListener('scroll', () => { if (cur >= 0 && !rafS) rafS = requestAnimationFrame(refresh); }, { passive: true });
  addEventListener('resize', () => { if (cur >= 0) refresh(); });
  refit = () => { if (cur >= 0) show(cur); };
  setLang(pickLang(), false);
  if (matchMedia('(pointer: fine)').matches) {                  // live readout in the card footer follows the pointer (per mille of the card)
    let rr = 0;
    card.addEventListener('pointermove', e => { if (rr) return; rr = requestAnimationFrame(() => { rr = 0; if (cur < 0) return; const r = card.getBoundingClientRect(); foot.textContent = `${footBase} · X ${pad3(Math.round(((e.clientX - r.left) / r.width) * 1000))} · Y ${pad3(Math.round(((e.clientY - r.top) / r.height) * 1000))}`; }); });
  }

  /* ----- the video player: one native dialog, one video element (so only one video can ever play) ----- */
  function showMissing() { pv.pause(); pv.hidden = true; pmiss.hidden = false; }
  watch.addEventListener('click', () => {
    if (cur < 0) return;
    const b = tileBtns[cur], li = b.closest('li'); opener = b;
    $('#p-title').replaceChildren(...$$('.t-names .ar', li).map(n => n.cloneNode(true)));
    pmiss.hidden = true; pv.hidden = false; pv.poster = b.dataset.poster; pv.src = b.dataset.video;
    hide(); player.showModal();
    fetch(b.dataset.video, { method: 'HEAD' }).then(r => { if (!r.ok && player.open && opener === b) showMissing(); }).catch(() => {});   // file not there yet: say so at once
    if (!reduce) { const p = pv.play(); if (p && p.catch) p.catch(() => {}); }                                                                  // started by the click; with reduced motion the visitor presses play
  });
  pv.addEventListener('error', () => { if (pv.getAttribute('src')) showMissing(); });
  $('#p-x').addEventListener('click', () => player.close());
  player.addEventListener('click', e => { if (e.target === player) player.close(); });                      // click on the dark backdrop
  player.addEventListener('close', () => {
    pv.pause(); pv.removeAttribute('src'); pv.removeAttribute('poster'); pv.load();
    const o = opener; opener = null;
    if (o && o.isConnected) { muteFocus = true; o.focus({ preventScroll: true }); muteFocus = false; }
  });


  /* ===================================================================== scroll reveal */
  const rvs = $$('.rv');
  $$('.tile.rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 80}ms`));
  $$('.side.rv').forEach(el => el.style.setProperty('--d', '160ms'));
  $$('.fig.rv, .step.rv, .ctl.rv, .track.rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 4) * 90}ms`));

  /* ===================================================================== figures: dot matrix (1 dot = a unit) and count-up when they scroll into view */
  $$('.dots').forEach(d => {
    const n = +d.dataset.n, a = +d.dataset.a; d.style.setProperty('--c', d.dataset.cols);
    for (let i = 0; i < n; i++) { const e = doc.createElement('i'); if (i < a) { e.className = 'on'; e.style.setProperty('--k', `${Math.round(i * (900 / Math.max(a, 1)))}ms`); } d.appendChild(e); }
  });
  const fmt = (v, el) => `${el.dataset.prefix || ''}${v.toFixed(+el.dataset.dec || 0)}${el.dataset.suffix || ''}`;
  function countUp(el) {
    const end = +el.dataset.count; if (reduce) { el.textContent = fmt(end, el); return; }
    const t0 = performance.now(), dur = 1100;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(end * e, el); if (k < 1) requestAnimationFrame(step); };
    el.textContent = fmt(0, el); requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduce) {
    const fo = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('go'); $$('[data-count]', en.target).forEach(countUp); fo.unobserve(en.target); } }), { threshold: 0.35 });
    $$('.fig').forEach(el => fo.observe(el));
  } else $$('.fig').forEach(el => el.classList.add('go'));
  if ('IntersectionObserver' in window && !reduce) {
    const ro2 = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); ro2.unobserve(en.target); } }), { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    rvs.forEach(el => ro2.observe(el));
  } else rvs.forEach(el => el.classList.add('in'));
})();
