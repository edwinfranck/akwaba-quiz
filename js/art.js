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
      // data-static="0.08" fige sur une image choisie : certaines animations sortent du cadre
      if (isStatic) { const at = +el.dataset.static || 0.3;
        anim.addEventListener('DOMLoaded', () => anim.goToAndStop(Math.floor(anim.totalFrames * at), true)); }
      if (io) io.observe(el); else if (!isStatic) anim.play();
    }).catch(() => {
      if (!el.isConnected || el._anim) return;
      el.style.cssText += ';display:grid;place-items:center;line-height:1;font-size:' + Math.max(18, el.clientHeight * 0.8) + 'px';
      el.textContent = glyph(code);
    });
  }

  return {
    html: (code, opts = {}) => `<div class="lot${opts.cls ? ' ' + opts.cls : ''}" data-emoji="${code}"${opts.static ? ' data-static="' + (typeof opts.static === 'number' ? opts.static : '') + '"' : ''}></div>`,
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
    // Éléphant : dessin officiel Noto Emoji de Google (même famille que les émojis animés de l'app),
    // repris tel quel plutôt que redessiné à la main. Il respire doucement, cf. .svg-art.elephant en CSS.
    elephant: `<svg class="svg-art elephant" viewBox="0 0 128 128" role="img" aria-label="Éléphant"><path style="fill:#878787;" d="M38.09,74.55c0.14,1.27-0.99,7.6-1.55,9.71c-0.56,2.11-1.41,6.48-0.56,8.02 c0.84,1.55,6.9,7.67,9.15,9.78c2.25,2.11,7.88,6.41,10.14,6.69c2.25,0.28,6.05-5.21,5.49-8.31c-0.56-3.1-6.34-9.85-6.34-9.85 l2.82-5.07l9.71,0.99c0,0-0.28,8.73-0.28,12.53s-1.86,10.8,0.28,12.25c2.39,1.62,9.71,1.2,11.4-0.63c1.69-1.83,0.14-8.94,1.13-12.46 c0.99-3.52,3.66-9.71,3.66-9.71l8.02-36.74l-4.5-13.94c0,0-0.14-1.83-0.42-3.38c-0.28-1.55-2.39-5.21-2.82-6.05 s-34.21-5.35-34.21-5.35l-11.97-2.25l-0.05-3.94l-19.52,2.25l-6.85,11.54L8.2,51.75c0,0-2.72,7.6-2.06,9.29s2.63,6.29,5.54,7.23 c2.91,0.94,8.82,2.06,8.82,2.06l6.85,3.66c0,0,4.21-2.07,7.13-1.5C38.32,73.24,38.09,74.55,38.09,74.55z"/> <path style="fill:#BEBEBE;" d="M16.74,10.64c-2.96,0.84-8.92,7.13-9.85,11.17S8.25,34.6,7.84,37.24 c-0.52,3.33-2.46,11.78-2.64,16.38s3.47,7.88,3.47,7.88l3.61-0.75c0,0-0.56-15.81,0.09-18.07c0.66-2.25,2.21-3.52,2.21-3.52 s-0.7-8.07,2.67-12.58s8.92-7.18,12.67-7.56c3.75-0.38,7.27,0.47,7.27,0.47s0.8-6.15-2.91-8.59C30.07,8.14,18.85,10.04,16.74,10.64z "/> <path style="fill:#BEBEBE;" d="M54.56,65.35c0,0,2.53,3.47,6.19,3.19c3.66-0.28,8.82-4.04,11.45-6.38s9.29-8.73,11.07-11.36 c1.78-2.63,2.82-5.09,3.19-8.07c0.4-3.17,0.19-4.93,0.19-4.93s3.52,0.92,7.04,4.5c2.61,2.66,5.54,5.61,7.32,13.3 s2.25,12.08,2.63,12.83c0.38,0.75,2.23,3.07,3.5,4.48c1.7,1.88,3.38,2.82,3.82,2.75c1.22-0.28,2.58-0.28,4.34,0.14 c1.76,0.42,4.13,3.04,5.42,4.43c1.69,1.83,3.45,3.24,3.45,3.59c0,0.72-5.41,1.21-10.77-0.84c-3.31-1.27-4.65-4.58-4.65-4.58 s-2.75-1.9-4.43-3.38c-0.9-0.79-2.25-2.11-2.25-2.11s-0.67,2.83-1.41,5.28c-0.84,2.82-1.69,6.19-1.41,9.64s1.83,7.6,3.38,10.84 s3.1,7.39,1.27,10.35c-1.83,2.96-8.09,7.75-11.4,5.35c-2.04-1.48-3.31-7.18-4.08-10.35c-0.77-3.17-3.52-9.92-3.87-10.7 c-0.35-0.77-2.25-3.59-2.25-3.59s-5.77,0.35-11.47,0.28s-9.01-0.63-9.01-0.63s-4.29,7.95-5.91,12.53c-1.62,4.58-2.67,11.4-3.73,13.3 c-1.06,1.9-2.89,5.19-9.85,4.5c-5.7-0.56-6.9-4.15-6.9-4.15s-0.77-3.52,1.34-10.28s4.58-13.37,6.19-18.65 c0.56-1.84,1.2-4.93,1.2-4.93s-4.08-4.58-4.43-5.07c-0.35-0.49-1.62-1.69-1.62-1.69l-0.18-0.99c0,0,3.58,0.17,7.78-1.13 C52.1,70.89,54.56,65.35,54.56,65.35z"/> <path style="fill:#BEBEBE;" d="M47.8,20.02c0,0,3.38-6.01,6.29-6.38s12.37-1.4,17.27,0.38c2.46,0.89,8.47,6.87,10.3,9.92 c1.77,2.95,4.06,6.87,3.4,11.85C84.41,40.76,83,40.76,83,41.98c0,1.22,0.47,4.13-1.41,6.29c-1.88,2.16-3.94,0.19-5.16,1.69 S75.58,55.22,73.9,57c-1.69,1.78-5.26,1.6-6.66,2.72c-1.41,1.13-1.78,4.97-5.35,5.73c-3.57,0.75-4.97-2.82-6.01-9.29 c-1.03-6.48-1.55-17.12-3.19-17.08c-1.68,0.04-1.07,3.25-0.87,7.57c0.21,4.55,1.81,14.02-1.29,18.06s-6.38,5.73-9.76,5.91 c-3.38,0.19-6.59-2.18-8.09-1.9c-1.5,0.28-0.63,2.1-2.98,4.25c-2.44,2.23-4.32,4.41-5.07,6.29c-0.75,1.88-2.82,5.73-2.72,9.76 s1.36,5.7,2.96,5.33c1.6-0.38,0.67-4.79,2.11-5.7c1.34-0.84,4.97,1.13,4.88,6.57c-0.09,5.44-5.37,10.04-12.62,7.65 c-7.67-2.53-8.66-13.87-6.97-19.78s2.44-10.65,2.53-13.94c0.09-3.28-1.34-5.19-1.06-7.53c0.28-2.35,0-2.91,0.09-7.13 c0.09-4.22-0.38-10.23,0.47-11.73c0.84-1.5,2.25-3.1,2.25-3.1s-0.91-6.69,1.03-10.32c3-5.63,8.82-8.35,15.49-9.01 C39.73,19.65,47.8,20.02,47.8,20.02z"/> <ellipse style="fill:#010101;" cx="40.38" cy="50.16" rx="3.34" ry="3.41"/> <path style="fill:#FAE9AE;" d="M34.38,66.72c0.42-1.92,3.04-4.65,5.02-3.99c1.27,0.42,2.11,3.47,1.69,5.44s-2.21,3.43-4.6,2.67 C34.1,70.09,34.12,67.93,34.38,66.72z"/> <path style="fill:#FAE9AE;" d="M3.79,56.58c-0.77,1.71,1.55,4.08,3.1,5.35c1.55,1.27,4.93,3.66,5.91,4.22s1.97,0.8,1.97,0.8 s-0.89-3.47-0.89-4.5c0-1.03,0.05-3.14,0.05-3.14s-2.96-1.6-4.65-2.16C7.59,56.58,4.44,55.12,3.79,56.58z"/></svg>`,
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
    globe: S('<circle cx="12" cy="12" r="9" stroke-width="2"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6" stroke-width="1.8"/><path d="M12 3a15 15 0 0 1 0 18A15 15 0 0 1 12 3z" stroke-width="1.8"/>'),
    trash: S('<path d="M4.5 6.5h15M9.5 6.5V4.8a1.3 1.3 0 0 1 1.3-1.3h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7" stroke-width="2"/><path d="M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13" stroke-width="2"/>'),
    bell: S('<path d="M12 3a6 6 0 0 0-6 6c0 3.2-.7 5-1.5 6.1A1 1 0 0 0 5.3 17h13.4a1 1 0 0 0 .8-1.6C18.7 14 18 12.2 18 9a6 6 0 0 0-6-6z" fill="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9.6 20a2.6 2.6 0 0 0 4.8 0" stroke-width="2.6"/>'),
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

  /* Badge pas encore gagné : un médaillon neutre. Surtout pas la silhouette du vrai dessin,
     qui laissait reconnaître l'éléphant, le trophée ou la couronne au premier coup d'œil.
     La couleur vient de la rareté (currentColor), c'est le seul indice donné. */
  const mystery = `<svg class="svg-art myst" viewBox="0 0 64 64" role="img" aria-label="Badge encore inconnu">
    <circle cx="32" cy="32" r="25" fill="currentColor" opacity=".14"/>
    <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" stroke-width="3"
      stroke-linecap="round" stroke-dasharray="4 7" opacity=".6"/>
    <text x="32" y="45" text-anchor="middle" font-size="34" fill="currentColor" opacity=".8"
      style="font-family:'Lilita One','Nunito',sans-serif;font-weight:400">?</text>
  </svg>`;

  return { render, icons, stars, heart, breakHeart, shield, chest, mystery };
})();
