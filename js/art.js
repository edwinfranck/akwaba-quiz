/* Illustrations : émojis animés Noto (Lottie), drapeau ondulant (canvas), dessins SVG, icônes, cœurs. */

const Emoji = (() => {
  const cache = new Map();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      const a = e.target._anim;
      if (!a || e.target.hasAttribute('data-static')) continue;
      e.isIntersecting ? a.play() : a.pause();
    }
  }) : null;

  function load(code) {
    if (!cache.has(code)) {
      cache.set(code, fetch('emoji/' + code + '.json').then((r) => {
        if (!r.ok) throw new Error('missing ' + code);
        return r.text();
      }));
    }
    return cache.get(code);
  }
  const glyph = (code) => String.fromCodePoint(...code.split('_').map((h) => parseInt(h, 16)));

  function mount(el) {
    const code = el.dataset.emoji;
    load(code).then((txt) => {
      if (!el.isConnected || typeof lottie === 'undefined') throw new Error('gone');
      const isStatic = el.hasAttribute('data-static');
      const anim = lottie.loadAnimation({
        container: el, renderer: 'svg', loop: true, autoplay: false,
        animationData: JSON.parse(txt), rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
      });
      el._anim = anim;
      if (isStatic) anim.addEventListener('DOMLoaded', () => anim.goToAndStop(Math.floor(anim.totalFrames * 0.3), true));
      if (io) io.observe(el); else if (!isStatic) anim.play();
    }).catch(() => {
      if (!el.isConnected || el._anim) return;
      el.style.cssText += ';display:grid;place-items:center;line-height:1;font-size:' + Math.max(18, el.clientHeight * 0.8) + 'px';
      el.textContent = glyph(code);
    });
  }

  return {
    html: (code, opts = {}) => `<div class="lot${opts.cls ? ' ' + opts.cls : ''}" data-emoji="${code}"${opts.static ? ' data-static' : ''}></div>`,
    scan(root) { root.querySelectorAll('.lot[data-emoji]:not([data-m])').forEach((el) => { el.dataset.m = '1'; mount(el); }); },
    cleanup(root) {
      root.querySelectorAll('.lot[data-m]').forEach((el) => {
        if (el._anim) { if (io) io.unobserve(el); el._anim.destroy(); el._anim = null; }
      });
    },
    preload(codes) { codes.forEach((c) => load(c).catch(() => {})); },
  };
})();

/* Drapeau ivoirien qui ondule : dessiné colonne par colonne, avec ombre et lumière qui suivent la vague. */
const Flags = (() => {
  const live = new Set();
  let raf = 0;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    es.forEach((e) => { e.target._vis = e.isIntersecting; });
    kick();
  }) : null;

  function draw(cv, t) {
    const r = cv._size, g = cv._g, dpr = cv._dpr;
    const W = r.w, H = r.h;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const big = W > 80;
    const poleW = Math.max(3, W * 0.03), x0 = poleW + 2, fw = W - x0 - 4, fh = H * 0.62, y0 = H * 0.12;
    const A = fh * (big ? 0.075 : 0.06), step = big ? 2 : 1.5;
    // mât
    g.fillStyle = '#8C6A4A';
    g.beginPath(); g.roundRect ? g.roundRect(1, y0 - 4, poleW, H - y0 + 2, poleW / 2) : g.rect(1, y0 - 4, poleW, H - y0 + 2); g.fill();
    g.fillStyle = '#FFC800';
    g.beginPath(); g.arc(1 + poleW / 2, y0 - 5, poleW * 0.85, 0, 7); g.fill();
    // tissu
    for (let x = 0; x <= fw; x += step) {
      const k = x / fw, ph = k * Math.PI * 2.4 - t * 3.6;
      const dy = Math.sin(ph) * A * (0.25 + k), shade = Math.cos(ph) * (0.25 + k * 0.75);
      g.fillStyle = k < 1 / 3 ? '#F77F00' : k < 2 / 3 ? '#FFFDF8' : '#00A86B';
      g.fillRect(x0 + x, y0 + dy, step + 0.6, fh);
      g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade * 0.22})` : `rgba(0,0,0,${-shade * 0.16})`;
      g.fillRect(x0 + x, y0 + dy, step + 0.6, fh);
    }
  }
  function frame(now) {
    raf = 0;
    let any = false;
    for (const cv of live) {
      if (!cv.isConnected) { live.delete(cv); if (io) io.unobserve(cv); continue; }
      if (cv._vis === false) continue;
      any = true; draw(cv, now / 1000 + cv._ph);
    }
    if (any) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && live.size) raf = requestAnimationFrame(frame); }
  function setup(cv) {
    const r = cv.getBoundingClientRect();
    cv._dpr = Math.min(2, window.devicePixelRatio || 1);
    cv._size = { w: r.width || 60, h: r.height || 44 };
    cv.width = Math.round(cv._size.w * cv._dpr); cv.height = Math.round(cv._size.h * cv._dpr);
    cv._g = cv.getContext('2d'); cv._ph = Math.random() * 3;
    live.add(cv); if (io) io.observe(cv);
  }
  return {
    html: () => '<canvas class="flag" data-flag role="img" aria-label="Drapeau de la Côte d’Ivoire"></canvas>',
    scan(root) { root.querySelectorAll('canvas[data-flag]:not([data-m])').forEach((c) => { c.dataset.m = '1'; setup(c); }); kick(); },
  };
})();

const Art = (() => {
  const INK = '#2B2420';
  const svgs = {
    elephant: `<svg class="svg-art" viewBox="0 0 120 100" role="img" aria-label="Éléphant">
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path class="tail" d="M97 44 q11 5 8 18" fill="none"/>
        <rect x="42" y="60" width="13" height="28" rx="5" fill="#8995A6"/>
        <rect x="80" y="60" width="13" height="28" rx="5" fill="#8995A6"/>
        <ellipse cx="66" cy="48" rx="34" ry="25" fill="#AEB8C6"/>
        <path d="M50 30 h10.7 v12 h-10.7z" fill="#F77F00" stroke-width="2.5"/>
        <path d="M60.7 30 h10.6 v12 h-10.6z" fill="#fff" stroke-width="2.5"/>
        <path d="M71.3 30 h10.7 v12 h-10.7z" fill="#00A86B" stroke-width="2.5"/>
        <rect x="52" y="62" width="13" height="27" rx="5" fill="#AEB8C6"/>
        <rect x="88" y="60" width="12" height="28" rx="5" fill="#AEB8C6"/>
        <g class="trunk">
          <path d="M17 44 C6 56 6 74 17 82" fill="none" stroke-width="14"/>
          <path d="M17 44 C6 56 6 74 17 82" fill="none" stroke="#AEB8C6" stroke-width="8"/>
        </g>
        <circle cx="30" cy="38" r="20" fill="#AEB8C6"/>
        <path class="ear" d="M38 22 C60 15 66 44 53 58 C46 63 37 56 37 47 Z" fill="#CBD3DE"/>
        <path d="M22 53 q-2 11 9 13" fill="none" stroke-width="8"/>
        <path d="M22 53 q-2 11 9 13" fill="none" stroke="#fff" stroke-width="3.5"/>
        <g class="blink"><circle cx="26" cy="34" r="3.2" fill="${INK}" stroke="none"/><circle cx="27" cy="33" r="1" fill="#fff" stroke="none"/></g>
      </g></svg>`,
    alloco: `<svg class="svg-art" viewBox="0 0 100 100" role="img" aria-label="Alloco">
      <path class="steam" d="M34 40 q-6 -8 0 -16 t0 -16"/><path class="steam" d="M52 38 q-6 -8 0 -16 t0 -16"/><path class="steam" d="M70 40 q-6 -8 0 -16 t0 -16"/>
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
        <ellipse cx="50" cy="70" rx="45" ry="19" fill="#fff"/>
        <ellipse cx="50" cy="68" rx="34" ry="12" fill="#FFF6DD" stroke-width="2"/>
        <g class="bob">
          <g transform="rotate(-18 32 60)"><rect x="19" y="52" width="27" height="16" rx="8" fill="#E8921C"/><rect x="23" y="55" width="18" height="5" rx="2.5" fill="#FFC85A" stroke="none"/></g>
          <g transform="rotate(14 66 58)"><rect x="52" y="50" width="27" height="16" rx="8" fill="#D97F12"/><rect x="56" y="53" width="18" height="5" rx="2.5" fill="#FFC85A" stroke="none"/></g>
          <g transform="rotate(4 47 70)"><rect x="33" y="62" width="28" height="16" rx="8" fill="#F0A029"/><rect x="37" y="65" width="19" height="5" rx="2.5" fill="#FFD77A" stroke="none"/></g>
          <path d="M68 70 q10 -2 14 4 q-8 6 -14 -4z" fill="#E63946"/>
          <path d="M68 70 q-3 -4 -1 -7" fill="none" stroke="#0A8F4E" stroke-width="3" stroke-linecap="round"/>
        </g>
      </g></svg>`,
    attieke: `<svg class="svg-art" viewBox="0 0 100 100" role="img" aria-label="Attiéké">
      <path class="steam" d="M30 34 q-6 -8 0 -16 t0 -14"/><path class="steam" d="M46 30 q-6 -8 0 -16 t0 -14"/><path class="steam" d="M62 34 q-6 -8 0 -16 t0 -14"/>
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
        <ellipse cx="50" cy="72" rx="45" ry="18" fill="#fff"/>
        <path d="M14 70 C16 46 64 40 70 66 C60 76 26 78 14 70z" fill="#F6EECF"/>
        <g fill="#E3D6A6" stroke="none"><circle cx="26" cy="62" r="1.8"/><circle cx="34" cy="56" r="1.8"/><circle cx="42" cy="60" r="1.8"/><circle cx="50" cy="54" r="1.8"/>
          <circle cx="56" cy="62" r="1.8"/><circle cx="31" cy="67" r="1.8"/><circle cx="46" cy="67" r="1.8"/><circle cx="60" cy="68" r="1.8"/><circle cx="38" cy="50" r="1.8"/></g>
        <g class="bob">
          <path d="M54 66 C60 54 82 54 88 64 C82 74 62 76 54 66z" fill="#D9822B"/>
          <path d="M88 64 l9 -8 v18z" fill="#C46F1E"/>
          <path d="M64 60 q4 6 0 12 M72 59 q4 6 0 13" fill="none" stroke-width="2"/>
          <circle cx="60" cy="63" r="1.8" fill="${INK}" stroke="none"/>
        </g>
        <circle cx="22" cy="78" r="7" fill="#E63946"/><path d="M22 73 v10 M17 78 h10" stroke="#FF9AA5" stroke-width="1.6"/>
        <circle cx="38" cy="81" r="6" fill="#fff" stroke="#B25FB0"/><circle cx="38" cy="81" r="3" fill="none" stroke="#B25FB0" stroke-width="2"/>
      </g></svg>`,
    cacao: `<svg class="svg-art" viewBox="0 0 100 100" role="img" aria-label="Cabosse de cacao">
      <g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <g class="bob">
          <path d="M60 14 q8 -8 18 -6 q-2 12 -14 12" fill="#3BAA5C"/>
          <path d="M57 16 q2 -6 6 -8" fill="none" stroke-width="4" stroke="#7B4A22"/>
          <path d="M56 18 C82 22 84 66 56 88 C26 84 22 34 56 18z" fill="#EBA52E"/>
          <path d="M56 18 C66 34 66 70 56 88 M56 18 C46 36 44 70 56 88 M56 18 C74 30 76 70 56 88" fill="none" stroke-width="2.2"/>
          <path d="M44 34 q-4 10 -2 22" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>
        </g>
        <ellipse cx="20" cy="80" rx="8" ry="5.5" fill="#7B3F1D" transform="rotate(-20 20 80)"/>
        <ellipse cx="32" cy="88" rx="8" ry="5.5" fill="#8E4A23" transform="rotate(15 32 88)"/>
      </g></svg>`,
  };

  function render(spec, opts = {}) {
    if (!spec) return '';
    if (spec === 'flag') return Flags.html();
    if (spec.startsWith('emoji:')) return Emoji.html(spec.slice(6), opts);
    const s = svgs[spec];
    if (!s) return '';
    return opts.static ? s.replace('class="svg-art"', 'class="svg-art static"') : s;
  }

  const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${extra}>${d}</svg>`;
  const icons = {
    back: S('<path d="M15 5 8 12l7 7"/>'),
    next: S('<path d="M9 5l7 7-7 7"/>'),
    tHome: S('<path d="M3.5 11 12 4l8.5 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5a1.5 1.5 0 0 1-1.5-1.5z" fill="currentColor" stroke-width="2"/>'),
    tGrid: S('<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.2" fill="currentColor" stroke-width="1.6"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2.2" fill="currentColor" stroke-width="1.6"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2.2" fill="currentColor" stroke-width="1.6"/><rect x="13" y="13" width="7.5" height="7.5" rx="2.2" fill="currentColor" stroke-width="1.6"/>'),
    tMedal: S('<path d="M7.5 2.5h3l1.5 5 1.5-5h3L14 10H10z" fill="currentColor" stroke-width="1.6"/><circle cx="12" cy="15" r="6.2" fill="currentColor" stroke-width="1.6"/>'),
    tUser: S('<circle cx="12" cy="8" r="4.3" fill="currentColor" stroke-width="1.6"/><path d="M3.8 20.5c.8-4.2 4-6.5 8.2-6.5s7.4 2.3 8.2 6.5z" fill="currentColor" stroke-width="1.6"/>'),
    close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
    soundOn: S('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" stroke-width="2"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" stroke-width="2.4"/>'),
    soundOff: S('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" stroke-width="2"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke-width="2.4"/>'),
    sun: S('<circle cx="12" cy="12" r="4.2" fill="currentColor" stroke-width="2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" stroke-width="2.4"/>'),
    moon: S('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" stroke-width="2"/>'),
    lock: S('<rect x="5" y="11" width="14" height="10" rx="3" fill="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke-width="2.6"/>'),
    bolt: '<svg viewBox="0 0 24 24"><path d="M13.5 2 4 13.5h6.5L9 22l10-12.5h-6.5z" fill="currentColor"/></svg>',
    gem: '<svg viewBox="0 0 24 24"><path d="M7 3h10l5 6-10 12L2 9z" fill="#1CD8E8" stroke="#0FA3B1" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 9h20M7 3l5 18M17 3l-5 18M7 3 4.5 9M17 3l2.5 6" fill="none" stroke="#0FA3B1" stroke-width="1" stroke-linejoin="round"/><path d="M8 4.8 6.3 8" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#FFC800" stroke="#E0A800" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="#FFC800" stroke="#E0A800" stroke-width="1.5"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" fill="none" stroke="#E0A800" stroke-width="2"/><path d="M10 14h4v3h-4z" fill="#E0A800"/><rect x="7" y="17" width="10" height="4" rx="1.5" fill="#F77F00"/></svg>',
    medal: '<svg viewBox="0 0 24 24"><path d="M7 2h4l2 6H9zM13 2h4l-2 6h-4z" fill="#1CB0F6"/><circle cx="12" cy="15" r="6.5" fill="#FFC800" stroke="#E0A800" stroke-width="1.5"/><path d="M12 11.5l1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#fff"/></svg>',
  };

  const STAR_PATH = 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z';
  function stars(n) {
    let s = '<div class="stars">';
    for (let i = 0; i < 3; i++) s += `<svg viewBox="0 0 24 24" class="${i < n ? '' : 'off'}"><path d="${STAR_PATH}" fill="#FFC800" stroke="${i < n ? '#E0A800' : 'none'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
    return s + '</div>';
  }

  const HEART = 'M16 28C6 20.5 2.5 15.5 2.5 10.5A7 7 0 0 1 16 7.2A7 7 0 0 1 29.5 10.5C29.5 15.5 26 20.5 16 28Z';
  function heartSvg() {
    return `<svg viewBox="0 0 32 30"><g class="full"><path class="hb" d="${HEART}"/>
      <path class="hs" d="M29.5 10.5C29.5 15.5 26 20.5 16 28C22 21.5 25.5 16 26.2 10.2A6.5 6.5 0 0 0 22.5 4.1A7 7 0 0 1 29.5 10.5Z"/>
      <ellipse class="hl" cx="8.6" cy="10" rx="3.2" ry="2" transform="rotate(-35 8.6 10)"/>
      <g clip-path="url(#heartClip)"><polygon class="sweep" points="-4,0 4,0 -2,30 -10,30"/></g></g>
      <g class="empty"><path d="${HEART}"/></g></svg>`;
  }
  const heart = (i) => `<div class="heart" style="--i:${i}">${heartSvg()}</div>`;
  function breakHeart(el) {
    ['l', 'r'].forEach((side) => {
      const h = document.createElement('div');
      h.className = 'half ' + side;
      h.innerHTML = heartSvg();
      el.appendChild(h);
      setTimeout(() => h.remove(), 850);
    });
  }

  const shield = (fill) => `<svg viewBox="0 0 46 50"><path d="M23 2 L42 8.5 V25 C42 37 33.5 44.5 23 48 C12.5 44.5 4 37 4 25 V8.5 Z" style="fill:${fill}"/>
    <path d="M23 6.5 L38 11.5 V25 C38 34.5 31.5 40.5 23 43.5 Z" fill="rgba(255,255,255,.18)"/></svg>`;

  const chest = `<svg viewBox="0 0 140 120" aria-hidden="true">
    <ellipse cx="70" cy="112" rx="50" ry="6" fill="rgba(0,0,0,.15)"/>
    <g class="lid"><path d="M18 52Q18 18 70 18T122 52Z" fill="#FFC800" stroke="#D99A00" stroke-width="4" stroke-linejoin="round"/>
      <path d="M34 50 Q36 30 52 25" fill="none" stroke="#FFE680" stroke-width="5" stroke-linecap="round"/>
      <rect x="60" y="28" width="20" height="24" rx="5" fill="#F77F00"/></g>
    <rect x="18" y="52" width="104" height="56" rx="10" fill="#F77F00" stroke="#C46200" stroke-width="4"/>
    <rect x="20" y="54" width="100" height="10" fill="#FFC800"/>
    <rect x="34" y="64" width="11" height="42" fill="#00A86B"/><rect x="95" y="64" width="11" height="42" fill="#00A86B"/>
    <rect x="58" y="58" width="24" height="26" rx="7" fill="#FFF3C4" stroke="#D99A00" stroke-width="3"/>
    <circle cx="70" cy="68" r="3.5" fill="#8A5A00"/><rect x="68.5" y="69" width="3" height="8" rx="1.5" fill="#8A5A00"/>
  </svg>`;

  return { render, icons, stars, heart, breakHeart, shield, chest };
})();
