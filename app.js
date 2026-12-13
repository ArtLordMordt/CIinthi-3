/* ═══════════════════════════════════════════════
   Para Cinthia 💕 — app.js
   Acto 1: carta → canción → pregunta → rosa → …
   Acto 2: candado · 13 de diciembre
   ═══════════════════════════════════════════════ */
'use strict';

/* ── utilidades ── */
const $  = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgbA = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const params    = new URLSearchParams(location.search);
const DEBUG     = params.has('ver');              // ?ver=2 → previsualizar / avisos
const UNLOCK_AT = new Date('2026-12-13T00:00:00-05:00'); // 00:00 hora Bogotá
const KEY       = 'oli_state_v1';
const reduced   = matchMedia('(prefers-reduced-motion: reduce)').matches;

let state = { stage: 0, saidYes: false, gift: false };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
let saveT = 0;
function save(force) {
  const now = Date.now();
  if (!force && now - saveT < 800) return;
  saveT = now;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}

/* ── toast ── */
let toastT;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.add('hidden'), ms);
}

/* ═══ fotos: cargar data-img si existe (si no, queda el placeholder) ═══ */
$$('[data-img]').forEach(el => {
  const img = new Image();
  img.onload = () => {
    el.style.backgroundImage = `url("${el.dataset.img}")`;
    el.classList.add('has-img');
  };
  img.src = el.dataset.img;   // si falla, no pasa nada: se ve el emoji
});

/* ═══ estrellas de fondo ═══ */
(function stars() {
  const box = $('#stars');
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 130; i++) {
    const s = document.createElement('i');
    s.className = 'star';
    const sz = (Math.random() * 2 + 0.8).toFixed(1);
    s.style.cssText = `left:${(Math.random() * 100).toFixed(2)}%;top:${(Math.random() * 100).toFixed(2)}%;`
      + `width:${sz}px;height:${sz}px;--tw:${(2 + Math.random() * 4).toFixed(1)}s;`
      + `animation-delay:${(Math.random() * 4).toFixed(1)}s;`
      + (Math.random() < 0.18 ? 'background:#ffd66b' : Math.random() < 0.12 ? 'background:#ff9ec4' : '');
    frag.appendChild(s);
  }
  box.appendChild(frag);
})();

/* ═══ estela del cursor (corazones) ═══ */
if (!reduced && matchMedia('(pointer:fine)').matches) {
  let last = 0;
  addEventListener('mousemove', e => {
    const now = Date.now();
    if (now - last < 90) return;
    last = now;
    const h = document.createElement('span');
    h.className = 'trail-heart';
    h.textContent = ['💕', '💗', '✨', '💖'][(Math.random() * 4) | 0];
    h.style.left = e.clientX + 'px';
    h.style.top  = e.clientY + 'px';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 950);
  }, { passive: true });
}

/* ═══ confeti de corazones ═══ */
function confetti(n = 42) {
  const emo = ['❤️', '💕', '💗', '💖', '🎉', '✨', '🥰'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.className = 'confetti-heart';
    s.textContent = emo[(Math.random() * emo.length) | 0];
    s.style.left = (Math.random() * 100) + 'vw';
    s.style.fontSize = (1 + Math.random() * 1.4).toFixed(2) + 'rem';
    s.style.animationDuration = (2.4 + Math.random() * 2).toFixed(1) + 's';
    s.style.animationDelay = (Math.random() * 0.8).toFixed(2) + 's';
    document.body.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
  }
}

/* ═══════════════════════════════════════════════
   INTRO — la carta que se quema (canvas ASCII)
   ═══════════════════════════════════════════════ */
const intro = (() => {
  const cv = $('#intro-canvas');
  const ctx = cv.getContext('2d');
  const FS = 14;
  let W = 0, H = 0, dpr = 1, CW = 8, CH = 17;
  let cells = [], sealCells = [], paper = null;   // paper = offscreen estático
  let phase = 'idle';                             // idle | burn | done
  let t0 = 0, maxIg = 0, sparks = [], ringT = -1, ringX = 0, ringY = 0;
  const rnd = mulberry32(21);

  // paletas (del código original)
  const PAPER_CHARS = '#%&@8';
  const FIRE = [[0.30,0.01,0],[0.78,0.05,0.01],[1,0.24,0.02],[1,0.52,0.05],[1,0.80,0.26],[1,0.98,0.82]];
  const CHAR_DARK = [[0.13,0.07,0.05],[0.10,0.05,0.04],[0.16,0.09,0.06]];
  const GLYPH = {
    F:['###','#..','##.','#..','#..'], O:['###','#.#','#.#','#.#','###'],
    R:['##.','#.#','##.','#.#','#.#'], Y:['#.#','#.#','.#.','.#.','.#.'],
    U:['#.#','#.#','#.#','#.#','###'], ' ':['...','...','...','...','...']
  };
  const TEXT = 'FOR YOU';
  const STRIPE = [[0.74,0.17,0.15],[0.93,0.88,0.76],[0.17,0.29,0.64]];

  function heartF(x, y) {
    const t = x * x + y * y - 1;
    return t * t * t - x * x * y * y * y;
  }
  const rgb = c => `rgb(${c.map(v => Math.round(clamp(v) * 255)).join(',')})`;

  function build() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `bold ${FS}px "Cascadia Mono",Menlo,Consolas,monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    CW = ctx.measureText('M').width; CH = FS * 1.22;

    const EW = Math.min(W * 0.76, 520), EH = 0.74 * EW;
    const CX = W / 2, ECY = H * 0.46;
    const EX0 = CX - EW / 2, EX1 = CX + EW / 2;
    const EY0 = ECY - EH / 2, EY1 = ECY + EH / 2;
    const FLAP_H = 0.50 * EH;
    const TIPY = EY0 + FLAP_H;
    const HR  = EW * 0.11, HCY = TIPY - 0.25 * HR;
    const IGX = CX, IGY = HCY;

    // texto FOR YOU (bitmap 5 filas)
    const rows5 = [0,1,2,3,4].map(r => {
      let s = '';
      for (const ch of TEXT) s += GLYPH[ch][r] + '.';
      return s;
    });
    const TW = rows5[0].length;
    const TC0 = Math.round(CX / CW - TW / 2);
    const TR0 = Math.round((HCY + 1.25 * HR) / CH) + 1;

    cells = []; sealCells = [];
    const cols = Math.ceil(W / CW), rws = Math.ceil(H / CH);
    const HS  = Array.from({ length: rws }, () => Array.from({ length: cols }, () => rnd()));
    const HS2 = Array.from({ length: rws }, () => Array.from({ length: cols }, () => rnd()));
    let maxD = 0.001;
    const raw = [];

    for (let r = 0; r < rws; r++) {
      const y = (r + 0.5) * CH;
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) * CW;
        let ch = null, col = null, paperCell = false, isSeal = false;

        if (x >= EX0 && x <= EX1 && y >= EY0 && y <= EY1) {
          // sello corazón (se enciende y luego se quema con el resto)
          const hx = (x - CX) / HR, hy = (HCY - y) / HR;
          const inHeart = hx > -1.4 && hx < 1.4 && hy > -1.3 && hy < 1.6 && heartF(hx, hy) <= 0;
          if (inHeart) {
            const k = clamp(0.5 - 0.30 * hx + 0.28 * hy);
            if (heartF(hx * 0.90, hy * 0.90) > 0)      ch = '#', col = [0.50, 0.13, 0.28];
            else if (heartF(hx * 0.70, hy * 0.70) > 0) ch = '&%#'[(HS[r][c] * 3) | 0], col = mix([0.86,0.40,0.58],[1,0.74,0.86], k);
            else if ((hx + 0.40) ** 2 + (hy - 0.60) ** 2 < 0.045) ch = '*', col = [1, 0.93, 0.97];
            else                                        ch = '@%'[HS2[r][c] > 0.82 ? 1 : 0], col = mix([0.74,0.24,0.44],[0.97,0.60,0.76], k);
            paperCell = true;
            isSeal = true;
          } else
          // texto FOR YOU (quema junto al papel)
          if (c - TC0 >= 0 && c - TC0 < TW && r - TR0 >= 0 && r - TR0 < 5 && rows5[r - TR0][c - TC0] === '#') {
            ch = '@'; col = [0.24, 0.12, 0.06];
            paperCell = true;
          } else {
            // solapa
            const fh = FLAP_H * (1 - Math.abs(x - CX) / (EW / 2));
            const dfl = EY0 + fh - y;
            paperCell = true;
            if (Math.abs(dfl) < 0.45 * CH) {
              ch = x < CX ? '\\' : '/'; col = [0.14, 0.08, 0.05];
            } else {
              const border = x < EX0 + 1.3 * CW || x > EX1 - 1.3 * CW || y < EY0 + 0.9 * CH || y > EY1 - 0.9 * CH;
              if (border) {
                ch = '/'; col = STRIPE[((c + r) % 6) / 2 | 0];
              } else {
                ch = PAPER_CHARS[(HS[r][c] * PAPER_CHARS.length) | 0];
                const base = dfl >= 0 ? [0.85, 0.67, 0.44] : [0.75, 0.57, 0.36];
                const k = (1.06 - 0.20 * (y - EY0) / EH) * (0.88 + 0.24 * HS2[r][c]);
                col = base.map(v => v * k);
              }
            }
          }
        } else {
          // sombra
          const ex = Math.max(0, EX0 - 0.9 * CW - x, x - EX1 - 1.8 * CW);
          const ey = Math.max(0, EY0 - 0.8 * CH - y, y - EY1 - 2.0 * CH);
          const d = Math.hypot(ex, ey);
          if (d < 2.2 * CW) {
            const f = 1 - d / (2.2 * CW);
            ch = f > 0.45 ? ':' : '.'; col = [0.12 * (0.35 + 0.65 * f), 0.08 * (0.35 + 0.65 * f), 0.14 * (0.35 + 0.65 * f)];
          }
        }
        if (ch) {
          const cell = { c, r, x, y, ch, col, paper: paperCell };
          if (paperCell) {
            if (isSeal) sealCells.push(cell);
            cell.nz = rnd() * 0.6;
            cell.d  = Math.hypot(x - IGX, y - IGY);
            maxD = Math.max(maxD, cell.d);
            raw.push(cell);
          } else cells.push(cell);
        }
      }
    }
    // ignición escalonada desde el sello
    for (const cell of raw) {
      cell.ig = 2.6 * Math.pow(cell.d / maxD, 0.92) + cell.nz * Math.min(1, cell.d / (0.12 * H)) * 0.6;
      maxIg = Math.max(maxIg, cell.ig);
      cells.push(cell);
    }
    cells.sort((a, b) => (a.paper === b.paper ? 0 : a.paper ? 1 : -1)); // estáticos primero… luego re-dibuja

    // capa estática (papel, sombra, bordes — sin sello ni texto vivo… el texto va estático)
    paper = document.createElement('canvas');
    paper.width = W * dpr; paper.height = H * dpr;
    const pc = paper.getContext('2d');
    pc.setTransform(dpr, 0, 0, dpr, 0, 0);
    pc.font = ctx.font; pc.textAlign = 'center'; pc.textBaseline = 'middle';
    for (const cell of cells) {
      if (cell.paper) continue; // solo la sombra queda estática; el papel quema
      pc.fillStyle = rgb(cell.col);
      pc.fillText(cell.ch, cell.x, cell.y);
    }
  }

  function drawStaticPaper() {
    for (const cell of cells) {
      if (!cell.paper) continue;
      if (phase === 'burn' && perfNow >= cell.ig - 0.02) continue; // ya en llamas / quemado
      ctx.fillStyle = rgb(cell.col);
      ctx.fillText(cell.ch, cell.x, cell.y);
    }
  }
  let perfNow = 0;

  function frame(now) {
    if (phase === 'done') return;
    const t = now / 1000;
    ctx.clearRect(0, 0, W, H);

    if (phase === 'idle') {
      ctx.drawImage(paper, 0, 0, W, H);
      drawStaticPaper();
      // resplandor pulsante del sello
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.4);
      for (const s of sealCells) {
        const k = 0.75 + 0.45 * pulse;
        ctx.fillStyle = rgb(s.col.map(v => Math.min(1, v * k)));
        ctx.fillText(s.ch, s.x, s.y);
      }
      requestAnimationFrame(frame);
      return;
    }

    // ── fase de quema ──
    const el = (now - t0) / 1000;
    perfNow = el;
    ctx.drawImage(paper, 0, 0, W, H);
    drawStaticPaper();

    for (const cell of cells) {
      if (!cell.paper) continue;
      const tau = el - cell.ig;
      if (tau < 0) continue;
      let ch, col;
      if (tau < 0.45) {                          // en llamas
        const q = tau / 0.45;
        ch = (q < 0.55 ? '@#&%' : '#%=+')[((cell.c * 3 + cell.r * 7) + ((t * 14) | 0)) % 4];
        col = FIRE[Math.min(FIRE.length - 1, Math.max(0, Math.round((1 - q * 0.55 + rnd0(cell) * 0.2) * 5)))];
      } else if (tau < 1.5) {                    // carbonizado
        const k = 1 - (tau - 0.45) / 1.05;
        ch = '%#='[(cell.c + cell.r) % 3];
        col = CHAR_DARK[(cell.c + cell.r) % 3].map(v => v * (0.4 + 0.6 * k));
      } else {                                   // desaparece
        const a = clamp(1 - (tau - 1.5) / 0.9);
        if (a <= 0) continue;
        ch = '.'; col = [0.10 * a, 0.06 * a, 0.05 * a];
      }
      ctx.fillStyle = rgb(col);
      ctx.fillText(ch, cell.x, cell.y);
    }

    // chispas
    if (el < maxIg + 1.4) {
      for (let i = 0; i < 6; i++) {
        const burning = cells.filter(c => c.paper && el > c.ig && el < c.ig + 0.5);
        if (burning.length && rnd() < 0.75) {
          const src = burning[(rnd() * burning.length) | 0];
          sparks.push({
            x: src.x, y: src.y,
            vx: (rnd() - 0.5) * 46, vy: -30 - rnd() * 90,
            life: 0, max: 0.6 + rnd() * 1.0,
            c: FIRE[2 + ((rnd() * 4) | 0)]
          });
        }
      }
    }
    sparks = sparks.filter(s => {
      s.life += 1 / 60;
      if (s.life >= s.max) return false;
      s.x += s.vx / 60; s.y += s.vy / 60; s.vy += 26 / 60;
      const a = 1 - s.life / s.max;
      ctx.fillStyle = rgb(s.c.map(v => v * a));
      ctx.font = `${FS}px monospace`;
      ctx.fillText(a > 0.55 ? '*' : a > 0.28 ? '+' : '.', s.x, s.y);
      ctx.font = `bold ${FS}px "Cascadia Mono",Menlo,Consolas,monospace`;
      return true;
    });

    // anillo del clic
    if (ringT >= 0) {
      const rt = (now - ringT) / 600;
      if (rt < 1) {
        const rad = 10 + 120 * (1 - (1 - rt) ** 2);
        ctx.strokeStyle = `rgba(255,180,220,${(1 - rt) * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ringX, ringY, rad, 0, Math.PI * 2); ctx.stroke();
      } else ringT = -1;
    }

    if (el > maxIg + 2.6) { finishIntro(); return; }
    requestAnimationFrame(frame);
  }
  function rnd0(cell) { return (cell.c * 13 + cell.r * 7) % 10 / 10; }

  /* ── API ── */
  function start(e) {
    if (phase !== 'idle') return;
    phase = 'burn';
    t0 = performance.now();
    ringT = t0;
    ringX = e ? e.clientX : W / 2;
    ringY = e ? e.clientY : H * 0.46;
    // la canción arranca con el gesto (fade-in)
    playSong($('#song1'), true);
    requestAnimationFrame(frame);
  }
  function skip() { if (phase === 'idle') { playSong($('#song1'), true); finishIntro(); } }

  function buildIfIdle() { if (phase === 'idle') { build(); requestAnimationFrame(frame); } }
  addEventListener('resize', () => {
    if (phase === 'idle') build();
    else if (phase === 'burn') {          // orientación cambia a mitad de la quema
      cv.style.width = innerWidth + 'px';
      cv.style.height = innerHeight + 'px';
    }
  });

  return { start, skip, buildIfIdle, get phase() { return phase; } };
})();

/* ═══ reproducción de audios ═══ */
function playSong(audio, fade) {
  if (!audio) return;
  audio.volume = fade ? 0 : 1;
  const p = audio.play();
  if (p && p.catch) p.catch(() => {
    if (DEBUG) toast('🎵 falta ' + (audio.getAttribute('src') || 'audio'), 3200);
  });
  if (fade) {
    clearInterval(audio._fi);
    audio._fi = setInterval(() => {
      if (audio.paused || audio.volume >= 0.99) { audio.volume = 1; clearInterval(audio._fi); }
      else audio.volume = Math.min(1, audio.volume + 0.04);
    }, 120);
  }
}
function stopOthers(keep) {
  for (const a of [$('#song1'), $('#song2'), $('#song3'), $('#ambient')]) {
    if (a && a !== keep) { a.pause(); }
  }
  $$('.sp-row.playing').forEach(r => r.classList.remove('playing'));
  $('#vinyl1')?.classList.remove('spinning');
  $('#play1') && ($('#play1').textContent = '▶');
  $('#play3') && ($('#play3').textContent = '▶');
}
function toggleBtn(btn, audio) {
  if (!audio) return;
  if (audio.paused) {
    stopOthers(audio);
    const p = audio.play();
    btn.textContent = '⏸';
    if (audio.id === 'song1') $('#vinyl1')?.classList.add('spinning');
    if (p && p.catch) p.catch(() => {
      btn.textContent = '▶';
      $('#vinyl1')?.classList.remove('spinning');
      if (DEBUG) toast('🎵 falta ' + (audio.getAttribute('src') || 'audio'), 3200);
      else toast('🎵 esta canción llegará pronto 💕', 3000);
    });
  } else { audio.pause(); btn.textContent = '▶'; $('#vinyl1')?.classList.remove('spinning'); }
}

/* ═══ finish intro ═══ */
function finishIntro() {
  const cv = $('#intro-canvas');
  cv.classList.add('gone');
  $('#intro-ui').classList.add('gone');
  document.body.classList.remove('locked');
  if (state.stage < 1) { state.stage = 1; save(true); }
  buildDots();
  // intenta llevar a la carta
  setTimeout(() => $('#carta').scrollIntoView({ behavior: 'smooth' }), 350);
  setTimeout(() => { cv.remove(); }, 1800);
}

/* ═══ reveal on scroll ═══ */
const revealObs = new IntersectionObserver(es => {
  es.forEach((e, i) => {
    if (e.isIntersecting) {
      e.target.style.transitionDelay = (i % 5) * 90 + 'ms';
      e.target.classList.add('in');
      revealObs.unobserve(e.target);
    }
  });
}, { threshold: 0.18 });
$$('.reveal').forEach(el => revealObs.observe(el));

/* ═══ puntos de navegación + progreso ═══ */
const SECTIONS = () => $$('section[data-stage]').filter(s =>
  (!s.classList.contains('after-yes') || document.body.classList.contains('yes')) &&
  (!s.classList.contains('gift-reveal') || document.body.classList.contains('gift-open')));
function buildDots() {
  const nav = $('#dots');
  nav.innerHTML = '';
  for (const s of SECTIONS()) {
    const b = document.createElement('button');
    b.dataset.label = s.id;
    b.onclick = () => s.scrollIntoView({ behavior: 'smooth' });
    if (s.id === 'carta') b.classList.add('on');
    nav.appendChild(b);
  }
}
const stageObs = new IntersectionObserver(es => {
  for (const e of es) {
    if (!e.isIntersecting) continue;
    const s = e.target;
    // punto activo
    $$('#dots button').forEach(b => b.classList.toggle('on', b.dataset.label === s.id));
    // progreso
    const st = +s.dataset.stage;
    if (!s.classList.contains('after-yes') || document.body.classList.contains('yes')) {
      if (st > state.stage) { state.stage = st; save(); }
    }
  }
}, { rootMargin: '-40% 0px -45% 0px' });
$$('section[data-stage]').forEach(s => stageObs.observe(s));

/* ═══ PREGUNTA ═══ */
(function question() {
  const yes = $('#yes'), no = $('#no'), note = $('#q-note');
  const card = yes.closest('.question-card');
  let dodges = 0;
  const notes = ['¡ey! ese botón es tímido 😌', '¿segura? 🥺', 'la respuesta correcta está al lado 💕', '¡va, una última oportunidad! 🥹'];

  function dodge() {
    if (dodges >= 4) return;
    dodges++;
    const r = card.getBoundingClientRect();
    const dx = (Math.random() - 0.5) * Math.min(260, r.width * 0.5);
    const dy = (Math.random() - 0.5) * Math.min(110, r.height * 0.4);
    no.style.transform = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px)`;
    note.textContent = notes[Math.min(dodges - 1, notes.length - 1)];
  }
  no.addEventListener('mouseenter', dodge);
  no.addEventListener('touchstart', e => {
    // en móvil: escapa los primeros 4 toques; el 5º deja pasar el click
    if (dodges < 4) { e.preventDefault(); dodge(); }
  }, { passive: false });
  no.addEventListener('click', e => {
    e.preventDefault();
    if (dodges < 4) { dodge(); return; }
    // se cierra (con la opción de volver)
    let ov = $('#no-overlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'no-overlay';
      ov.innerHTML = `<div class="no-card">
        <h2>mmm… esta puerta se cierra 😌💕</h2>
        <p>pero no pasa nada: recarga cuando quieras,<br>y lo pensamos otra vez…<br><small>(la otra respuesta sigue estando allí ✨)</small></p>
        <button class="btn btn-rose" id="no-back">lo pienso otra vez 🥺</button>
      </div>`;
      document.body.appendChild(ov);
      $('#no-back').onclick = () => { ov.remove(); dodges = 0; no.style.transform = ''; note.textContent = ''; };
    }
  });

  yes.addEventListener('click', () => {
    if (document.body.classList.contains('yes')) {
      $('#rosa').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    document.body.classList.add('yes');
    state.saidYes = true;
    if (state.stage < 4) state.stage = 4;
    save(true);
    buildDots();
    confetti(46);
    toast('¡Sabía que dirías que sí! 🎉💕', 3400);
    // cambia de canción con el gesto
    const s1 = $('#song1'), s2 = $('#song2');
    if (s1) s1.pause();
    playSong(s2, true);
    setTimeout(() => $('#rosa').scrollIntoView({ behavior: 'smooth' }), 950);
  });
})();

/* ═══ players ═══ */
$('#play1').onclick = () => toggleBtn($('#play1'), $('#song1'));
$('#play3').onclick = () => toggleBtn($('#play3'), $('#song3'));
for (const id of ['song1', 'song2', 'song3']) {
  const a = $('#' + id);
  if (a) a.addEventListener('ended', () => {
    if (id === 'song1') { $('#play1').textContent = '▶'; $('#vinyl1').classList.remove('spinning'); }
    if (id === 'song3') $('#play3').textContent = '▶';
  });
}

/* playlist */
(function playlist() {
  let audio = null, row = null;
  $$('.sp-row').forEach(r => {
    r.onclick = () => {
      const src = r.dataset.track;
      if (row === r && audio && !audio.paused) { audio.pause(); r.classList.remove('playing'); return; }
      $$('.sp-row.playing').forEach(x => x.classList.remove('playing'));
      if (audio) audio.pause();
      stopOthers(null);
      audio = new Audio(src);
      row = r;
      audio.play()
        .then(() => r.classList.add('playing'))
        .catch(() => toast(DEBUG ? `🎵 falta ${src}` : '🎵 esta llegará pronto 💕', 3000));
      audio.addEventListener('ended', () => r.classList.remove('playing'));
    };
  });
})();

/* ═══════════════════════════════════════════════
   FLOR pointillism (puerto del código Python)
   ═══════════════════════════════════════════════ */
const flower = (() => {
  const cv = $('#flower-canvas');
  const ctx = cv.getContext('2d');
  const S = 640;                       // unidad de diseño
  // ⚠ dimensionar el bitmap: sin esto el canvas queda en 300×150 y todo se dibuja fuera
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = S * dpr;
  cv.height = S * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let built = false, running = false, startTs = -1, raf = 0, soil = null, center = null;
  let stem = [], leaves = [], head = [], stamens = [], halo = [], sparks = [];
  const rnd = mulberry32(5);

  const SOIL   = [[34,25,20],[50,36,28],[68,50,37],[88,65,47],[108,82,60]];
  const STEM   = [[62,38,120],[100,58,165],[140,84,200],[60,160,140]];
  const LEAF   = [[60,150,140],[80,120,175],[130,80,195],[175,105,215]];
  const RIB    = [[210,180,255],[170,230,220]];
  const LAYERS = [
    { n:8, L:1.00, wc:0.20, off:0.00, d:520, pal:[[210,80,225],[170,58,225],[128,50,218],[96,44,205],[78,42,185]] },
    { n:6, L:0.88, wc:0.19, off:0.40, d:420, pal:[[255,150,235],[245,92,218],[205,62,218],[150,52,222]] },
    { n:5, L:0.72, wc:0.17, off:0.20, d:330, pal:[[255,205,245],[255,135,232],[238,84,216],[195,62,226]] },
    { n:4, L:0.46, wc:0.14, off:0.55, d:240, pal:[[255,238,252],[255,185,242],[255,125,228]] }
  ];
  const LEAF_DEF = [
    { s:0.10, side: 1, f:1.00, a0: 0.55, c:-0.80 },
    { s:0.16, side:-1, f:0.90, a0: 0.50, c:-0.85 },
    { s:0.40, side: 1, f:0.70, a0: 0.95, c:-0.70 },
    { s:0.33, side:-1, f:0.62, a0: 0.90, c:-0.65 }
  ];
  const pick = (pal, g) => pal[clamp(Math.round(g * (pal.length - 1)), 0, pal.length - 1)].slice();
  const jit  = (c, r, amt = 14) => c.map(v => clamp((v + (r - 0.5) * amt) / 255) * 255);

  function bez(P, s) {
    const [P0, P1, P2, P3] = P, q = 1 - s;
    return {
      x: q**3*P0[0] + 3*q*q*s*P1[0] + 3*q*s*s*P2[0] + s**3*P3[0],
      y: q**3*P0[1] + 3*q*q*s*P1[1] + 3*q*s*s*P2[1] + s**3*P3[1],
      dx: 3*q*q*(P1[0]-P0[0]) + 6*q*s*(P2[0]-P1[0]) + 3*s*s*(P3[0]-P2[0]),
      dy: 3*q*q*(P1[1]-P0[1]) + 6*q*s*(P2[1]-P1[1]) + 3*s*s*(P3[1]-P2[1])
    };
  }
  const profile = u => Math.sin(Math.PI * clamp(Math.pow(clamp(u), 0.75), 0, 1)) ** 0.85;
  function areaU(n) {
    const out = [];
    while (out.length < n) {
      const u = rnd();
      if (rnd() < profile(u)) out.push(u);
    }
    return out;
  }

  function build() {
    built = true;
    const cx = S / 2, y0 = S * 0.80, Ls = S * 0.38, Lf = S * 0.235;
    // en pantallas pequeñas (celular) se reducen partículas para mantener60 fps
    const Q = innerWidth < 480 ? 0.6 : 1;

    // suelo (estático)
    soil = document.createElement('canvas');
    soil.width = S; soil.height = S;
    const sc = soil.getContext('2d');
    for (let i = 0; i < 2200 * Q; i++) {
      const x = rnd() * S;
      const d = Math.pow(rnd(), 1.5) * 0.14 * S;
      const y = y0 + d;
      const depth = d / (0.14 * S);
      const edge = clamp(Math.min(x, S - x) / (0.2 * S)) ** 0.8;
      const bright = (1 - depth) ** 0.8 * edge * (0.55 + 0.35 * rnd());
      const col = pick(SOIL, rnd()).map(v => v * bright);
      sc.fillStyle = rgbA(col, 1);
      sc.fillRect(x, y, rnd() < 0.75 ? 1.4 : 2.2, 1.4);
    }

    // tallo
    const sway0 = 0;
    const P = [
      [cx, y0 + 4],
      [cx - 0.06 * Ls + sway0 * 0.5, y0 - 0.33 * Ls],
      [cx + 0.05 * Ls + sway0, y0 - 0.74 * Ls],
      [cx + sway0, y0 - Ls]
    ];
    stem = [];
    for (let i = 0; i < 520 * Q; i++) {
      const s = rnd(), lat = (rnd() < 0.18 ? (rnd() < 0.5 ? -1 : 1) * (0.85 + rnd() * 0.15) : rnd() * 2 - 1);
      const b = bez(P, s);
      const nn = Math.hypot(b.dx, b.dy) + 1e-6;
      const w = 0.0085 * S * (1 - 0.3 * s);
      const off = lat * w * 1.6;
      stem.push({
        x: b.x - b.dy / nn * off, y: b.y + b.dx / nn * off,
        col: jit(pick(STEM, s * 0.8 + rnd() * 0.2 + (rnd() < 0.12 ? 0.8 : 0)), rnd(), 18),
        r: rnd() < 0.45 ? 1.6 : 1.1, s
      });
    }

    // hojas
    leaves = [];
    for (const def of LEAF_DEF) {
      const b = bez(P, def.s);
      const LL = 0.19 * S * def.f;
      const n = Math.round(240 * Q);
      const us = areaU(n);
      for (let i = 0; i < n; i++) {
        const u = us[i];
        let v = rnd() * 2 - 1;
        if (rnd() < 0.09) v = (rnd() - 0.5) * 0.06; // nervadura
        const rib = Math.abs(v) < 0.06;
        const m = def.side;
        const am = def.a0 + def.c * u * 0.5;
        const al = def.a0 + def.c * u;
        const arg = Math.PI * (def.c * u * 0.5);
        const sc2 = Math.abs(arg) < 1e-6 ? 1 : Math.sin(arg) / arg;   // sinc
        const lat = v * 0.27 * LL * profile(u);
        const X = b.x + LL * u * m * Math.cos(am) * sc2 - lat * Math.sin(al);
        const Y = b.y - (LL * u * Math.sin(am) * sc2 + lat * m * Math.cos(al));
        leaves.push({
          x: X, y: Y,
          col: rib ? pick(RIB, rnd()) : jit(pick(LEAF, u + rnd() * 0.4), rnd(), 22),
          r: rnd() < 0.45 ? 1.6 : 1.1, u
        });
      }
    }

    // cabeza (pétalos por capas)
    head = [];
    const hx = P[3][0], hy = P[3][1];
    for (let li = 0; li < LAYERS.length; li++) {
      const Ly = LAYERS[li];
      for (let i = 0; i < Ly.n; i++) {
        const th = 2 * Math.PI * i / Ly.n + Ly.off + (rnd() - 0.5) * 0.2;
        const Lp = Lf * Ly.L * (0.92 + rnd() * 0.16);
        const dPts = Math.round(Ly.d * Q);
        const us = areaU(dPts);
        for (let k = 0; k < dPts; k++) {
          const u = us[k];
          let v = rnd() * 2 - 1;
          if (rnd() < 0.14) v = (v < 0 ? -1 : 1) * (0.85 + rnd() * 0.15);
          const A0 = 0.60 + (1.00 - 0.60) * 0.85;      // casi abierto
          const K  = -1.20 + (0.45 + 1.20) * 0.85;
          const am = A0 + K * u * 0.5;
          const snc = Math.sin(Math.PI * (K * u * 0.5)) / (Math.PI * (K * u * 0.5) || 1);
          let rr = Lp * u * Math.sin(am) * snc;
          let hh = Lp * u * Math.cos(am) * snc;
          const lat = v * Ly.wc * Lp * profile(u);
          rr += 0.025 * Lf - 0.5 * lat * lat / (Lp + 1);
          const cth = Math.cos(th), sth = Math.sin(th);
          // proyección ligera (tau fija de apertura)
          const tau = 0.20 + 0.36 * 0.85;
          const xl = cth * rr - sth * lat, yl = hh, zl = sth * rr + cth * lat;
          const ct = Math.cos(tau), st = Math.sin(tau);
          const yp = yl * ct - zl * st;
          const X = hx + xl, Y = hy - yp;
          const shade = clamp(0.72 + 0.28 * clamp(zl / Lf * 0.5 + 0.5) + 0.12 * (hh / Lf), 0.5, 1.2);
          let col = pick(Ly.pal, u + rnd() * 0.35).map(v2 => v2 * shade);
          if (Math.abs(v) > 0.9 && rnd() < 0.5) col = [220, 190, 255].map(v2 => v2 * shade);
          if (rnd() < 0.03) col = [255, 235, 255];
          head.push({ x: X, y: Y, col: jit(col, rnd(), 16), r: rnd() < 0.3 ? 2 : 1.3, z: zl, li });
        }
      }
    }
    head.sort((a, b) => a.z - b.z);          // pintar de atrás hacia adelante

    // estambres
    stamens = [];
    for (let i = 0; i < 130 * Q; i++) {
      const th = rnd() * Math.PI * 2, t = 1 - Math.pow(rnd(), 1.6);
      const rr = Lf * 0.42 * t, yy = Lf * 0.16 * t;
      stamens.push({
        x: hx + Math.cos(th) * rr, y: hy - yy - Math.sin(th) * rr * 0.4,
        col: [[255,240,255],[255,215,235],[255,230,150]][(rnd() * 3) | 0],
        r: t > 0.85 ? 2 : 1.3
      });
    }

    // halo + chispas orbitando
    halo = [];
    for (let i = 0; i < 320 * Q; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.min(Math.abs((rnd() - 0.5) * 2.2), 1.6);
      halo.push({ a, r, b: Math.pow(1 - r / 1.6, 1.5) * 0.55, ph: rnd() });
    }
    sparks = [];
    for (let i = 0; i < 70 * Q; i++) {
      sparks.push({ a: rnd() * Math.PI * 2, rho: 0.25 + rnd() * 1.15, ph: rnd(), sp: 0.6 + rnd() * 0.8,
                    hue: rnd() < 0.5 ? [255,215,255] : [255,150,235] });
    }
    // centro para halo
    center = { hx, hy, Lf };
  }

  function frame(now) {
    if (!running) return;
    const t = (now - startTs) / 1000;
    const T = clamp(t / 9);                    // 9 s de floración
    const stemG = smooth(T, 0, 0.28);
    const leafG = smooth(T, 0.16, 0.48);
    const headS = smooth(T, 0.32, 0.62);
    const bloom = smooth(T, 0.5, 0.85);
    const glow  = smooth(T, 0.72, 1);
    const sway  = Math.sin(t * 0.9) * 5 * stemG * (1 - 0.4 * 0);

    ctx.clearRect(0, 0, S, S);
    if (soil) ctx.drawImage(soil, 0, 0);

    const off = (p, k = 1) => sway * k * clamp(p.y < 400 ? (400 - p.y) / 260 : 1);

    // tallo
    if (stemG > 0.02) {
      const nv = Math.floor(stem.length * clamp(stemG, 0.08, 1));
      for (let i = 0; i < nv; i++) {
        const p = stem[i];
        ctx.fillStyle = rgbA(p.col, 1);
        ctx.fillRect(p.x + off(p, 0.6), p.y, p.r, p.r);
      }
    }
    // hojas
    if (leafG > 0.02) {
      const nv = Math.floor(leaves.length * clamp(leafG, 0.1, 1));
      for (let i = 0; i < nv; i++) {
        const p = leaves[i];
        ctx.fillStyle = rgbA(p.col, 1);
        ctx.fillRect(p.x + off(p, 0.7), p.y, p.r, p.r);
      }
    }
    // pétalos
    if (headS > 0.02 && center) {
      const c = center;
      const grow = 0.25 + 0.75 * headS;
      const cx0 = c.hx + off({ y: c.hy }, 1), cy0 = c.hy;
      for (const p of head) {
        const X = cx0 + (p.x - c.hx) * grow;
        const Y = cy0 + (p.y - c.hy) * grow;
        ctx.fillStyle = rgbA(p.col, 1);
        ctx.fillRect(X, Y, p.r, p.r);
      }
      // estambres al abrir
      if (bloom > 0.3) {
        ctx.globalAlpha = clamp((bloom - 0.3) / 0.7);
        for (const p of stamens) {
          ctx.fillStyle = rgbA(p.col, 1);
          ctx.fillRect(cx0 + (p.x - c.hx) * grow, cy0 + (p.y - c.hy) * grow, p.r, p.r);
        }
        ctx.globalAlpha = 1;
      }
      // halo + anillos
      if (glow > 0.02) {
        const ccx = cx0, ccy = cy0 - c.Lf * 0.25;
        const g = ctx.createRadialGradient(ccx, ccy, 10, ccx, ccy, c.Lf * 1.35);
        g.addColorStop(0, `rgba(210,150,255,${0.30 * glow})`);
        g.addColorStop(1, 'rgba(210,150,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, S);
        for (const h of halo) {
          const rr = h.r * c.Lf * 1.05;
          const br = h.b * glow * (0.85 + 0.3 * Math.sin(t * 1.3 + h.ph * 6.28));
          ctx.fillStyle = `rgba(150,70,240,${clamp(br)})`;
          ctx.fillRect(ccx + Math.cos(h.a + t * 0.05) * rr, ccy + Math.sin(h.a + t * 0.05) * rr, 1.6, 1.6);
        }
        for (const s of sparks) {
          const life = (t * 0.1 * s.sp + s.ph) % 1;
          const rr = s.rho * c.Lf * (0.6 + 0.6 * life);
          const a = Math.sin(Math.PI * life) ** 0.8 * glow;
          ctx.fillStyle = rgbA(s.hue, clamp(a));
          const px = ccx + Math.cos(s.a + t * 0.12) * rr;
          const py = ccy + Math.sin(s.a + t * 0.12) * rr - life * 0.2 * c.Lf;
          ctx.fillRect(px, py, s.sp > 1 ? 2.2 : 1.4, s.sp > 1 ? 2.2 : 1.4);
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  return {
    startOnce() {
      if (!built) build();
      if (running) return;
      running = true;
      if (startTs < 0) startTs = performance.now();   // la floración no se reinicia
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
})();

new IntersectionObserver(es => {
  es.forEach(e => e.isIntersecting ? flower.startOnce() : flower.stop());
}, { threshold: 0.25 }).observe($('#flower-canvas'));

/* ═══════════════════════════════════════════════
   CORAZÓN — te amo en 20 idiomas
   ═══════════════════════════════════════════════ */
const heartArt = (() => {
  const cv = $('#heart-canvas');
  const ctx = cv.getContext('2d');
  const S = 480;
  // ⚠ dimensionar el bitmap (mismo fix que la flor)
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = S * dpr;
  cv.height = S * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let labels = [], running = false, startTs = -1, raf = 0;
  const PHRASES = [
    'Te amo', 'Seni seviyorum', "Je t'aime", 'Ich liebe dich', 'Ti amo',
    'Eu te amo', 'Я тебя люблю', '사랑해', '愛してる', '我爱你',
    "Σ' αγαπώ", 'Ik hou van jou', 'Jag älskar dig', 'Kocham cię',
    'ฉันรักเธอ', 'Anh yêu em', 'Aku cinta kamu', 'मैं तुमसे प्यार करता हूँ',
    'Te quiero', 'Para siempre 💕'
  ];
  function heartXY(a) {
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2*a) - 2 * Math.cos(3*a) - Math.cos(4*a);
    return [x, y];
  }
  function inside(x, y) { // coords normalizadas -1.4..1.4 / -1.3..1.6
    const t = x * x + y * y - 1;
    return t * t * t - x * x * y ** 3 <= 0;
  }
  function build() {
    const rnd = mulberry32(11);
    labels = [];
    let guard = 0;
    while (labels.length < PHRASES.length && guard++ < 4000) {
      const x = (rnd() * 2.6 - 1.3), y = (rnd() * 2.7 - 1.2);
      if (!inside(x, y)) continue;
      const ok = labels.every(l => Math.hypot(l.x - x, l.y - y) > 0.34);
      if (!ok) continue;
      const rad = Math.hypot(x / 1.4, (y - 0.15) / 1.4);
      labels.push({
        x, y, text: PHRASES[labels.length],
        size: 14 + (1 - clamp(rad)) * 8,   // legible cuando el canvas baja a ~360 px
        col: mix([255, 90, 140], [255, 214, 240], clamp(0.3 + (y + 1.2) / 2.7)),
        ph: rnd()
      });
    }
    labels.sort((a, b) => b.y - a.y);
  }
  function frame(now) {
    if (!running) return;
    const t = (now - startTs) / 1000;
    ctx.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S * 0.52, K = S / 42;
    // relleno del corazón
    ctx.beginPath();
    for (let i = 0; i <= 360; i++) {
      const [x, y] = heartXY(i / 360 * Math.PI * 2);
      const px = cx + x * K, py = cy - y * K;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    const pulse = 1 + 0.02 * Math.sin(t * 2.2);
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(pulse, pulse); ctx.translate(-cx, -cy);
    const g = ctx.createRadialGradient(cx, cy - 40, 20, cx, cy, 260);
    g.addColorStop(0, 'rgba(255,111,165,.34)');
    g.addColorStop(1, 'rgba(255,60,120,.10)');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(255,170,205,.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    // frases
    for (let i = 0; i < labels.length; i++) {
      const l = labels[i];
      const a = clamp((t - 0.3 - i * 0.14) / 0.7);
      if (a <= 0) continue;
      const shimmer = 0.85 + 0.15 * Math.sin(t * 2 + l.ph * 9);
      ctx.font = `600 ${l.size}px "Segoe UI",system-ui,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgbA(l.col, a * shimmer);
      // ⚠ las frases viven en coords normalizadas (-1..1): escalar al tamaño real
      // del corazón paramétrico (x: ±16, y: ±13) antes de multiplicar por K
      ctx.fillText(l.text, cx + l.x * 16 * K, cy - l.y * 13 * K);
    }
    raf = requestAnimationFrame(frame);
  }
  return {
    start() {
      if (!labels.length) build();
      if (running) return;
      running = true;
      if (startTs < 0) startTs = performance.now();   // no reinicia la entrada
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
})();
new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? heartArt.start() : heartArt.stop()),
  { threshold: 0.3 }).observe($('#heart-canvas'));

/* ═══ CANDADO · CONTADOR · ACTO 2 ═══ */
(function gift() {
  const lock = $('#lock'), box = $('#lock-box'), cd = $('#countdown'), gift = $('#gift');
  let unlocked = false;

  function showGift(withConfetti) {
    if (unlocked) return;
    unlocked = true;
    lock.classList.add('open');
    box.classList.add('unlocked');
    box.classList.add('celebrate');
    $('#lock-box .lock-title').textContent = '¡Feliz cumpleaños, Cinthia! 🎂';
    $('#lock-box .lock-sub').innerHTML = 'hoy cumples <strong>17</strong> 🌸 — este regalo es solo tuyo';
    cd.classList.add('hidden');
    $('#lock-box .lock-hint').textContent = 'esto era solo para ti… léelo con calma 💕';
    gift.classList.remove('hidden');
    document.body.classList.add('gift-open');
    buildDots();
    try { dispatchEvent(new Event('resize')); } catch (e) {}
    const cine = document.querySelector('#cinema');
    if (cine) { cine.classList.add('on'); setTimeout(() => cine.classList.remove('on'), 700); }
    const amb = document.querySelector('#ambient');
    if (amb) { amb.volume = 0; amb.play().then(() => {
      const iv = setInterval(() => { amb.volume = Math.min(0.3, amb.volume + 0.03); if (amb.volume >= 0.3) clearInterval(iv); }, 150);
    }).catch(() => {}); }
    $$('.reveal', gift).forEach(el => el.classList.add('in'));
    if (withConfetti) {
      confetti(60);
      toast('🎉 ¡Feliz cumpleaños, Cinthia! 🎂', 4200);
    }
    state.gift = true;
    if (state.stage < 9) state.stage = 9;
    save(true);
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), withConfetti ? 700 : 0);
  }

  function tick() {
    const diff = UNLOCK_AT - Date.now();
    if (diff <= 0 || DEBUG) {
      const firstTime = !state.gift;          // confeti solo la primera vez real
      showGift(firstTime && !DEBUG);
      clearInterval(iv);
      return;
    }
    const s = Math.floor(diff / 1000);
    $('#cd-d').textContent = String(Math.floor(s / 86400));
    $('#cd-h').textContent = String(Math.floor(s % 86400 / 3600)).padStart(2, '0');
    $('#cd-m').textContent = String(Math.floor(s % 3600 / 60)).padStart(2, '0');
    $('#cd-s').textContent = String(s % 60).padStart(2, '0');
    if (state.gift) showGift(false); // ya lo abrió antes
  }
  let iv = setInterval(tick, 1000);
  tick();

  // tocar el candado antes de tiempo → pista
  box.addEventListener('click', e => {
    if (unlocked) return;
    if (e.target.closest('#gift')) return;
    toast(DEBUG ? '🎂 (preview: candado abierto por ?ver=2)' : '🔒 todavía no… vuelve el 13 de diciembre 🎂', 3000);
  });
  if (state.gift && DEBUG) showGift(false);
})();

/* ═══ REENTRADA (no repetir el acto 1) ═══ */
(function reentry() {
  const ov = $('#reentry');
  const show = state.stage > 0 && !params.has('fresh') && location.hash !== '#cumple';
  if (show) ov.classList.remove('hidden');

  $('#re-go-gift').onclick = () => {
    ov.classList.add('hidden');
    $('#cumple').scrollIntoView({ behavior: 'smooth' });
  };
  $('#re-continue').onclick = () => {
    ov.classList.add('hidden');
    const target = $(`section[data-stage="${state.stage}"]`) || $('#carta');
    target.scrollIntoView({ behavior: 'smooth' });
  };
  $('#re-fresh').onclick = () => {
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.href = location.pathname;
  };
})();

/* ═══ botones extra ═══ */
$('#skip-intro').onclick = e => { e.stopPropagation(); intro.skip(); };
$('#intro-canvas').onclick = e => intro.start(e);
$('#go-gift').onclick = () => $('#cumple').scrollIntoView({ behavior: 'smooth' });
$('#footer-date').textContent = new Date().toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

/* ═══ arranque ═══ */
(function boot() {
  if (state.saidYes) document.body.classList.add('yes');
  buildDots();

  const skipIntro = state.stage > 0 || location.hash === '#cumple';
  if (skipIntro) {
    document.body.classList.remove('locked');
    $('#intro-canvas').remove();
    $('#intro-ui').classList.add('gone');
    if (state.stage < 1) { state.stage = 1; save(true); }
    if (location.hash === '#cumple') {
      $('#reentry').classList.add('hidden');
      setTimeout(() => $('#cumple').scrollIntoView(), 60);
    }
  } else {
    intro.buildIfIdle();
  }

  // si ya dijo que sí y hay progreso, asegura visibilidad
  if (state.saidYes) $$('.after-yes').forEach(s => s.classList.add('in'));
})();


/* ══════════ REGALOS EXTRA DEL ACTO 2 ══════════ */
(function giftsExtra() {
  /* — "Tú y Yo": particulas -> corazon + ECG (adaptado de tu codigo) — */
  const hc = document.querySelector('#tyj-heart');
  const ec = document.querySelector('#pulse');
  if (hc && ec) {
    const n1 = document.querySelector('#tyj-n1'), n2 = document.querySelector('#tyj-n2');
    if (n1) n1.textContent = 'Jefferson';
    if (n2) n2.textContent = 'Cinthia';
    const ctx = hc.getContext('2d'), ectx = ec.getContext('2d');
    let W = 0, H = 0;
    const onResize = () => {
      const r = hc.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      hc.width = W; hc.height = H; ec.width = W; ec.height = H;
    };
    addEventListener('resize', onResize);
    onResize();

    const N = 640, parts = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      parts.push({
        hx: 16 * Math.pow(Math.sin(t), 3),
        hy: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t),
        x: 0, y: 0, sx: 0, sy: 0,
        ph: Math.random() * Math.PI * 2,
        sp: 0.5 + Math.random() * 1.1
      });
    }
    const seed = () => {
      const R = Math.max(W, H) * 0.6;
      parts.forEach(p => {
        const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.7;
        p.sx = W / 2 + Math.cos(a) * R * r;
        p.sy = H / 2 + Math.sin(a) * R * r;
        p.x = p.sx; p.y = p.sy;
      });
    };
    seed();

    let t0 = performance.now() - 3200, raf = 0, running = false;
    const frame = (now) => {
      const t = (now - t0) / 1000;
      const cyc = t % 30;
      let conv = 1;
      if (cyc < 3) conv = cyc / 3;                     // se forma
      else if (cyc > 15 && cyc < 22) conv = 1 - (cyc - 15) / 7;  // se deshace
      else if (cyc >= 22) conv = (cyc - 22) / 8;       // vuelve
      const ease = conv * conv * (3 - 2 * conv);
      const s = Math.min(W / 40, H / 36) * 1.0;
      const cx = W / 2, cy = H * 0.55;

      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.ph += 0.02 * p.sp;
        const hx = cx + p.hx * s, hy = cy - p.hy * s;
        const tx = p.sx + (hx - p.sx) * ease;
        const ty = p.sy + (hy - p.sy) * ease;
        p.x += (tx - p.x) * 0.09;
        p.y += (ty - p.y) * 0.09;
        const tw = 0.55 + 0.45 * Math.sin(t * 2.2 + p.ph);
        const a = (0.12 + 0.88 * ease) * tw;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.4 + tw * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,' + (110 + Math.floor(90 * tw)) + ',' + (165 + Math.floor(60 * tw)) + ',' + a.toFixed(3) + ')';
        ctx.fill();
      }
      if (ease > 0.9) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.4);
        g.addColorStop(0, 'rgba(255,111,165,0.10)');
        g.addColorStop(1, 'rgba(255,111,165,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      /* ECG barriendo */
      ectx.clearRect(0, 0, W, H);
      ectx.strokeStyle = 'rgba(255,143,166,0.75)';
      ectx.lineWidth = 1.6;
      ectx.beginPath();
      const base = H * 0.52, shift = (t * 0.35) % 1;
      for (let x = 0; x <= W; x += 2) {
        const u = ((x / W) + shift) % 1;
        let v = Math.sin(u * Math.PI * 4) * 0.05;
        if (u > 0.46 && u < 0.54) v = -Math.sin((u - 0.48) / 0.06 * Math.PI) * 0.95;
        else if (u > 0.54 && u < 0.63) v = Math.sin((u - 0.585) / 0.085 * Math.PI) * 0.38;
        const y = base + v * Math.min(H * 0.34, 150);
        if (x === 0) ectx.moveTo(x, y); else ectx.lineTo(x, y);
      }
      ectx.stroke();

      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running) return;
      running = true; onResize(); seed();
      const nm = document.querySelector('.tyj-names');
      if (nm) nm.classList.add('names-in');
      t0 = performance.now() - 3200; // arranca ya con el corazon formado
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? start() : stop()),
      { threshold: 0.2 }).observe(document.querySelector('#estrellas'));
  }

  /* — video del ramo: reproduce al estar a la vista — */
  const rv = document.querySelector('#ramoVideo');
  if (rv) {
    rv.addEventListener('error', () => {
      toast(DEBUG ? '📹 falta ramo.mp4 en el repo (zip 04-regalo)' : '📹 este regalo aún se está preparando…', 3800);
    }, true);
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) rv.play().catch(() => {});
      else rv.pause();
    }), { threshold: 0.35 }).observe(rv);
  }

  /* — flor: frases rotativas + musica con boton — */
  const FRASES = [
    'Este detalle es para tí, no porque sea mi cumpleaños, sino porque lo eres tú.',
    'Si llegaste hasta aquí, quiero que sepas que eres la mejor decisión que he tomado 💕',
    'No sé qué nos depare el futuro, pero sé que quiero recorrerlo contigo 🌸',
    'Gracias por existir, Cinthia. Eres mi persona favorita ✨',
    'Feliz cumpleaños, mi niña preciosa 🎂… y feliz por tenerte 🎉'
  ];
  const florImg = document.querySelector('.flor-img');
  if (florImg) florImg.addEventListener('error', () => {
    toast(DEBUG ? '📹 falta flor.gif en el repo (zip 04-regalo)' : '🌸 este detalle no cargó…', 3400);
  });
  const fe = document.querySelector('#frase');
  if (fe) {
    let fi = 0;
    setInterval(() => {
      fe.classList.add('hide');
      setTimeout(() => {
        fi = (fi + 1) % FRASES.length;
        fe.textContent = FRASES[fi];
        fe.classList.remove('hide');
      }, 500);
    }, 5500);
  }
  const fa = document.querySelector('#flor-audio'), fab = document.querySelector('#flor-audio-btn');
  if (fa && fab) {
    fab.addEventListener('click', () => {
      if (fa.paused) {
        const ambP = document.querySelector('#ambient');
        if (ambP) ambP.pause();
        fa.play().then(() => { fab.textContent = '🔊 pausar la música'; })
          .catch(() => { toast('no se pudo reproducir 😅', 2200); });
      } else {
        fa.pause();
        fab.textContent = '▶️ poner la música';
      }
    });
  }
})();

/* ══════════ PULIDO FINAL (sobre · pétalos · globos) ══════════ */
(function giftPolish() {
  const gift = document.querySelector('#gift'), env = document.querySelector('#envelope');
  if (gift && env) {
    let opening = false;
    env.addEventListener('click', () => {
      if (gift.classList.contains('opened') || opening) return;
      opening = true;
      env.classList.add('open');
      setTimeout(() => {
        gift.classList.add('opened');
        gift.scrollIntoView({ behavior: 'smooth', block: 'start' });
        confetti(34);
        const t = document.querySelector('.letter-title');
        if (t && !reduced) {
          const chars = Array.from(t.textContent);
          t.textContent = ''; t.classList.add('typing');
          let i = 0;
          const iv = setInterval(() => {
            t.textContent = chars.slice(0, ++i).join('');
            if (i >= chars.length) { clearInterval(iv); setTimeout(() => t.classList.remove('typing'), 1100); }
          }, 42);
        }
        const bal = document.querySelector('#balloons'), sign = document.querySelector('#gift .sign');
        if (bal && sign) {
          const io = new IntersectionObserver(es => es.forEach(e2 => {
            if (e2.isIntersecting) { bal.classList.add('go'); confetti(46); io.disconnect(); }
          }), { threshold: 0.7 });
          io.observe(sign);
        }
      }, 680);
    });
  }

  // — reintento de la música con el primer toque (política de autoplay) —
  const rampAmb = (a) => {
    a.volume = 0;
    a.play().then(() => {
      const iv = setInterval(() => {
        a.volume = Math.min(0.3, a.volume + 0.03);
        if (a.volume >= 0.3) clearInterval(iv);
      }, 150);
    }).catch(() => {});
  };
  const onFirstGesture = () => {
    const a = document.querySelector('#ambient');
    if (a && a.paused && document.body.classList.contains('gift-open')) rampAmb(a);
    removeEventListener('pointerdown', onFirstGesture);
    removeEventListener('click', onFirstGesture);
  };
  addEventListener('pointerdown', onFirstGesture);
  addEventListener('click', onFirstGesture);

  const pc = document.querySelector('#petals');
  if (pc && !reduced) {
    const px = pc.getContext('2d');
    let pw = innerWidth, ph = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const sizeP = () => { pw = innerWidth; ph = innerHeight;
      pc.width = pw * dpr; pc.height = ph * dpr; px.setTransform(dpr, 0, 0, dpr, 0, 0); };
    addEventListener('resize', sizeP); sizeP();
    const petals = Array.from({ length: 16 }, () => ({
      x: Math.random(), y: Math.random(), r: 4.5 + Math.random() * 6,
      sp: 0.25 + Math.random() * 0.5, ph2: Math.random() * 6.28,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.03,
      c: Math.random() < 0.68 ? '#ff8fb8' : (Math.random() < 0.5 ? '#ffd66b' : '#b79cff')
    }));
    const loop = () => {
      if (document.body.classList.contains('gift-open')) {
        px.clearRect(0, 0, pw, ph);
        for (const p of petals) {
          p.y += p.sp * 16 / ph;
          if (p.y > 1.08) { p.y = -0.08; p.x = Math.random(); }
          p.ph2 += 0.012; p.rot += p.vr;
          const X = p.x * pw + Math.sin(p.ph2) * 30, Y = p.y * ph;
          px.save(); px.translate(X, Y); px.rotate(p.rot);
          px.globalAlpha = 0.5; px.fillStyle = p.c;
          px.beginPath(); px.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.28); px.fill();
          px.globalAlpha = 0.85; px.fillStyle = '#ffe1ec';
          px.beginPath(); px.ellipse(p.r * 0.35, 0, p.r * 0.45, p.r * 0.26, 0, 0, 6.28); px.fill();
          px.restore();
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
})();
