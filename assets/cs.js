// RASAD (rasad.sy) — Executive Precision + Command Depth interactive controller (v7).
// 1) Pure single-language route controller (legacy ?lang= allowlist redirect + hash-preserving language switch).
// 2) Fixed canvas dot-field with zero forced reflows (ResizeObserver + cached scrollY + batched alpha paths).
// 3) Sticky glass topbar scroll state + active section highlight (IntersectionObserver).
// 4) Six services: single-source-of-text detail card (PC hover / phone bottom sheet), WebP+JPG poster fallback, native <dialog> video player.
// 5) 1-click email & WhatsApp copy pills (Clipboard API + CSP-safe fallback) with localized screen-reader feedback.
// 6) Subtle desktop card spotlight (cached rects, CSSOM custom properties, zero reflow).
(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  const $ = (s, el = doc) => el.querySelector(s);
  const $$ = (s, el = doc) => Array.from(el.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePtr = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = 6.2832;
  const GOLD = '212,170,92', DOTC = '196,206,218', WAVEC = '232,196,120';

  /* ===================================================================== language route & legacy ?lang= redirect */
  const LANG_PATHS = { ar: '/', en: '/en/', fr: '/fr/', de: '/de/' };
  const rawLang = (root.getAttribute('lang') || 'ar').slice(0, 2).toLowerCase();
  const pageLang = Object.prototype.hasOwnProperty.call(LANG_PATHS, rawLang) ? rawLang : 'ar';
  root.setAttribute('data-lang', pageLang);

  // Gracefully redirect legacy ?lang=en|fr|de links (strict allowlist + safe hash validation).
  const qLang = new URLSearchParams(location.search).get('lang');
  if (qLang && (location.protocol === 'http:' || location.protocol === 'https:')) {
    const code = qLang.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LANG_PATHS, code)) {
      const targetPath = LANG_PATHS[code];
      const safeHash = /^#[a-z][a-z0-9-]*$/i.test(location.hash) ? location.hash : '';
      if (location.pathname !== targetPath || location.search) {
        location.replace(targetPath + safeHash);
        return;
      }
    }
  }

  // Avoid synchronous layout reads (innerWidth/innerHeight/scrollY) before Blink's first layout pass;
  // ResizeObserver supplies post-layout viewport geometry before first paint with zero forced reflow.
  let W = 0, H = 0, HH = 580, tileW = 360, scrollY = 0, built = false;
  let initHashTarget = null, userInteracted = false;

  root.classList.add('js');
  if (location.hash && location.hash.length > 1 && location.hash !== '#hunt') {
    const ht = doc.getElementById(location.hash.slice(1));
    if (ht) {
      initHashTarget = ht;
      root.classList.add('cv-reveal');
    }
  }

  /* ===================================================================== 1-click email & WhatsApp copy */
  function fallbackCopy(text) {
    const ta = doc.createElement('textarea');
    ta.value = text;
    ta.className = 'copy-tmp';
    ta.setAttribute('readonly', '');
    doc.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }
  const COPIED_TPL = {
    ar: { email: v => `تم نسخ البريد الإلكتروني ${v}`, phone: v => `تم نسخ رقم واتساب ${v}` },
    en: { email: v => `Copied ${v}`, phone: v => `Copied ${v}` },
    fr: { email: v => `Adresse ${v} copiée`, phone: v => `Numéro WhatsApp ${v} copié` },
    de: { email: v => `${v} kopiert`, phone: v => `${v} kopiert` }
  };
  const srLive = $('#sr-live');
  let srT = 0;
  function markCopied(btn, val) {
    clearTimeout(btn._ct);
    btn.classList.add('copied');
    const pill = btn.closest('.contact-pill');
    if (pill) pill.classList.add('is-copied');
    if (srLive) {
      clearTimeout(srT);
      const kind = btn.dataset.copyKind === 'phone' ? 'phone' : 'email';
      const tpl = COPIED_TPL[pageLang] || COPIED_TPL.en;
      const msg = tpl[kind](val);
      if (srLive.textContent === msg) {
        srLive.textContent = '';
        requestAnimationFrame(() => { srLive.textContent = msg; });
      } else {
        srLive.textContent = msg;
      }
      srT = setTimeout(() => { srLive.textContent = ''; }, 2200);
    }
    btn._ct = setTimeout(() => {
      btn.classList.remove('copied');
      if (pill) pill.classList.remove('is-copied');
    }, 2200);
  }
  $$('.copy-btn[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.copy;
      if (!val) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
        navigator.clipboard.writeText(val).then(() => markCopied(btn, val)).catch(() => { if (fallbackCopy(val)) markCopied(btn, val); });
      } else if (fallbackCopy(val)) {
        markCopied(btn, val);
      }
    });
  });

  /* ===================================================================== sticky topbar, active nav, hash-preserving lang switch */
  const topbar = $('#topbar');
  const navLinks = $$('[data-nav]');
  const navCta = $('.nav-cta');
  let topScrolled = false, lastNav = null, currentSec = 'hunt';
  const SEC_ORDER = ['hunt', 'pillars', 'services', 'figures', 'how', 'banks', 'about', 'faq', 'talk', 'soon'];
  const visibleSecs = new Set();

  function applyActiveNav(activeId) {
    if (activeId === lastNav) return;
    lastNav = activeId;
    navLinks.forEach(a => {
      const on = a.dataset.nav === activeId;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    if (navCta) {
      const onTalk = activeId === 'talk';
      navCta.classList.toggle('is-active', onTalk);
      if (onTalk) navCta.setAttribute('aria-current', 'location');
      else navCta.removeAttribute('aria-current');
    }
  }
  function syncNav() {
    if (scrollY < HH * 0.42) { currentSec = 'hunt'; applyActiveNav(''); return; }
    let chosen = '';
    for (const id of SEC_ORDER) {
      if (visibleSecs.has(id)) chosen = id;
    }
    if (chosen) currentSec = chosen;
    if (chosen === 'services' || chosen === 'how' || chosen === 'banks' || chosen === 'about' || chosen === 'talk') {
      applyActiveNav(chosen);
    } else if (chosen === 'hunt' || chosen === 'pillars' || chosen === 'figures' || chosen === 'soon') {
      applyActiveNav('');
    }
  }
  if (navLinks.length && 'IntersectionObserver' in window) {
    const navObs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) visibleSecs.add(en.target.id);
        else visibleSecs.delete(en.target.id);
      });
      syncNav();
    }, { rootMargin: '-25% 0px -45% 0px', threshold: 0 });
    SEC_ORDER.forEach(id => { const sec = doc.getElementById(id); if (sec) navObs.observe(sec); });
  }

  // Preserve currently viewed #section hash when switching language routes (omit stale hash when at top hero).
  $$('.langs a[hreflang]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.getAttribute('aria-current') === 'page') { e.preventDefault(); return; }
      const targetHref = a.getAttribute('href');
      if (!targetHref || targetHref.startsWith('//') || !targetHref.startsWith('/')) return;
      const curY = window.scrollY || 0;
      let hash = '';
      if (curY >= HH * 0.42) {
        if (currentSec && currentSec !== 'hunt' && currentSec !== 'pillars') {
          hash = `#${currentSec}`;
        } else if (/^#[a-z][a-z0-9-]*$/i.test(location.hash) && location.hash !== '#hunt') {
          hash = location.hash;
        }
      }
      if (hash) {
        e.preventDefault();
        location.assign(targetHref + hash);
      }
    });
  });

  // Reveal content-visibility sections cleanly on in-page anchor jumps so smooth scroll lands pixel-accurate.
  doc.addEventListener('click', e => {
    const link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href.length < 2) return;
    const id = href.slice(1);
    const target = doc.getElementById(id);
    if (!target || id === 'hunt' || root.classList.contains('cv-reveal')) return;
    e.preventDefault();
    root.classList.add('cv-reveal');
    try { history.pushState(null, '', href); } catch (err) { /* ignore on file:// */ }
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
    });
  });
  addEventListener('hashchange', () => {
    if (!location.hash || location.hash.length < 2 || location.hash === '#hunt') return;
    const t = doc.getElementById(location.hash.slice(1));
    if (!t || root.classList.contains('cv-reveal')) return;
    root.classList.add('cv-reveal');
    requestAnimationFrame(() => t.scrollIntoView({ behavior: 'instant', block: 'start' }));
  });

  /* ===================================================================== fixed canvas dot field */
  const cv = $('#field'), g = cv ? cv.getContext('2d') : null;
  const hudCv = doc.createElement('canvas'), hudG = hudCv.getContext ? hudCv.getContext('2d') : null;
  const HUD_W = 156, HUD_H = 38;
  let hudKey = '';
  const hunt = $('#hunt'), hint = $('#hint'), found = $('#found'), btn = $('#reveal'), hud = $('#hud');
  const NB = 14;
  const styDot = [], styGold = [];
  for (let i = 0; i < NB; i++) {
    const a = (((i + 1) / NB) * 0.95).toFixed(3);
    styDot.push(`rgba(${DOTC},${a})`);
    styGold.push(`rgba(${WAVEC},${a})`);
  }
  const counts = new Int32Array(NB * 2);
  let bufs = null;
  let PC = false, PITCH = 26, LENS = 78, F = 900, K = 1;
  let dpr = 1, cols = 1, rows = 1;
  let tcO = 0, trO = 0, haveT = false;
  const mouse = { x: 0.5, y: 0.42 }, lens = { x: -999, y: -999 }, ease = { x: -999, y: -999 }, tilt = { ax: 0, ay: 0 }, tgt = { x: 0, y: 0 };
  let lock = 0, done = false, doneAt = 0, lastMove = performance.now(), raf = 0, idleUntil = 0, lastSec = -1, pointerSeen = false;
  const t0 = performance.now();

  function pickTarget() {
    const cy0 = HH * 0.46, rows0 = HH * 0.17 - cy0, rows1 = HH * (PC ? 0.42 : 0.46) - cy0, sx = HH * 0.42 - cy0;
    for (let i = 0; i < 120; i++) {
      const c = Math.round((Math.random() * 2 - 1) * (W * 0.4) / PITCH);
      const r = Math.round((rows0 + Math.random() * (rows1 - rows0)) / PITCH);
      if (Math.hypot(c * PITCH, r * PITCH - sx) > LENS * 1.9) { tcO = c; trO = r; haveT = true; return; }
    }
    tcO = Math.round(W * 0.22 / PITCH); trO = Math.round(rows0 / PITCH); haveT = true;
  }

  function build(newW, newH, newHH) {
    if (!cv || !g) return;
    if (newW > 0) W = newW;
    if (newH > 0) H = newH;
    if (newHH > 0) HH = newHH;
    if (W <= 0 || H <= 0) return;
    PC = finePtr && W >= 900;
    dpr = Math.min(2, devicePixelRatio || 1);
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Detached off-screen canvas caches the lens coordinate text so frame() never triggers DOM style recalc.
    if (hudG) {
      const hw = Math.round(HUD_W * dpr), hh = Math.round(HUD_H * dpr);
      if (hudCv.width !== hw || hudCv.height !== hh) { hudCv.width = hw; hudCv.height = hh; }
      hudG.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudG.direction = 'ltr';
      hudG.font = '400 11px PlexMono, monospace';
      hudG.textAlign = 'left';
      hudKey = '';
    }
    PITCH = PC ? clamp(Math.round(W / 64), 30, 42) : 26;
    K = PITCH / (PC ? 30 : 26);
    LENS = PC ? Math.round(clamp(W * 0.066, 120, 170)) : 78;
    F = PC ? W * 0.86 : 900;
    const cy0 = HH * 0.46, mx = PC ? 1.65 : 1.12, my = PC ? 1.55 : 1.1;
    cols = (Math.floor(W * mx / PITCH) | 1) + 2; cols |= 1;
    rows = (Math.floor(2 * Math.max(cy0, H - cy0) * my / PITCH) | 1) + 2; rows |= 1;
    const cap = cols * rows * 3;
    if (!bufs || bufs[0].length < cap) bufs = Array.from({ length: NB * 2 }, () => new Float32Array(cap));
    if (!haveT) pickTarget();
    else {
      const rx = tcO * PITCH, ry = trO * PITCH + cy0;
      if (Math.abs(rx) > W * 0.46 || ry < HH * 0.1 || ry > HH * 0.56) pickTarget();
    }
    if (ease.x < -900) { ease.x = lens.x = W / 2; ease.y = lens.y = HH * 0.42; }
  }

  function brackets(x, y, size, a, w) {
    const h = size / 2, arm = size / 4.2;
    g.strokeStyle = `rgba(${GOLD},${a})`; g.lineWidth = w; g.lineCap = 'square'; g.beginPath();
    for (let i = 0; i < 4; i++) {
      const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, cx = x + sx * h, cy = y + sy * h;
      g.moveTo(cx - sx * arm, cy); g.lineTo(cx, cy); g.lineTo(cx, cy - sy * arm);
    }
    g.stroke();
  }

  let tAy = 0, tAx = 0;
  function frame(now) {
    raf = 0;
    if (!g || W <= 0 || H <= 0) return;
    const t = (now - t0) / 1000;
    const heroLive = scrollY < HH * 0.92, lensOn = !done && scrollY < HH * 0.45;
    const ek = PC ? 0.18 : 0.22;
    ease.x += (lens.x - ease.x) * ek; ease.y += (lens.y - ease.y) * ek;
    if (PC && !reduce) {
      const sw = heroLive ? 1 : 0;
      tAy = (mouse.x - 0.5) * 0.5 + sw * 0.04 * Math.sin(t * 0.23);
      tAx = -(mouse.y - 0.5) * 0.34 + sw * 0.03 * Math.sin(t * 0.31 + 1);
      tilt.ay += (tAy - tilt.ay) * 0.06; tilt.ax += (tAx - tilt.ax) * 0.06;
    }
    const cx0 = W / 2, cy0 = HH * 0.46, ca = Math.cos(tilt.ay), sa = Math.sin(tilt.ay), cb = Math.cos(tilt.ax), sb = Math.sin(tilt.ax);
    const sh = reduce ? 0 : scrollY * 0.5, R0 = Math.floor(sh / PITCH), sOff = sh - R0 * PITCH;
    const mid = clamp(scrollY / (HH * 0.9), 0, 1), dim = 1 - 0.46 * mid * mid * (3 - 2 * mid);
    const midC = (cols - 1) / 2, midR = (rows - 1) / 2, tC = tcO + midC, tR = trO + midR - R0;
    {
      const u = tcO * PITCH, v = trO * PITCH - sh, x1 = u * ca, z1 = -u * sa, y2 = v * cb - z1 * sb, z2 = v * sb + z1 * cb, s = F / (F + z2);
      tgt.x = cx0 + x1 * s; tgt.y = cy0 + y2 * s;
    }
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
        if (lensOn && d2 < L2) {
          const d = Math.sqrt(d2); k1 = 1 - d / LENS;
          if (d > 0.01) { const push = pushK * k1 * k1; x += (dx / d) * push; y += (dy / d) * push; }
        }
        let a = (0.27 + 0.2 * (s - 0.7)) * dim + 0.5 * k1, rad = (1.5 + 0.35 * (s - 1) * 4) * K * (1 + 0.9 * k1), gold = 0;
        if (sweepOn && y < HH + 40) {
          let da = Math.atan2(y - cy0, x - cx0) - sweepA; da = ((da % TAU) + TAU) % TAU;
          if (da > 5.6) { const sw = (da - 5.6) / 0.68; a += 0.32 * sw * sw; }
        }
        if (glowOn && d2 < G2 && !k1) {
          let p = 1 - Math.sqrt(d2) / G; p *= p; a += 0.42 * p; rad *= 1 + 0.7 * p; if (p > 0.07) gold = 1;
        }
        if (wave > 0) {
          const dw = Math.abs(Math.hypot(x - tgt.x, y - tgt.y) - wave);
          const f = Math.max(0, 1 - dw / 70) * Math.max(0, 1 - wave / waveLim);
          if (f > 0) { a += 0.6 * f; rad *= 1 + 0.8 * f; gold = 1; }
        }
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
    if (tShow) {
      const pulse = 0.78 + 0.22 * Math.sin(t * 5);
      const gr = g.createRadialGradient(tx, ty, 0, tx, ty, 26 * K);
      gr.addColorStop(0, `rgba(255,84,68,${0.4 * pulse})`);
      gr.addColorStop(1, 'rgba(255,84,68,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(tx, ty, 26 * K, 0, TAU); g.fill();
      g.fillStyle = `rgba(255,84,68,${pulse})`; g.beginPath(); g.arc(tx, ty, tr + 1.8, 0, TAU); g.fill();
    }
    if (lensOn) {
      g.strokeStyle = `rgba(${GOLD},.32)`; g.lineWidth = 1; g.beginPath(); g.arc(ease.x, ease.y, LENS, 0, TAU); g.stroke();
      if (PC) {
        g.save(); g.translate(ease.x, ease.y); g.rotate(t * 0.25); g.strokeStyle = `rgba(${GOLD},.55)`; g.beginPath();
        for (let i = 0; i < 48; i++) { const L = i % 4 ? 5 : 11; g.moveTo(LENS - L, 0); g.lineTo(LENS, 0); g.rotate(TAU / 48); }
        g.stroke(); g.restore();
      }
      brackets(ease.x, ease.y, PC ? 74 : 56, 0.9, PC ? 2.2 : 2);
      if (PC && hudG) {
        const gc = Math.round((ease.x - cx0) / PITCH) + 50, gr2 = Math.round((ease.y - cy0) / PITCH) + 30;
        const sig = (lock * 100).toFixed(0).padStart(3, '0');
        const key = `${gc}|${gr2}|${sig}`;
        if (key !== hudKey) {
          hudKey = key;
          hudG.clearRect(0, 0, HUD_W, HUD_H);
          hudG.fillStyle = `rgba(${GOLD},.88)`;
          hudG.fillText(`X ${String(gc).padStart(3, '0')}  Y ${String(gr2).padStart(3, '0')}`, 0, 12);
          hudG.fillStyle = 'rgba(196,206,218,.58)';
          hudG.fillText(`SIG ${sig}%`, 0, 27);
        }
        g.drawImage(hudCv, ease.x + LENS * 0.72 + 8, ease.y - LENS * 0.72 - 12, HUD_W, HUD_H);
      }
      const dT = Math.hypot(ease.x - tgt.x, ease.y - tgt.y);
      lock = dT < (PC ? 26 : 20) ? Math.min(1, lock + 0.035) : Math.max(0, lock - 0.06);
      if (lock > 0) brackets(tgt.x, tgt.y, 130 - 86 * lock, lock, 2.5);
      if (lock >= 1) win();
    } else if (done) {
      const k = Math.min(1, (now - doneAt) / 650), sz = 130 - 82 * (1 - Math.pow(1 - k, 3));
      brackets(tgt.x, tgt.y, sz, 1, 2.6);
    }
    if (hud) {
      const sec = Math.floor(((done ? doneAt : now) - t0) / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        hud.textContent = `${done ? 'FOUND' : 'SCANNING'} · ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      }
    }
    const settling = Math.abs(lens.x - ease.x) > 0.3 || Math.abs(lens.y - ease.y) > 0.3 || (PC && !reduce && (Math.abs(tilt.ay - tAy) > 0.0008 || Math.abs(tilt.ax - tAx) > 0.0008));
    if ((heroLive && !reduce) || now < idleUntil || settling || (wave >= 0 && wave < waveLim)) raf = requestAnimationFrame(frame);
  }

  function wake(ms) {
    idleUntil = performance.now() + (ms || 2400);
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function win() {
    if (done || !hunt) return;
    done = true; doneAt = performance.now();
    if (hint) hint.classList.add('off');
    hunt.classList.add('done');
    if (hud) hud.classList.add('found');
    if (found) setTimeout(() => found.classList.add('on'), reduce ? 0 : 560);
    wake(4000);
  }
  function onMove(e) {
    if (!cv || !g || !hunt) return;
    if (e.pointerType === 'touch') { if (done || scrollY > HH * 0.5) return; } else pointerSeen = true;
    lens.x = e.clientX; lens.y = e.clientY;
    mouse.x = W ? e.clientX / W : 0.5; mouse.y = H ? e.clientY / H : 0.42;
    lastMove = performance.now();
    wake();
  }
  if (cv && g && hunt) {
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
    addEventListener('keydown', e => {
      if (done || scrollY > HH * 0.45) return;
      const ae = doc.activeElement; if (ae && ae !== doc.body && !hunt.contains(ae)) return;
      const step = PITCH;
      if (e.key === 'ArrowLeft') lens.x -= step;
      else if (e.key === 'ArrowRight') lens.x += step;
      else if (e.key === 'ArrowUp') lens.y -= step;
      else if (e.key === 'ArrowDown') lens.y += step;
      else return;
      lens.x = clamp(lens.x, 0, W); lens.y = clamp(lens.y, 0, HH);
      lastMove = performance.now(); e.preventDefault(); wake();
    });
    if (btn) btn.addEventListener('click', () => { lens.x = ease.x = tgt.x; lens.y = ease.y = tgt.y; win(); });
  }

  // ResizeObserver supplies exact post-layout box sizes before first paint with zero forced reflow.
  const firstTile = $('.tile-btn');
  function initCanvas(w, h, hh) {
    if (initHashTarget) initHashTarget.scrollIntoView({ behavior: 'instant', block: 'start' });
    scrollY = window.scrollY || 0;
    topScrolled = scrollY > 24;
    if (topbar) topbar.classList.toggle('scrolled', topScrolled);
    if (!cv || !g || !hunt) return;
    build(w, h, hh);
    built = true;
    syncNav();
    if (reduce) win();
    wake(3000);
  }
  if (!cv || !g || !hunt) {
    requestAnimationFrame(() => initCanvas(0, 0, 0));
  } else if ('ResizeObserver' in window) {
    let pendW = 0, pendH = 0, pendHH = 0, roT = 0;
    const ro = new ResizeObserver(entries => {
      for (const en of entries) {
        const cr = en.contentRect;
        if (en.target === cv) { pendW = cr.width; pendH = cr.height; }
        else if (en.target === hunt) { pendHH = cr.height || pendH; }
        else if (en.target === firstTile && cr.width > 0) { tileW = cr.width; }
      }
      if (!pendW || !pendH) return;
      const effHH = pendHH || Math.max(580, pendH);
      if (!built) {
        initCanvas(pendW, pendH, effHH);
        return;
      }
      clearTimeout(roT);
      roT = setTimeout(() => {
        const wasDone = done;
        build(pendW, pendH, effHH);
        if (wasDone) { lens.x = ease.x = tgt.x; lens.y = ease.y = tgt.y; }
        wake();
      }, 40);
    });
    ro.observe(cv);
    ro.observe(hunt);
    if (firstTile) ro.observe(firstTile);
  } else {
    requestAnimationFrame(() => initCanvas(innerWidth || 1280, innerHeight || 720, Math.max(580, innerHeight || 720)));
    let rt = 0;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const wasDone = done;
        build(innerWidth, innerHeight, Math.max(580, innerHeight));
        if (wasDone) { lens.x = ease.x = tgt.x; lens.y = ease.y = tgt.y; }
        wake();
      }, 60);
    });
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && built) wake(); });
  if (initHashTarget) {
    const cancelHash = () => { userInteracted = true; };
    addEventListener('wheel', cancelHash, { passive: true, once: true });
    addEventListener('touchstart', cancelHash, { passive: true, once: true });
    addEventListener('load', () => {
      if (initHashTarget && !userInteracted) {
        const ht = initHashTarget;
        initHashTarget = null;
        ht.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    }, { once: true });
  }
  if (doc.fonts && doc.fonts.ready) {
    doc.fonts.ready.then(() => {
      hudKey = '';
      if (initHashTarget && !userInteracted) initHashTarget.scrollIntoView({ behavior: 'instant', block: 'start' });
      if (built) wake(200);
    });
  }

  /* ===================================================================== desktop subtle card spotlight */
  if (finePtr && !reduce) {
    const spotCards = $$('.tile-btn, .fig, .ctl, .track, .sp-card');
    const clearRects = [];
    spotCards.forEach(el => {
      let sr = 0, rect = null, enterY = 0, lx = 0, ly = 0;
      clearRects.push(() => { rect = null; });
      el.addEventListener('pointerenter', () => { rect = el.getBoundingClientRect(); enterY = scrollY; }, { passive: true });
      el.addEventListener('pointermove', e => {
        if (!rect) return;
        lx = e.clientX - rect.left;
        ly = e.clientY - (rect.top + enterY - scrollY);
        if (sr) return;
        sr = requestAnimationFrame(() => {
          sr = 0;
          el.style.setProperty('--mx', `${lx.toFixed(0)}px`);
          el.style.setProperty('--my', `${ly.toFixed(0)}px`);
        });
      }, { passive: true });
      el.addEventListener('pointerleave', () => { rect = null; }, { passive: true });
    });
    addEventListener('resize', () => clearRects.forEach(fn => fn()), { passive: true });
  }

  /* ===================================================================== six services: hand-crafted FLIP card morph + video dialog */
  const card = $('#card'), scrim = $('#card-scrim'), tilesEl = $('#tiles'), tileBtns = $$('.tile-btn'), watch = $('#watch');
  const wimg = $('#w-img'), wWebp = $('#w-src-webp'), foot = $('#c-foot'), cMore = $('#c-more');
  const player = $('#player'), pv = $('#p-video'), pmiss = $('#p-miss');
  let cur = -1, hideT = 0, closeT = 0, settleT = 0, restoreTileT = 0, animGen = 0, pinned = false, focusPin = false, muteFocus = false, lastPT = 'mouse';
  let placeRaf = 0, opener = null, footBase = 'SVC 01/06', cardRect = null, dismissIdx = -1;
  let lastPtrX = -9999, lastPtrY = -9999;
  const sheetQ = matchMedia('(max-width: 899px), (pointer: coarse)');
  const pad3 = n => String(clamp(n, 0, 999)).padStart(3, '0');
  let webpOk = null;
  function hasWebP() {
    if (webpOk !== null) return webpOk;
    try {
      const c = doc.createElement('canvas'); c.width = 1; c.height = 1;
      webpOk = c.toDataURL('image/webp').startsWith('data:image/webp');
    } catch (e) { webpOk = false; }
    return webpOk;
  }

  let openTileRect = null, openScrollY = 0, scrollDirty = false, scrollRaf = 0;

  function reposCardOnScroll() {
    if (cur < 0 || !card || sheetQ.matches || !cardRect || !openTileRect) return;
    const dy = openScrollY - scrollY;
    const tTop = openTileRect.top + dy;
    const tBot = openTileRect.bottom + dy;
    const vh = H || 720;
    if (tBot < 0 || tTop > vh) { hide(false, true); return; }
    const top = clamp(tTop + (openTileRect.height - cardRect.height) * 0.32, 80, Math.max(80, vh - cardRect.height - 16));
    card.style.top = `${top.toFixed(0)}px`;
    cardRect.top = top;
    cardRect.bottom = top + cardRect.height;
  }

  function onScrollFrame() {
    scrollRaf = 0;
    if (!scrollDirty) return;
    scrollDirty = false;
    const s = scrollY > 24;
    if (topbar && s !== topScrolled) { topScrolled = s; topbar.classList.toggle('scrolled', s); }
    if (hunt && scrollY < HH * 0.42) { currentSec = 'hunt'; applyActiveNav(''); }
    if (cur >= 0) reposCardOnScroll();
    if (built) wake(1200);
  }

  addEventListener('scroll', () => {
    scrollY = window.scrollY || 0;
    scrollDirty = true;
    if (!scrollRaf) scrollRaf = requestAnimationFrame(onScrollFrame);
  }, { passive: true });

  function fill(i) {
    const b = tileBtns[i], li = b.closest('li');
    const tName = $('.t-names .t-ar', li);
    const tLine = $('.t-line', li);
    $('#c-ar').textContent = tName ? tName.textContent : '';
    $('#c-prom').textContent = tLine ? tLine.textContent : '';
    $('#c-ico use').setAttribute('href', $('.ico use', li).getAttribute('href'));
    const list = $('#c-what');
    const items = $$('.what > li', li).map((src, idx) => {
      const o = doc.createElement('li');
      o.textContent = src.textContent;
      o.style.setProperty('--ci', String(idx));
      return o;
    });
    list.replaceChildren(...items);
    const n = `0${i + 1}/06`;
    footBase = `SVC ${n}`;
    $('#c-idx').textContent = n;
    foot.textContent = footBase;
    if (cMore && b.dataset.url) cMore.setAttribute('href', b.dataset.url);
    if (wWebp && b.dataset.posterWebp && wWebp.getAttribute('srcset') !== b.dataset.posterWebp) {
      wWebp.setAttribute('srcset', b.dataset.posterWebp);
    }
    if (wimg && wimg.getAttribute('src') !== b.dataset.poster) {
      wimg.classList.remove('bad');
      wimg.src = b.dataset.poster;
    }
  }
  if (wimg) wimg.addEventListener('error', () => wimg.classList.add('bad'));

  // Hand-crafted FLIP morph placement: reads live source tile rect, snaps card to even integer pixels strictly wider
  // than the tile, animates with uniform aspect-preserving scale (zero corner distortion), and drops GPU layer lock on settle.
  function schedulePlace(i, activate, focusWatch, prevRect) {
    cancelAnimationFrame(placeRaf); placeRaf = 0;
    clearTimeout(settleT);
    const gen = animGen;
    if (sheetQ.matches) {
      card.classList.remove('no-anim', 'entering', 'closing', 'animating');
      card.style.left = ''; card.style.top = ''; card.style.width = ''; card.style.transform = '';
      cardRect = null; openTileRect = null;
      if (scrim && activate) scrim.classList.add('on');
      if (activate) card.classList.add('on');
      if (focusWatch) watch.focus({ preventScroll: true });
      return;
    }
    // Frame 1 (read live tile width cleanly, snap target width to even integer px strictly wider than source tile)
    placeRaf = requestAnimationFrame(() => {
      if (gen !== animGen || cur !== i || sheetQ.matches) return;
      const vw = W || 1280;
      const r1 = tileBtns[i].getBoundingClientRect();
      const baseW = r1.width > 0 ? r1.width : (tileW || 360);
      let w = Math.min(Math.max(Math.round(baseW + 44), 412), 580, vw - 24);
      if (w % 2) w = Math.min(w + 1, vw - 24);
      card.style.width = `${w}px`;
      // Frame 2 (after Blink's natural layout pass at width w -> 0 forced reflow!)
      placeRaf = requestAnimationFrame(() => {
        placeRaf = 0;
        if (gen !== animGen || cur !== i || sheetQ.matches) return;
        const vw2 = W || 1280, vh2 = H || 720;
        const r = tileBtns[i].getBoundingClientRect();
        const ch = card.offsetHeight;
        const left = Math.round(clamp(r.left + r.width / 2 - w / 2, 16, vw2 - w - 16));
        const top = Math.round(clamp(r.top + (r.height - ch) * 0.32, 80, Math.max(80, vh2 - ch - 16)));
        openTileRect = { left: r.left, top: r.top, width: r.width, height: r.height, bottom: r.bottom };
        openScrollY = scrollY;
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
        cardRect = { left, top, right: left + w, bottom: top + ch, width: w, height: ch };

        if (activate && !reduce) {
          const from = prevRect || r;
          const dx = (from.left + from.width / 2) - (left + w / 2);
          const dy = (from.top + from.height / 2) - (top + ch / 2);
          const s = prevRect
            ? clamp(from.width / w, 0.92, 1.06)
            : clamp(Math.min(from.width / w, from.height / ch), 0.78, 0.94);
          card.classList.remove('closing');
          card.classList.add('animating', 'no-anim', 'entering');
          card.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
          card.classList.add('on');
          // Frame 3: release into spring FLIP morph directly to CSS transform:none (zero lingering GPU layer!)
          placeRaf = requestAnimationFrame(() => {
            placeRaf = 0;
            if (gen !== animGen || cur !== i) return;
            card.classList.remove('no-anim', 'entering');
            card.style.transform = '';
            if (focusWatch) watch.focus({ preventScroll: true });
            settleT = setTimeout(() => {
              if (gen !== animGen || cur !== i) return;
              card.classList.remove('animating');
            }, 430);
          });
        } else {
          card.classList.remove('no-anim', 'entering', 'closing', 'animating');
          card.style.transform = '';
          if (activate) card.classList.add('on');
          if (focusWatch) watch.focus({ preventScroll: true });
        }
      });
    });
  }

  function show(i, o) {
    o = o || {};
    clearTimeout(hideT); clearTimeout(closeT); clearTimeout(settleT); clearTimeout(restoreTileT);
    const prevRect = (cur >= 0 && cur !== i && cardRect && card.classList.contains('on')) ? { ...cardRect } : null;
    animGen++;
    cur = i; dismissIdx = -1;
    if (o.pin !== undefined) { pinned = o.pin; focusPin = !!o.focus; }
    card.classList.remove('closing');
    fill(i);
    if (!sheetQ.matches) tilesEl.classList.add('has-open');
    tileBtns.forEach((b, j) => b.setAttribute('aria-expanded', j === i ? 'true' : 'false'));
    schedulePlace(i, true, !!o.focusWatch, prevRect);
  }

  function hide(restore, instant) {
    cancelAnimationFrame(placeRaf); placeRaf = 0;
    clearTimeout(hideT); clearTimeout(closeT); clearTimeout(settleT); clearTimeout(restoreTileT);
    const was = cur, prevRect = cardRect, wasOpen = card.classList.contains('on');
    cur = -1; pinned = false; focusPin = false; cardRect = null; openTileRect = null;
    const gen = ++animGen;
    if (restore && was >= 0) dismissIdx = was;
    if (scrim) scrim.classList.remove('on');
    tilesEl.classList.remove('has-open');
    card.classList.remove('on', 'entering', 'no-anim');

    if (wasOpen && !instant && !reduce && !sheetQ.matches && was >= 0 && prevRect) {
      const r = tileBtns[was].getBoundingClientRect();
      const inView = r.bottom > 0 && r.top < (H || 720) && r.width > 0;
      if (inView) {
        const dx = (r.left + r.width / 2) - (prevRect.left + prevRect.width / 2);
        const dy = (r.top + r.height / 2) - (prevRect.top + prevRect.height / 2);
        const s = clamp(Math.min(r.width / prevRect.width, r.height / prevRect.height), 0.76, 0.94);
        card.classList.add('animating', 'closing');
        card.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        tileBtns.forEach((b, j) => { if (j !== was || restore) b.setAttribute('aria-expanded', 'false'); });
        if (!restore) {
          restoreTileT = setTimeout(() => {
            if (gen !== animGen) return;
            tileBtns[was].setAttribute('aria-expanded', 'false');
          }, 95);
        }
        closeT = setTimeout(() => {
          if (gen !== animGen) return;
          card.classList.remove('closing', 'animating');
          card.style.transform = '';
          tileBtns[was].setAttribute('aria-expanded', 'false');
        }, 260);
      } else {
        card.classList.remove('closing', 'animating'); card.style.transform = '';
        tileBtns.forEach(b => b.setAttribute('aria-expanded', 'false'));
      }
    } else {
      card.classList.remove('closing', 'animating'); card.style.transform = '';
      tileBtns.forEach(b => b.setAttribute('aria-expanded', 'false'));
    }

    if (restore && was >= 0 && card.contains(doc.activeElement)) {
      muteFocus = true; tileBtns[was].focus({ preventScroll: true }); muteFocus = false;
    }
  }

  const later = ms => { clearTimeout(hideT); hideT = setTimeout(() => { if (!pinned) hide(); }, ms || 190); };
  const overCard = e => {
    if (!card.classList.contains('on') || !cardRect) return false;
    return e.clientX >= cardRect.left - 6 && e.clientX <= cardRect.right + 6 && e.clientY >= cardRect.top - 6 && e.clientY <= cardRect.bottom + 6;
  };

  if (card && tilesEl && tileBtns.length && watch && player && pv) {
    addEventListener('pointermove', e => { lastPtrX = e.clientX; lastPtrY = e.clientY; }, { passive: true });
    addEventListener('pointerdown', e => {
      lastPT = e.pointerType || 'mouse';
      if (cur >= 0 && !card.contains(e.target) && !e.target.closest('.tile-btn')) hide();
    }, { passive: true, capture: true });

    tileBtns.forEach((b, i) => {
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !sheetQ.matches && i !== dismissIdx) show(i, { pin: false }); });
      b.addEventListener('pointerleave', e => {
        if (i === dismissIdx) dismissIdx = -1;
        if (e.pointerType === 'mouse' && !sheetQ.matches && !(i === cur && !card.classList.contains('on')) && !overCard(e)) later();
      });
      b.addEventListener('focus', () => { if (!muteFocus && b.matches(':focus-visible')) show(i, { pin: true, focus: true }); });
      b.addEventListener('click', e => {
        if (e.detail === 0) { show(i, { pin: true, focusWatch: true }); return; }
        if (lastPT === 'mouse' && !sheetQ.matches) { show(i, { pin: true }); return; }
        if (cur === i && card.classList.contains('on')) hide(); else show(i, { pin: true });
      });
    });
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') clearTimeout(hideT); });
    card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !pinned) later(); });
    if (scrim) scrim.addEventListener('click', () => hide(true));
    $('#card-x').addEventListener('click', () => hide(true));
    doc.addEventListener('focusin', e => { if (cur >= 0 && focusPin && !card.contains(e.target) && !tileBtns.includes(e.target)) hide(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && cur >= 0 && !player.open) hide(true); });

    tilesEl.addEventListener('keydown', e => {
      const i = tileBtns.indexOf(doc.activeElement); if (i < 0) return;
      if (e.key === 'Tab' && !e.shiftKey && cur === i && card.classList.contains('on')) { e.preventDefault(); watch.focus({ preventScroll: true }); return; }
      const vw = W || 1280;
      const nc = vw >= 1000 ? 3 : vw >= 640 ? 2 : 1;
      const rtl = root.dir === 'rtl';
      let j = i;
      if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1;
      else if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1;
      else if (e.key === 'ArrowDown') j = i + nc;
      else if (e.key === 'ArrowUp') j = i - nc;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = 5;
      else return;
      e.preventDefault();
      if (j >= 0 && j < 6) tileBtns[j].focus();
    });
    watch.addEventListener('keydown', e => {
      if (e.key !== 'Tab' || cur < 0) return;
      if (e.shiftKey) { e.preventDefault(); tileBtns[cur].focus(); }
      else if (cur < 5) { e.preventDefault(); tileBtns[cur + 1].focus(); }
    });
    addEventListener('resize', () => { if (cur >= 0) schedulePlace(cur, false, false, null); });

    if (finePtr) {
      let rr = 0, mx = 0, my = 0;
      card.addEventListener('pointermove', e => {
        mx = e.clientX; my = e.clientY;
        if (rr || !cardRect) return;
        rr = requestAnimationFrame(() => {
          rr = 0;
          if (cur < 0 || !cardRect) return;
          foot.textContent = `${footBase} · X ${pad3(Math.round(((mx - cardRect.left) / cardRect.width) * 1000))} · Y ${pad3(Math.round(((my - cardRect.top) / cardRect.height) * 1000))}`;
        });
      }, { passive: true });
    }

    /* ----- video player dialog ----- */
    function showMissing() { pv.pause(); pv.hidden = true; pmiss.hidden = false; }
    watch.addEventListener('click', () => {
      if (cur < 0) return;
      const b = tileBtns[cur], li = b.closest('li'); opener = b;
      const tName = $('.t-names .t-ar', li);
      $('#p-title').textContent = tName ? tName.textContent : '';
      pmiss.hidden = true; pv.hidden = false;
      pv.preload = 'metadata';
      pv.poster = (hasWebP() && b.dataset.posterWebp) ? b.dataset.posterWebp : b.dataset.poster;
      pv.src = b.dataset.video;
      hide(false, true);
      player.showModal();
      if (!reduce) requestAnimationFrame(() => player.classList.add('open'));
      else player.classList.add('open');
      fetch(b.dataset.video, { method: 'HEAD' }).then(r => { if ((r.status === 404 || r.status === 410) && player.open && opener === b) showMissing(); }).catch(() => {});
      if (!reduce) { const p = pv.play(); if (p && p.catch) p.catch(() => {}); }
    });
    pv.addEventListener('error', () => { if (pv.getAttribute('src')) showMissing(); });
    $('#p-x').addEventListener('click', () => player.close());
    player.addEventListener('click', e => { if (e.target === player) player.close(); });
    player.addEventListener('close', () => {
      player.classList.remove('open');
      pv.pause(); pv.preload = 'none'; pv.removeAttribute('src'); pv.removeAttribute('poster'); pv.load();
      const o = opener; opener = null;
      if (o && o.isConnected) { muteFocus = true; o.focus({ preventScroll: true }); muteFocus = false; }
    });
  }

  /* ===================================================================== scroll reveal & figure count-up */
  const rvs = $$('.rv');
  $$('.tile.rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 55}ms`));
  $$('.fig.rv, .step.rv, .ctl.rv, .track.rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 4) * 55}ms`));

  const fmt = (v, el) => `${el.dataset.prefix || ''}${v.toFixed(+el.dataset.dec || 0)}${el.dataset.suffix || ''}`;
  function countUp(el) {
    const end = +el.dataset.count;
    if (reduce) { el.textContent = fmt(end, el); return; }
    const start = performance.now(), dur = 1050;
    const step = now => {
      const k = clamp((now - start) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(end * e, el);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = fmt(0, el);
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduce) {
    const fo = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('go');
        $$('[data-count]', en.target).forEach(countUp);
        fo.unobserve(en.target);
      }
    }), { threshold: 0.15 });
    $$('.fig').forEach(el => fo.observe(el));

    const ro2 = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); ro2.unobserve(en.target); }
    }), { threshold: 0.01, rootMargin: '80px 0px 80px 0px' });
    rvs.forEach(el => ro2.observe(el));
  } else {
    $$('.fig').forEach(el => el.classList.add('go'));
    rvs.forEach(el => el.classList.add('in'));
  }
})();
