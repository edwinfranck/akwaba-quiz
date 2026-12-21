/* AKWABA QUIZ : la flamme de série, en liquide.
   Une flamme SVG passée dans un filtre « goo » (flou + seuil d'opacité) : ses formes fusionnent comme un liquide.
   Au repos, des gouttes montent dans la flamme et se détachent de la pointe.
   Quand elle se rallume, des formes liquides roses et orange éclatent puis se recollent pour former la flamme
   (une transformation, pas un effet posé à côté). Tout bouge sur des ressorts.
   Flame.create(slot, { h }) : h = hauteur de la flamme en pixels ; le SVG est centré sur le slot. */
const Flame = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;
  class Spring {
    constructor(x, k = 170, d = 14) { this.x = this.t = x; this.v = 0; this.k = k; this.d = d; }
    set(x) { this.x = this.t = x; this.v = 0; return this; }
    to(t, k, d) { this.t = t; if (k) this.k = k; if (d) this.d = d; return this; }
    step(dt) { const a = -this.k * (this.x - this.t) - this.d * this.v; this.v += a * dt; this.x += this.v * dt; }
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const f1 = (n) => n.toFixed(1);

  // contour de flamme (base en 0,0, pointe en haut) : base ronde, pointe qui se balance
  function flamePath(w, h, sway, lean) {
    const x = 0, y = 0, tx = sway * w, ty = -h;
    return `M${x},${y}` +
      `C${f1(-w * 0.62)},${y} ${f1(-w * 0.74)},${f1(-h * 0.42)} ${f1(-w * 0.44 + lean * w * 0.1)},${f1(-h * 0.66)}` +
      `C${f1(-w * 0.24 + lean * w * 0.2)},${f1(-h * 0.86)} ${f1(tx - w * 0.1)},${f1(ty + h * 0.08)} ${f1(tx)},${f1(ty)}` +
      `C${f1(tx + w * 0.08)},${f1(ty + h * 0.18)} ${f1(w * 0.44 + lean * w * 0.15)},${f1(-h * 0.62)} ${f1(w * 0.5)},${f1(-h * 0.4)}` +
      `C${f1(w * 0.58)},${f1(-h * 0.16)} ${f1(w * 0.4)},${y} ${x},${y}Z`;
  }

  const live = new Set();
  let looping = false, last = 0;
  function frame(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
    for (const f of live) {
      if (!f.svg.isConnected) { live.delete(f); continue; }
      f.update(dt); f.render();
    }
    if (live.size) requestAnimationFrame(frame); else looping = false;
  }
  function kick(f) { live.add(f); if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(frame); } }

  // unités : la flamme fait 70 de haut, le SVG 120 × 130 (de la place pour les éclaboussures)
  const FH = 70, FW = 44;

  class F {
    constructor(slot, { h = 30, lit = false } = {}) {
      const id = 'fl' + ++uid;
      this.h = h;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '-60 -100 120 130');
      svg.setAttribute('class', 'flame-svg');
      svg.style.width = (h * 120) / FH + 'px';
      svg.style.height = (h * 130) / FH + 'px';
      svg.innerHTML = `
        <defs>
          <filter id="${id}g" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.6" result="b"/>
            <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11"/>
          </filter>
          <linearGradient id="${id}o" gradientUnits="userSpaceOnUse" x1="0" y1="-80" x2="0" y2="4">
            <stop offset="0" stop-color="#FFC233"/><stop offset=".45" stop-color="#FF8A00"/><stop offset="1" stop-color="#FF3D2E"/>
          </linearGradient>
          <linearGradient id="${id}i" gradientUnits="userSpaceOnUse" x1="0" y1="-46" x2="0" y2="0">
            <stop offset="0" stop-color="#FFF7CC"/><stop offset="1" stop-color="#FFC800"/>
          </linearGradient>
          <radialGradient id="${id}h"><stop offset="0" stop-color="#FF8A1E" stop-opacity=".55"/><stop offset="1" stop-color="#FF8A1E" stop-opacity="0"/></radialGradient>
        </defs>
        <ellipse class="halo" cx="0" cy="-30" rx="50" ry="56" fill="url(#${id}h)"/>
        <g class="pink" filter="url(#${id}g)" fill="#FF4B91"></g>
        <g class="outer" filter="url(#${id}g)" fill="url(#${id}o)"><path/></g>
        <g class="inner" filter="url(#${id}g)" fill="url(#${id}i)"><path/></g>
        <g class="dots"></g>`;
      slot.appendChild(svg);
      this.svg = svg;
      this.halo = svg.querySelector('.halo');
      this.gPink = svg.querySelector('.pink');
      this.gOuter = svg.querySelector('.outer');
      this.gInner = svg.querySelector('.inner');
      this.gDots = svg.querySelector('.dots');
      this.pOuter = this.gOuter.querySelector('path');
      this.pInner = this.gInner.querySelector('path');

      this.sx = new Spring(1, 200, 13); this.sy = new Spring(1, 200, 13); this.size = new Spring(1, 120, 12);
      this.lit = lit ? 1 : 0; this.ramp = null; this.energy = this.energyT = lit ? 0.7 : 0.2; this.glow = 0;
      this.time = Math.random() * 10; this.t = 0; this.ev = [];
      this.splash = [];      // éclaboussures liquides de l'allumage
      this.dots = [];        // étincelles et fumée (hors filtre)
      // gouttes qui montent en permanence dans la flamme
      this.drops = [
        ...[0, 0.33, 0.66].map((ph) => ({ g: 'outer', ph, el: this.mk(this.gOuter) })),
        ...[0.15, 0.65].map((ph) => ({ g: 'inner', ph, el: this.mk(this.gInner) })),
      ];
      this.render(); kick(this);
    }
    mk(g) { const c = document.createElementNS(NS, 'circle'); g.appendChild(c); return c; }
    get isLit() { return this.lit > 0.5; }
    at(delay, fn) { this.ev.push([this.t + delay, fn]); }
    level(n) {
      const m = Math.min(n, 10);
      this.size.to(1 + m * 0.03);
      this.energyT = n > 0 ? 0.75 + m * 0.05 : 0.2;
      kick(this);
    }
    // le rallumage : élan, éclaboussures liquides roses et orange qui se recollent en flamme
    kindle() {
      if (reduce) { this.lit = 1; kick(this); return; }
      this.ev = [];
      this.sx.to(1.3, 320, 22); this.sy.to(0.5, 320, 22);
      this.at(0.14, () => {
        this.lit = 1; this.ramp = null; this.glow = 1.2;
        this.sx.set(0.05); this.sy.set(0.05);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, v = 150 + Math.random() * 90;
          const pink = i % 2 === 0;
          this.splash.push({ el: this.mk(pink ? this.gPink : this.gOuter), x: 0, y: -24, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.85 - 40, r: 6 + Math.random() * 5, age: 0, pink });
        }
        this.spark(10, 1);
      });
      // la flamme jaillit du liquide qui revient, avec un rebond
      this.at(0.42, () => { this.sx.to(1, 190, 9); this.sy.to(1, 150, 7); });
      kick(this);
    }
    bump() {
      if (!this.isLit) { this.kindle(); return; }
      this.sy.v += 5; this.sx.v -= 2; this.glow = Math.max(this.glow, 0.7);
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, v = 90 + Math.random() * 60;
        this.splash.push({ el: this.mk(i % 2 ? this.gPink : this.gOuter), x: 0, y: -50, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 3, age: 0.25, pink: i % 2 });
      }
      this.spark(6, 0.7);
      kick(this);
    }
    douse() {
      this.ev = [];
      if (!this.isLit) return;
      this.ramp = [this.t, 0.35, this.lit, 0];
      this.sy.v -= 5; this.energyT = 0.2;
      for (let i = 0; i < 6; i++) this.dots.push({ smoke: 1, x: (Math.random() - 0.5) * 16, y: -50, vx: (Math.random() - 0.5) * 18, vy: -40 - Math.random() * 25, r: 4 + Math.random() * 3, life: 1, dur: 0.9 + Math.random() * 0.3 });
      kick(this);
    }
    spark(n, force) {
      const cols = ['#FFC800', '#FF9600', '#FF4B91', '#FFE27A'];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = (120 + Math.random() * 160) * force;
        this.dots.push({ x: 0, y: -30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, r: 1.6 + Math.random() * 1.8, life: 1, dur: 0.5 + Math.random() * 0.4, color: cols[i % 4] });
      }
    }
    update(dt) {
      this.time += dt; this.t += dt;
      for (const e of this.ev) if (!e.done && this.t >= e[0]) { e.done = true; e[1](); }
      this.ev = this.ev.filter((e) => !e.done);
      if (this.ramp) { const [t0, d, a, b] = this.ramp, u = clamp((this.t - t0) / d, 0, 1); this.lit = lerp(a, b, u); if (u >= 1) this.ramp = null; }
      this.sx.step(dt); this.sy.step(dt); this.size.step(dt);
      this.energy = lerp(this.energy, this.energyT, 1 - Math.pow(0.05, dt));
      this.glow = Math.max(0, this.glow - dt * 1.2);
      // éclaboussures : partent, freinent, puis sont rappelées vers le cœur de la flamme et s'y fondent
      for (const s of this.splash) {
        s.age += dt;
        const pull = s.age > 0.22 ? 70 : 0;
        s.vx += (-s.x * pull - s.vx * (s.age > 0.22 ? 9 : 4)) * dt;
        s.vy += ((-30 - s.y) * pull - s.vy * (s.age > 0.22 ? 9 : 4)) * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.k = s.age < 0.5 ? 1 : clamp(1 - (s.age - 0.5) / 0.45, 0, 1);
      }
      this.splash = this.splash.filter((s) => { if (s.k <= 0) { s.el.remove(); return false; } return true; });
      for (const p of this.dots) {
        p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.4, dt);
        if (p.smoke) p.r += 9 * dt;
        p.life -= dt / p.dur;
      }
      this.dots = this.dots.filter((p) => p.life > 0);
    }
    render() {
      const L = this.lit, e = this.energy, t = this.time;
      const s = this.size.x, sx = this.sx.x * s, sy = this.sy.x * s;
      const sway = (0.15 * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 4.3 + 1)) * e;
      const breath = 1 + 0.05 * Math.sin(t * 3.2) * e, lean = Math.sin(t * 1.5) * e;
      const H = FH * sy * breath, W = FW * sx * (2 - breath);
      this.pOuter.setAttribute('d', H > 1 ? flamePath(W, H, sway, lean) : '');
      const sway2 = (0.2 * Math.sin(t * 2.7 + 0.8) + 0.05 * Math.sin(t * 5.1)) * e;
      this.pInner.setAttribute('d', H > 1 ? flamePath(W * 0.52, H * 0.55, sway2, -lean * 0.5) : '');
      this.pInner.setAttribute('transform', `translate(0,${f1(-H * 0.03)})`);
      // gouttes qui montent dans la flamme, rétrécissent et se détachent à la pointe
      const speed = 0.35 + e * 0.55;
      for (const d of this.drops) {
        const u = (t * speed + d.ph) % 1, outer = d.g === 'outer';
        const hh = outer ? H : H * 0.55, ww = outer ? W : W * 0.52;
        const y = -hh * (0.25 + u * 0.95) - (outer ? 0 : H * 0.03);
        const x = (outer ? sway : sway2) * ww * u * u + Math.sin(t * 3 + d.ph * 9) * ww * 0.06;
        const r = Math.max(0, (outer ? 11 : 7) * (1 - u) * sx * (0.6 + e * 0.5));
        d.el.setAttribute('cx', f1(x)); d.el.setAttribute('cy', f1(y)); d.el.setAttribute('r', f1(H > 4 ? r : 0));
      }
      for (const sp of this.splash) {
        sp.el.setAttribute('cx', f1(sp.x)); sp.el.setAttribute('cy', f1(sp.y)); sp.el.setAttribute('r', f1(sp.r * sp.k));
      }
      // éteinte = grise ; allumée = couleurs vives + halo
      const gray = 1 - L;
      this.svg.style.filter = gray > 0.01 ? `grayscale(${gray.toFixed(2)}) brightness(${(1 + gray * 0.25).toFixed(2)})` : '';
      this.svg.style.opacity = (0.55 + 0.45 * L).toFixed(2);
      this.halo.setAttribute('opacity', (L * (0.45 + 0.25 * e + this.glow * 0.6)).toFixed(2));
      this.halo.setAttribute('transform', `scale(${(0.85 + 0.15 * s + this.glow * 0.25).toFixed(2)})`);
      // étincelles et fumée
      let html = '';
      for (const p of this.dots) {
        const a = clamp(p.life * 1.6, 0, 1);
        html += p.smoke
          ? `<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="${f1(p.r)}" fill="#A0A0A6" opacity="${(a * 0.4).toFixed(2)}"/>`
          : `<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="${f1(p.r * (0.4 + 0.6 * a))}" fill="${p.color}" opacity="${a.toFixed(2)}"/>`;
      }
      this.gDots.innerHTML = html;
    }
  }
  return { create: (slot, o) => new F(slot, o) };
})();
