/* Effets : confettis et gemmes (canvas), étincelles, reflet, XP qui vole, pastille combo, bandeau,
   éclair (repris du kit d'effets), flash, comète, secousse, compteur, vibration. */

const Fx = (() => {
  const COLORS = ['#F77F00', '#FFFDF8', '#00A86B', '#FFC800', '#1CB0F6', '#FF4B91'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv, g, parts = [], raf = 0, dpr = 1, last = 0;

  function ensure() {
    if (cv) return;
    cv = document.createElement('canvas'); cv.id = 'fx';
    document.body.appendChild(cv); g = cv.getContext('2d');
    const rs = () => { dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    rs(); addEventListener('resize', rs);
  }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  function burst(x, y, { n = 40, colors = COLORS, speed = 520, spread = Math.PI * 0.9, dir = -Math.PI / 2, grav = 1100, size = 9, kind = 'confetti' } = {}) {
    if (reduce) return;
    ensure();
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread, v = speed * (0.45 + Math.random() * 0.75);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        s: size * (0.6 + Math.random() * 0.6), c: colors[i % colors.length], life: 0, max: 1.2 + Math.random() * 0.9, g: grav, kind });
    }
    start();
  }
  function rain(n = 120) {
    if (reduce) return;
    ensure();
    for (let i = 0; i < n; i++) {
      parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 160,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 8, s: 8 + Math.random() * 5, c: COLORS[i % COLORS.length], life: 0, max: 3.4, g: 120, kind: 'confetti' });
    }
    start();
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt;
      if (p.life > p.max || p.y > innerHeight + 40) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 1 - 1.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save(); g.globalAlpha = Math.min(1, (p.max - p.life) * 2.2); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      if (p.kind === 'gem') {
        g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.8, 0); g.lineTo(0, p.s); g.lineTo(-p.s * 0.8, 0); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.35, -p.s * 0.1); g.lineTo(-p.s * 0.2, 0); g.closePath(); g.fill();
      } else if (p.kind === 'star') {
        g.beginPath();
        for (let k = 0; k < 10; k++) { const rr = k % 2 ? p.s * 0.45 : p.s, a = (k * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fill();
      } else if (p.kind === 'sq') {
        g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
      } else {
        const sx = Math.abs(Math.cos(p.r * 1.7)) + 0.15;
        g.beginPath(); g.ellipse(0, 0, p.s * 0.6 * sx, p.s * 0.32, 0, 0, 7); g.fill();
      }
      g.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) g.clearRect(0, 0, innerWidth, innerHeight);
  }

  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

  function sparkles(el, { n = 8, colors = ['#FFC800', '#FFFFFF', '#F77F00'] } = {}) {
    if (reduce) return;
    const { r } = center(el);
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'); s.className = 'spk';
      const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height;
      const a = Math.random() * Math.PI * 2, d = 16 + Math.random() * 34;
      s.style.cssText = `left:${x}px;top:${y}px;--s:${9 + Math.random() * 12}px;--sc:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;animation-delay:${Math.random() * 0.15}s`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 900);
    }
  }
  function shine(el) { el.classList.add('shine'); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }

  // "+12" part du bouton et file vers le compteur d'XP en arc
  function flyTo(text, fromEl, toEl, done) {
    const a = center(fromEl), b = center(toEl);
    const d = document.createElement('div'); d.className = 'xp-fly'; d.textContent = text;
    document.body.appendChild(d);
    const w = d.offsetWidth, h = d.offsetHeight;
    const sx = a.x - w / 2, sy = a.r.top - h / 2, ex = b.x - w / 2, ey = b.y - h / 2;
    const mx = (sx + ex) / 2 + 30, my = Math.min(sy, ey) - 70;
    const anim = d.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${sx}px,${sy - 18}px) scale(1.2)`, opacity: 1, offset: 0.22 },
      { transform: `translate(${mx}px,${my}px) scale(1)`, offset: 0.6 },
      { transform: `translate(${ex}px,${ey}px) scale(.5)`, opacity: 0.9 },
    ], { duration: reduce ? 1 : 850, easing: 'cubic-bezier(.4,0,.6,1)' });
    anim.onfinish = () => { d.remove(); if (done) done(); };
  }

  function comboPop(text, el) {
    const c = center(el);
    const d = document.createElement('div'); d.className = 'combo-pop'; d.textContent = text;
    d.style.left = c.x + 'px'; d.style.top = c.y + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 1300);
  }

  function banner({ title, sub, color, emoji }) {
    const d = document.createElement('div'); d.className = 'banner'; d.style.setProperty('--bc', color);
    d.innerHTML = `${emoji ? Emoji.html(emoji) : ''}<strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}`;
    document.body.appendChild(d); Emoji.scan(d);
    setTimeout(() => { Emoji.cleanup(d); d.remove(); }, 2000);
  }

  function flash(cls = 'flash', ms = 400) {
    const d = document.createElement('div'); d.className = cls; document.body.appendChild(d); setTimeout(() => d.remove(), ms);
  }
  function comet() { const d = document.createElement('div'); d.className = 'comet'; document.body.appendChild(d); setTimeout(() => d.remove(), 900); }

  // secousse : décalage aléatoire qui s'amortit, image par image
  function shake(el, power = 9, dur = 0.45) {
    if (reduce || !el) return;
    const t0 = performance.now();
    const step = (now) => {
      const k = (now - t0) / 1000 / dur;
      if (k >= 1 || !el.isConnected) { el.style.translate = ''; return; }
      const p = power * (1 - k);
      el.style.translate = `${((Math.random() - 0.5) * 2 * p).toFixed(1)}px ${((Math.random() - 0.5) * 2 * p).toFixed(1)}px`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // éclair : se trace en 0,1 s, clignote, puis se retire ; ses sommets « bouillonnent » 24 fois par seconde
  function bolt(targetEl, { onHit } = {}) {
    if (reduce) { if (onHit) onHit(); return; }
    const c = document.createElement('canvas'); c.id = 'bolt'; document.body.appendChild(c);
    const d = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * d; c.height = innerHeight * d;
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    const tg = center(targetEl), topX = Math.min(innerWidth - 30, Math.max(30, tg.x + 60)), bottom = tg.y;
    const shape = [[0, 0], [-0.22, 0.28], [0.12, 0.33], [-0.3, 0.62], [0.02, 0.68], [-0.06, 1]];
    let jit = shape.map(() => [0, 0]), jt = 0, hit = false;
    const t0 = performance.now();
    const pts = () => shape.map((p, i) => [topX + p[0] * 160 * (1 - p[1] * 0.6) + (tg.x - topX) * p[1] + jit[i][0], p[1] * bottom + jit[i][1]]);
    const frame = (now) => {
      const t = (now - t0) / 1000;
      if (t > 0.9) { c.remove(); return; }
      jt -= 1 / 60; if (jt <= 0) { jt = 1 / 24; jit = shape.map(() => [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6]); }
      const P = pts(), head = Math.min(1, t / 0.1), tail = t > 0.66 ? Math.min(1, (t - 0.66) / 0.16) : 0;
      const alpha = t < 0.12 ? 1 : t < 0.2 ? 0.3 : t < 0.32 ? 1 : t < 0.4 ? 0.55 : 1;
      if (!hit && head >= 1) { hit = true; if (onHit) onHit(); }
      // découpe du tracé entre la queue et la tête
      const seg = []; let tot = 0;
      for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(l); tot += l; }
      const at = (dd) => { let acc = 0; for (let i = 0; i < seg.length; i++) { if (acc + seg[i] >= dd) { const k = (dd - acc) / seg[i]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k, i]; } acc += seg[i]; } return [...P[P.length - 1], seg.length - 1]; };
      const a0 = at(tail * tot), a1 = at(head * tot), poly = [[a0[0], a0[1]]];
      for (let i = a0[2] + 1; i <= a1[2]; i++) poly.push(P[i]);
      poly.push([a1[0], a1[1]]);
      x.clearRect(0, 0, innerWidth, innerHeight);
      const stroke = (col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); poly.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); };
      x.lineJoin = 'miter'; x.lineCap = 'round';
      const th = 1 + 0.12 * Math.sin(now / 16);
      x.globalAlpha = alpha;
      stroke('rgba(255,200,0,.22)', 34 * th); stroke('rgba(255,200,0,.4)', 18 * th);
      stroke('#FFC800', 10 * th); stroke('#FFFBE0', 3.5);
      x.globalAlpha = 1;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function countUp(el, to, { from = 0, dur = 900, fmt = (n) => n, every = 0, onTick, onDone } = {}) {
    const t0 = performance.now();
    let lastT = from;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = Math.round(from + (to - from) * e);
      el.textContent = fmt(v);
      if (every && onTick && Math.abs(v - lastT) >= every) { lastT = v; onTick(v); }
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
      else if (onDone) onDone();
    };
    requestAnimationFrame(step);
  }

  // texte qui jaillit à l'endroit de l'action, gonfle puis s'envole en s'effaçant
  function floatText(x, y, text, { color = '#FFC800', size = 30 } = {}) {
    const d = document.createElement('div'); d.className = 'float-pts'; d.textContent = text;
    d.style.color = color; d.style.fontSize = size + 'px';
    document.body.appendChild(d);
    const w = d.offsetWidth, h = d.offsetHeight, sx = x - w / 2, sy = y - h / 2;
    const a = d.animate([
      { transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 0 },
      { transform: `translate(${sx}px,${sy - 14}px) scale(1.35)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${sx}px,${sy - 26}px) scale(1)`, opacity: 1, offset: 0.38 },
      { transform: `translate(${sx}px,${sy - 90}px) scale(.9)`, opacity: 0 },
    ], { duration: reduce ? 1 : 1100, easing: 'cubic-bezier(.2,.7,.3,1)' });
    a.onfinish = () => d.remove();
  }

  // bannière « succès débloqué » qui glisse du haut, badge qui tourne, reflet
  let achQ = Promise.resolve();
  function achieve({ art, label = 'Succès débloqué', title, color = '#FFC800' }) {
    achQ = achQ.then(() => new Promise((done) => {
      const d = document.createElement('div'); d.className = 'achv'; d.style.setProperty('--ac', color);
      d.innerHTML = `<span class="ac-badge"><span class="ac-spin">${art}</span></span><span class="ac-txt"><small>${label}</small><b>${title}</b></span>`;
      document.body.appendChild(d); Emoji.scan(d);
      requestAnimationFrame(() => d.classList.add('in'));
      setTimeout(() => shine(d), 650);
      setTimeout(() => d.classList.add('out'), 2300);
      setTimeout(() => { Emoji.cleanup(d); d.remove(); done(); }, 2700);
    }));
  }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* pas de vibreur */ } }

  return { floatText, achieve, burst, rain, center, sparkles, shine, flyTo, comboPop, banner, flash, comet, shake, bolt, countUp, buzz };
})();
