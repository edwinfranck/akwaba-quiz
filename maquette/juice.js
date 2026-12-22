/* ============================================================
   JUICE — la couche d'effets partagée par tous les jeux du hub.
   Adaptée de la « Bibliothèque d'animations » (GSAP 3.13).

   Principe : aucun jeu ne réécrit un effet. Il demande.
     J.pop(el)              une apparition qui a du ressort
     J.hop(el, x, y)        un déplacement qui pèse (écrase / étire)
     J.shake(el, force)     une secousse de caméra
     J.hit(cible)           le trio impact : gel, flash, recul
     J.coins(hôte, de, vers) des pièces qui filent vers le compteur
     J.count(el, a, b)      un chiffre qui monte
     J.drag(el, {cases})    le glisser-déposer aimanté
     J.tilt(carte)          la carte qui penche vers le doigt
     J.flip(el, parent)     l'élément partagé d'un écran à l'autre

   Tout est coupé net si l'utilisateur a demandé moins d'animations.
   ============================================================ */

window.J = (() => {
  const g = window.gsap;
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (g) {
    const names = ['Draggable', 'InertiaPlugin', 'Flip', 'MotionPathPlugin', 'Physics2DPlugin',
      'CustomEase', 'CustomWiggle', 'CustomBounce', 'DrawSVGPlugin'];
    g.registerPlugin(...names.map((n) => window[n]).filter(Boolean));
    if (window.CustomWiggle) {
      CustomWiggle.create('tremble', { wiggles: 12, type: 'easeOut' });
      CustomWiggle.create('wobble', { wiggles: 5, type: 'uniform' });
      CustomWiggle.create('shiver', { wiggles: 7, type: 'easeOut' });
    }
    if (window.CustomBounce) CustomBounce.create('drop', { strength: 0.55, squash: 2.4, squashID: 'drop-squash' });
    if (window.CustomEase) {
      CustomEase.create('slam', 'M0,0 C0.5,0 0.7,0.1 0.78,1 0.84,0.9 0.9,1 1,1');
      CustomEase.create('settle', 'M0,0 C0.1,0.6 0.25,0.92 0.45,0.98 0.65,1.01 0.8,1 1,1');
    }
    if (REDUCE) g.globalTimeline.timeScale(14);
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ---------------- son : petit synthé, zéro fichier ----------------
     Sfx porte déjà les échantillons Kenney. Ici on ajoute les bruits
     courts qui doivent partir sans la moindre latence (tic, impact,
     pièce) et ceux que Sfx n'a pas. Tout passe par Sfx.enabled.      */
  let AC = null;
  const on = () => (typeof Sfx === 'undefined' ? true : Sfx.enabled !== false);
  // Tout passe par un bus : passe-bas pour enlever l'agressivité, et une
  // toute petite pièce pour que les sons ne soient pas secs et nus.
  let BUS = null;
  function bus() {
    if (BUS) return BUS;
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const master = AC.createGain(); master.gain.value = 0.55;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 4600; lp.Q.value = 0.5;
    const cv = AC.createConvolver();
    const n = Math.floor(AC.sampleRate * 0.2), bf = AC.createBuffer(2, n, AC.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = bf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.4);
    }
    cv.buffer = bf;
    const wet = AC.createGain(); wet.gain.value = 0.14;
    const dry = AC.createGain(); dry.gain.value = 1;
    lp.connect(dry).connect(master);
    lp.connect(cv).connect(wet).connect(master);
    master.connect(AC.destination);
    BUS = lp;
    return BUS;
  }

  function tone(seq) {
    if (!on()) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const out = bus(), t0 = AC.currentTime;
      for (const [f, d, st, type, vol, f2] of seq) {
        const o = AC.createOscillator(), gn = AC.createGain(), s = t0 + (st || 0);
        o.type = type || 'sine';
        o.frequency.setValueAtTime(f, s);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
        // attaque douce : c'est elle qui enlève le côté « bip » criard
        gn.gain.setValueAtTime(0, s);
        gn.gain.linearRampToValueAtTime(vol || 0.1, s + 0.018);
        gn.gain.exponentialRampToValueAtTime(0.0005, s + d);
        o.connect(gn).connect(out); o.start(s); o.stop(s + d + 0.04);
      }
    } catch (e) {}
  }
  function noise(d, vol, st, hz, q) {
    if (!on()) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const out = bus();
      const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6);
      const src = AC.createBufferSource(), gn = AC.createGain(), bp = AC.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = hz || 900; bp.Q.value = q || 0.9;
      src.buffer = b;
      const t = AC.currentTime + (st || 0);
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(vol || 0.12, t + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0005, t + d);
      src.connect(bp).connect(gn).connect(out); src.start(t);
    } catch (e) {}
  }
  function buzz(p) { try { if (on() && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  // La palette. Règles : des ondes douces (sine/triangle), jamais de carré ni
  // de scie, des durées courtes, et la vibration réservée aux vrais moments.
  const s = {
    tap: () => tone([[430, 0.055, 0, 'sine', 0.07]]),
    sel: () => tone([[440, 0.05, 0, 'sine', 0.07], [660, 0.07, 0.035, 'sine', 0.05]]),
    ok: () => tone([[587, 0.12, 0, 'sine', 0.1], [880, 0.22, 0.07, 'sine', 0.075]]),
    bad: () => { tone([[196, 0.18, 0, 'sine', 0.1, 140], [233, 0.16, 0.02, 'triangle', 0.05]]); buzz(26); },
    win: () => { tone([[523, 0.14, 0, 'triangle', 0.09], [659, 0.14, 0.11, 'triangle', 0.09],
      [784, 0.16, 0.22, 'triangle', 0.09], [1047, 0.5, 0.33, 'sine', 0.1]]); buzz([18, 40, 18, 40, 60]); },
    coin: () => tone([[784, 0.06, 0, 'sine', 0.07], [1175, 0.17, 0.05, 'sine', 0.055]]),
    pop: () => tone([[360, 0.1, 0, 'sine', 0.09, 820]]),
    whoosh: () => noise(0.26, 0.055, 0, 620, 0.55),
    thud: () => tone([[96, 0.19, 0, 'sine', 0.17, 54]]),
    zap: () => tone([[880, 0.13, 0, 'triangle', 0.06, 260]]),
    tick: () => tone([[1100, 0.028, 0, 'sine', 0.035]]),
    tock: () => tone([[740, 0.036, 0, 'sine', 0.04]]),
    // le dé : du bois qui roule, trois petits chocs, pas un souffle
    dice: () => { [0, 0.07, 0.13].forEach((t, i) => noise(0.05, 0.08 - i * 0.015, t, 1500 - i * 300, 2.4)); },
    seed: () => tone([[rnd(430, 620), 0.055, 0, 'sine', 0.055]]),
    card: () => noise(0.075, 0.06, 0, 2200, 1.6),
    boom: () => { tone([[80, 0.34, 0, 'sine', 0.19, 38]]); noise(0.2, 0.07, 0, 320, 0.7); buzz(34); },
    level: () => { tone([[392, 0.11, 0, 'triangle', 0.08], [523, 0.11, 0.1, 'triangle', 0.08],
      [659, 0.11, 0.2, 'triangle', 0.08], [880, 0.46, 0.3, 'sine', 0.1]]); buzz([16, 20, 16, 60]); },
    lose: () => { tone([[392, 0.2, 0, 'sine', 0.08, 300], [294, 0.22, 0.17, 'sine', 0.08, 220],
      [196, 0.5, 0.35, 'sine', 0.08, 140]]); buzz([40, 40, 70]); },
    type: () => tone([[rnd(900, 1200), 0.022, 0, 'sine', 0.02]]),
  };

  /* ---------------- particules : un seul canvas au-dessus de tout ---------------- */
  const P = { cv: null, c: null, ps: [], run: false, last: 0, d: 1 };
  function pInit() {
    if (P.cv) return;
    P.cv = document.createElement('canvas');
    P.cv.className = 'jfx'; P.cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(P.cv);
    P.c = P.cv.getContext('2d');
    const fit = () => {
      P.d = Math.min(2, devicePixelRatio || 1);
      P.cv.width = innerWidth * P.d; P.cv.height = innerHeight * P.d;
    };
    fit(); addEventListener('resize', fit);
  }
  const PAL = ['#F77F00', '#00A86B', '#FFC800', '#4DA3FF', '#A560F0', '#FF8A3D', '#2DE1C2', '#ffffff'];

  function burst(x, y, o) {
    if (REDUCE) return;
    pInit();
    o = Object.assign({
      n: 46, colors: PAL, shapes: ['rect', 'rect', 'circle', 'star'], dir: -Math.PI / 2,
      spread: Math.PI * 0.8, speed: [320, 820], grav: 1400, drag: 0.5, size: [6, 12], life: [0.9, 1.7],
    }, o || {});
    for (let i = 0; i < o.n; i++) {
      const a = o.dir + (Math.random() - 0.5) * o.spread, v = rnd(o.speed[0], o.speed[1]);
      P.ps.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.grav, drag: o.drag,
        rot: rnd(0, 6), vr: rnd(-12, 12), flip: rnd(0, 6), vf: rnd(5, 14),
        s: rnd(o.size[0], o.size[1]), col: o.colors[i % o.colors.length],
        sh: o.shapes[i % o.shapes.length], t: 0, life: rnd(o.life[0], o.life[1]),
      });
    }
    if (!P.run) { P.run = true; P.last = performance.now(); requestAnimationFrame(pTick); }
  }
  function burstEl(el, o) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, o);
  }
  function starPath(c, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * Math.PI / 5;
      i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  }
  function pTick(now) {
    const dt = Math.min(0.04, (now - P.last) / 1000); P.last = now;
    const c = P.c;
    c.setTransform(P.d, 0, 0, P.d, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P.ps) {
      p.t += dt; p.vy += p.g * dt;
      const dr = Math.pow(p.drag, dt); p.vx *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
      const a = Math.max(0, 1 - p.t / p.life);
      c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.col;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      if (p.sh === 'rect') { c.scale(1, Math.cos(p.flip)); c.fillRect(-p.s / 2, -p.s * 0.32, p.s, p.s * 0.64); }
      else if (p.sh === 'star') { starPath(c, p.s * 0.75); c.fill(); }
      else if (p.sh === 'coin') {
        c.scale(Math.cos(p.flip), 1);
        c.beginPath(); c.arc(0, 0, p.s / 2, 0, 7); c.fill();
        c.fillStyle = '#D99A0B'; c.beginPath(); c.arc(0, 0, p.s / 3.2, 0, 7); c.fill();
      } else if (p.sh === 'seed') {
        c.beginPath(); c.ellipse(0, 0, p.s * 0.5, p.s * 0.36, 0, 0, 7); c.fill();
      } else if (p.sh === 'spark') { c.fillRect(-p.s, -1.5, p.s * 2, 3); }
      else { c.beginPath(); c.arc(0, 0, p.s / 2, 0, 7); c.fill(); }
      c.restore();
    }
    P.ps = P.ps.filter((p) => p.t < p.life && p.y < innerHeight + 60);
    c.globalAlpha = 1;
    if (P.ps.length) requestAnimationFrame(pTick);
    else { P.run = false; c.clearRect(0, 0, innerWidth, innerHeight); }
  }

  /* ---------------- les effets ---------------- */

  // Apparition qui a du ressort.
  function pop(el, d) {
    if (!el || !g) return;
    return g.fromTo(el, { scale: 0.4, opacity: 0 },
      { scale: 1, opacity: 1, duration: d || 0.42, ease: 'back.out(2.2)', clearProps: 'opacity' });
  }

  // Entrée en cascade des enfants d'un conteneur.
  function reveal(host, sel, o) {
    if (!host || !g) return;
    const els = sel ? host.querySelectorAll(sel) : host.children;
    if (!els.length) return;
    return g.fromTo(els, { y: 18, opacity: 0 }, Object.assign({
      y: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.6)', stagger: 0.045, clearProps: 'transform,opacity',
    }, o || {}));
  }

  // Secousse de caméra. force 0..1
  // Coupé volontairement : Edwin ne veut pas que le plateau bouge, et le gel
  // d'image comme le flash plein écran rendaient le jeu désagréable. Les
  // appels restent en place dans les jeux, ils ne font simplement plus rien.
  function shake() {}

  function flash() {}

  function hit(target, scene, dir) {
    if (!target) return;
    s.thud();
    flash(target);
    if (scene) shake(scene, 0.55);
    if (g && dir) g.timeline()
      .to(target, { x: dir * 26, duration: 0.12, ease: 'power3.out' })
      .to(target, { x: 0, duration: 0.5, ease: 'back.out(2)' });
    hitstop(90);
  }

  // Arrêt sur image : tout ralentit une fraction de seconde.
  let stopT = null;
  function hitstop() {}

  function punch(el, sc, origin) {
    if (!el || !g || REDUCE) return;
    g.timeline()
      .to(el, { scale: sc || 1.18, transformOrigin: origin || '50% 50%', duration: 0.1, ease: 'power4.out' })
      .to(el, { scale: 1, duration: 0.65, ease: 'elastic.out(1,.5)', clearProps: 'transform' }, '+=.1');
  }

  // Onde de choc : un anneau qui s'étend. Coordonnées page.
  function wave(x, y, col, size) {
    if (REDUCE) return;
    const i = document.createElement('i');
    i.className = 'jwave';
    i.style.cssText = `left:${x}px;top:${y}px;border-color:${col || '#FFC800'}`;
    document.body.appendChild(i);
    if (!g) { setTimeout(() => i.remove(), 600); return; }
    g.fromTo(i, { scale: 0.2, opacity: 0.9 },
      { scale: (size || 90) / 20, opacity: 0, duration: 0.6, ease: 'power2.out', onComplete: () => i.remove() });
  }

  // Explosion complète : flash, onde, éclats, fumée.
  function boom(x, y, scene) {
    s.boom();
    burst(x, y, {
      n: 40, colors: ['#FFC800', '#FF8A3D', '#E63946', '#fff'], shapes: ['spark', 'circle'],
      spread: Math.PI * 2, speed: [280, 760], grav: 450, size: [4, 9], life: [0.4, 0.9],
    });
    wave(x, y, '#FF8A3D', 150);
    if (scene) shake(scene, 0.9);
  }

  // Texte qui jaillit à l'endroit de l'action. Coordonnées relatives à l'hôte.
  function float(host, x, y, text, color, size) {
    if (!host) return;
    const f = document.createElement('span');
    f.className = 'jfloat'; f.textContent = text;
    if (color) f.style.color = color;
    if (size) f.style.fontSize = size + 'px';
    host.appendChild(f);
    f.style.left = (x - f.offsetWidth / 2) + 'px';
    f.style.top = (y - f.offsetHeight / 2) + 'px';
    if (!g) { setTimeout(() => f.remove(), 900); return; }
    g.timeline({ onComplete: () => f.remove() })
      .fromTo(f, { scale: 0.3, y: 10, opacity: 0 }, { scale: 1.25, y: -10, opacity: 1, duration: 0.25, ease: 'back.out(3)' })
      .to(f, { scale: 1, duration: 0.15 })
      .to(f, { y: -60, opacity: 0, duration: 0.6, ease: 'power1.in' }, '+=.25');
  }
  function floatEl(host, el, text, color, size) {
    if (!host || !el) return;
    const a = el.getBoundingClientRect(), b = host.getBoundingClientRect();
    float(host, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, text, color, size);
  }

  // Un chiffre qui monte. Le joueur voit son score bouger, il ne le lit pas.
  function count(el, from, to, dur, fmt) {
    if (!el) return;
    if (!g) { el.textContent = fmt ? fmt(to) : to; return; }
    const o = { v: from };
    return g.to(o, {
      v: to, duration: dur || 0.7, ease: 'power2.out',
      onUpdate() { el.textContent = fmt ? fmt(Math.round(o.v)) : Math.round(o.v); },
      onComplete() { el.textContent = fmt ? fmt(to) : to; },
    });
  }

  // Des pièces qui filent de l'action vers le compteur, en courbe.
  // `from` et `to` : éléments ou {x,y} en coordonnées page.
  function coins(host, from, to, n, onEach) {
    if (!host) return;
    const pt = (v) => {
      if (!v) return { x: 0, y: 0 };
      if (v.getBoundingClientRect) { const r = v.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
      return v;
    };
    const hb = host.getBoundingClientRect();
    const a = pt(from), b = pt(to);
    const ax = a.x - hb.left, ay = a.y - hb.top, bx = b.x - hb.left, by = b.y - hb.top;
    n = n || 8;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'jcoin';
      c.style.left = (ax - 11) + 'px'; c.style.top = (ay - 11) + 'px';
      host.appendChild(c);
      if (!g) { setTimeout(() => { c.remove(); onEach && onEach(); }, 400); continue; }
      const ang = rnd(-Math.PI * 0.9, -Math.PI * 0.1), d = rnd(34, 78);
      const tl = g.timeline({ onComplete: () => c.remove() })
        .fromTo(c, { scale: 0 }, { scale: 1, x: Math.cos(ang) * d, y: Math.sin(ang) * d, duration: 0.33, ease: 'back.out(2)' });
      if (window.MotionPathPlugin) {
        tl.to(c, {
          motionPath: {
            path: [{ x: Math.cos(ang) * d, y: Math.sin(ang) * d },
              { x: (bx - ax) * 0.35, y: -Math.abs(by - ay) * 0.6 - 60 },
              { x: bx - ax, y: by - ay }],
            curviness: 1.4,
          },
          scale: 0.68, duration: 0.56, ease: 'power2.in', delay: i * 0.045,
        });
      } else {
        tl.to(c, { x: bx - ax, y: by - ay, scale: 0.68, duration: 0.56, ease: 'power2.in', delay: i * 0.045 });
      }
      tl.add(() => { s.coin(); onEach && onEach(); });
    }
  }

  /* --- glisser-déposer aimanté : la pièce maîtresse du Scrabble ---
     el     : l'élément qu'on prend
     o.zones: () => [{el, ok}]  les cases qui peuvent l'accueillir
     o.snap : distance d'aimantation en px (défaut 54)
     o.drop : (zone, el) => true si la dépose est acceptée
     o.onOver / o.onOut : pour éclairer la case survolée
     o.home : () => retour à la place de départ                        */
  // Draggable garde en cache la position de l'élément. Quand le jeu le
  // déplace lui-même (changement de case, retour au chevalet), il faut
  // le lui dire, sinon la prise suivante repart d'un point fantôme.
  function refresh(el) {
    requestAnimationFrame(() => { try { if (el._drag) el._drag.update(true); } catch (e) {} });
  }

  function drag(el, o) {
    if (!el || !window.Draggable) return null;
    o = o || {};
    const snapD = o.snap || 54;
    let lit = null;

    // La zone la plus proche se mesure au RECTANGLE, pas au centre.
    // Avec la distance au centre, lâcher un jeton sur le bord d'une grande
    // zone (le chevalet) la mettait hors de portée : la reprise échouait.
    const near = () => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bd = Infinity, bc = Infinity;
      (o.zones ? o.zones() : []).forEach((z) => {
        const zr = (z.el || z).getBoundingClientRect();
        const dx = Math.max(zr.left - cx, 0, cx - zr.right);
        const dy = Math.max(zr.top - cy, 0, cy - zr.bottom);
        const d = Math.hypot(dx, dy);                       // 0 si on est dedans
        const c = Math.hypot(zr.left + zr.width / 2 - cx, zr.top + zr.height / 2 - cy);
        if (d < bd - 0.5 || (Math.abs(d - bd) <= 0.5 && c < bc)) { bd = d; bc = c; best = z; }
      });
      return best && bd <= snapD ? { z: best, d: bd } : null;
    };

    const light = (z) => {
      if (lit === z) return;
      if (lit && o.onOut) o.onOut(lit);
      lit = z;
      if (lit && o.onOver) { o.onOver(lit); s.tick(); }
    };

    const d = Draggable.create(el, {
      type: 'x,y', zIndexBoost: true, allowEventDefault: false,
      onPress() {
        el.classList.add('jgrab');
        g && g.to(el, { scale: 1.14, rotation: -3, duration: 0.14, ease: 'back.out(3)' });
        s.tap(); o.onPress && o.onPress();
      },
      onDrag() { const n = near(); light(n ? n.z : null); },
      onRelease() {
        el.classList.remove('jgrab');
        g && g.to(el, { scale: 1, rotation: 0, duration: 0.2 });
        const n = near();
        light(null);
        const ok = n && (!o.drop || o.drop(n.z, el));
        if (ok) {
          s.ok();
          const zr = (n.z.el || n.z).getBoundingClientRect(), er = el.getBoundingClientRect();
          g && g.to(el, {
            x: '+=' + (zr.left + zr.width / 2 - er.left - er.width / 2),
            y: '+=' + (zr.top + zr.height / 2 - er.top - er.height / 2),
            duration: 0.42, ease: 'elastic.out(1,.62)',
            onComplete: () => { if (o.after) o.after(n.z, el); refresh(el); },
          });
          if (!g && o.after) o.after(n.z, el);
        } else {
          s.pop();
          g && g.to(el, { x: 0, y: 0, duration: 0.45, ease: 'back.out(2)', onComplete: () => refresh(el) });
          if (o.home) o.home(el);
        }
      },
    });
    return d && d[0];
  }

  // La carte penche vers le doigt, un reflet glisse dessus.
  function tilt(el, amp) {
    if (!el || !g || REDUCE) return;
    const host = el.parentElement || el;
    host.style.perspective = '760px';
    el.style.transformStyle = 'preserve-3d';
    let gl = el.querySelector('.jglare');
    if (!gl) { gl = document.createElement('i'); gl.className = 'jglare'; el.appendChild(gl); }
    const a = amp || 20;
    const mv = (dx, dy) => {
      g.to(el, { rotationY: dx * a, rotationX: -dy * a, duration: 0.35, ease: 'power2.out' });
      g.to(gl, { x: dx * 130, y: dy * 130, opacity: 1, duration: 0.35 });
    };
    const move = (e) => { const r = el.getBoundingClientRect(); mv((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); };
    const out = () => {
      g.to(el, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'elastic.out(1,.5)' });
      g.to(gl, { opacity: 0, duration: 0.3 });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', out);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); };
  }

  // Un reflet qui balaie une fois (carte rare, bonus, case achetée).
  function shine(el) {
    if (!el) return;
    el.classList.remove('jshine'); void el.offsetWidth; el.classList.add('jshine');
  }

  // Élément partagé : la vignette devient l'écran, sans coupure.
  function flip(el, apply, o) {
    if (!el || !window.Flip) { apply(); return; }
    const st = Flip.getState(el);
    apply();
    return Flip.from(st, Object.assign({ duration: 0.5, ease: 'power3.inOut' }, o || {}));
  }
  function flipAll(els, apply, o) {
    if (!els || !els.length || !window.Flip) { apply(); return; }
    const st = Flip.getState(els);
    apply();
    return Flip.from(st, Object.assign({ duration: 0.55, ease: 'power3.inOut', stagger: 0.03 }, o || {}));
  }

  // Un saut avec écrasement : le pion pèse quelque chose.
  function hop(el, dx, dy, dur, h) {
    if (!el) return Promise.resolve();
    if (!g) { return Promise.resolve(); }
    const x0 = g.getProperty(el, 'x') || 0, y0 = g.getProperty(el, 'y') || 0;
    return new Promise((done) => {
      const tl = g.timeline({ onComplete: done });
      tl.to(el, { scaleX: 1.22, scaleY: 0.78, transformOrigin: '50% 100%', duration: 0.09, ease: 'power2.out' })
        .to(el, { scaleX: 0.84, scaleY: 1.2, duration: 0.11 })
        .to(el, { x: x0 + dx, y: y0 + dy, duration: dur || 0.3, ease: 'power1.inOut' }, '<')
        .to(el, { y: `-=${h == null ? 16 : h}`, duration: (dur || 0.3) / 2, ease: 'power2.out' }, '<')
        .to(el, { y: y0 + dy, duration: (dur || 0.3) / 2, ease: 'power2.in' }, '>')
        .to(el, { scaleX: 1.2, scaleY: 0.8, duration: 0.07 })
        .add(s.tap, '<')
        .to(el, { scaleX: 1, scaleY: 1, duration: 0.34, ease: 'elastic.out(1,.45)' });
    });
  }

  // Une chute qui rebondit (bagage du gbaka, pion qui tombe).
  function drop(el, dy, dur) {
    if (!el || !g) return Promise.resolve();
    return new Promise((done) => {
      g.timeline({ onComplete: done })
        .fromTo(el, { y: -dy }, { y: 0, duration: dur || 0.8, ease: 'drop' })
        .fromTo(el, { scaleX: 1, scaleY: 1 }, { scaleX: 1.3, scaleY: 0.7, transformOrigin: '50% 100%', duration: dur || 0.8, ease: 'drop-squash' }, 0);
    });
  }

  // Déplacement le long d'un tracé SVG (le pion qui fait le tour du plateau).
  function path(el, pts, dur, o) {
    if (!el || !g || !window.MotionPathPlugin) return Promise.resolve();
    return new Promise((done) => {
      g.to(el, Object.assign({
        motionPath: { path: pts, curviness: 1.2 },
        duration: dur || 0.8, ease: 'power1.inOut', onComplete: done,
      }, o || {}));
    });
  }

  // Le trait qui se dessine (tracé du plateau, ligne gagnante).
  function draw(el, dur) {
    if (!el || !g || !window.DrawSVGPlugin) return;
    return g.fromTo(el, { drawSVG: '0%' }, { drawSVG: '100%', duration: dur || 0.6, ease: 'power2.inOut' });
  }

  // Respiration au repos : ce qui attend doit avoir l'air vivant.
  function idle(el, amp) {
    if (!el || !g || REDUCE) return null;
    return g.to(el, {
      scaleY: 1 + (amp || 0.04), scaleX: 1 - (amp || 0.04) * 0.6, y: -3,
      transformOrigin: '50% 100%', duration: 1.15, yoyo: true, repeat: -1, ease: 'sine.inOut',
    });
  }

  // Le pion dont c'est le tour : il se signale tout seul.
  function pulse(el) {
    if (!el || !g || REDUCE) return null;
    return g.to(el, { scale: 1.1, duration: 0.55, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }

  // Onde au toucher, à l'endroit exact du doigt.
  function ripple(el, x, y) {
    if (!el || REDUCE) return;
    const r = el.getBoundingClientRect();
    const i = document.createElement('i');
    i.className = 'jripple';
    i.style.left = ((x == null ? r.width / 2 : x) - 10) + 'px';
    i.style.top = ((y == null ? r.height / 2 : y) - 10) + 'px';
    el.appendChild(i);
    if (!g) { setTimeout(() => i.remove(), 600); return; }
    g.to(i, { scale: Math.max(r.width, r.height) / 9, opacity: 0, duration: 0.55, ease: 'power2.out', onComplete: () => i.remove() });
  }

  // Branche l'onde + le son sur tous les boutons d'un écran, une fois.
  function pressable(root) {
    if (!root) return;
    root.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.btn,.btn3d,.tile,.icon-btn,.lvl-opt,.jpress');
      if (!b || b.disabled || b.dataset.noripple) return;
      const r = b.getBoundingClientRect();
      ripple(b, e.clientX - r.left, e.clientY - r.top);
    }, { passive: true });
  }

  // Les étoiles de fin, une par une, avec un éclat à chaque fois.
  function stars(host, n, total) {
    if (!host) return;
    total = total || 3;
    host.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const sp = document.createElement('span');
      sp.className = 'jstar' + (i < n ? ' on' : '');
      sp.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
      host.appendChild(sp);
      if (!g) continue;
      if (i < n) {
        g.fromTo(sp, { scale: 0, rotation: -140 },
          { scale: 1, rotation: 0, duration: 0.55, ease: 'back.out(3)', delay: 0.18 + i * 0.22,
            onStart() { setTimeout(() => { s.coin(); burstEl(sp, { n: 14, spread: Math.PI * 2, speed: [120, 300], grav: 400, shapes: ['star', 'circle'], colors: ['#FFC800', '#fff', '#FF8A3D'], size: [4, 8], life: [0.4, 0.8] }); }, 120); } });
      } else {
        g.fromTo(sp, { scale: 0 }, { scale: 1, duration: 0.3, delay: 0.18 + i * 0.22 });
      }
    }
  }

  // Pluie de confettis sur toute la largeur.
  function confetti(n) {
    if (REDUCE) return;
    const N = n || 3;
    for (let i = 0; i < N; i++) {
      setTimeout(() => burst(innerWidth * (0.2 + 0.3 * i), innerHeight * 0.3, {
        n: 30, spread: Math.PI * 1.1, speed: [420, 940], grav: 1500, life: [1.1, 2],
      }), i * 130);
    }
  }

  // Les dés : ils roulent avant de donner leur chiffre.
  // Le dé tombe vraiment : il culbute sur deux axes, rebondit, s'écrase à
  // l'atterrissage et lève un peu de poussière. Les faces défilent pendant
  // la chute, et la vraie ne se pose qu'à la fin.
  function roll(el, finalFace, paint) {
    if (!el) { paint && paint(finalFace); return Promise.resolve(); }
    s.dice();
    return new Promise((done) => {
      if (!g || REDUCE) { paint && paint(finalFace); done(); return; }
      const spinX = 360 * (2 + Math.floor(Math.random() * 2));
      const spinY = 360 * (1 + Math.floor(Math.random() * 2));
      const tilt = rnd(-26, 26);
      let k = 0;
      const iv = setInterval(() => { paint && paint(1 + Math.floor(Math.random() * 6)); if (++k > 9) clearInterval(iv); }, 58);
      g.timeline({
        onComplete: () => {
          clearInterval(iv);
          g.set(el, { clearProps: 'transform' });
          done();
        },
      })
        .set(el, { transformPerspective: 600, transformOrigin: '50% 50%' })
        .fromTo(el, { y: -74, scale: 0.74, rotateX: 0, rotateY: 0, rotation: tilt },
          { y: 0, scale: 1, duration: 0.62, ease: 'bounce.out' }, 0)
        .to(el, { rotateX: spinX, rotateY: spinY, rotation: 0, duration: 0.6, ease: 'power2.out' }, 0)
        .add(() => {                                  // l'impact
          paint && paint(finalFace);
          s.thud();
          burstEl(el, { n: 9, spread: Math.PI * 0.75, dir: -Math.PI / 2, speed: [60, 170],
            grav: 620, size: [2, 4.5], life: [0.25, 0.5], col: ['#C9CBD6', '#E3E5EC'] });
        }, 0.6)
        .to(el, { scaleX: 1.3, scaleY: 0.72, duration: 0.08, ease: 'power2.out' }, 0.6)
        .to(el, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1,.46)' })
        .add(() => s.tap(), '-=0.3');
    });
  }

  // Bandeau plein écran : « À TOI », « NUIT », « +2 ».
  function banner(text, col, sub) {
    const d = document.createElement('div');
    d.className = 'jbanner';
    d.innerHTML = `<b style="${col ? 'color:' + col : ''}">${text}</b>${sub ? `<span>${sub}</span>` : ''}`;
    document.body.appendChild(d);
    if (!g) { setTimeout(() => d.remove(), 1000); return; }
    g.timeline({ onComplete: () => d.remove() })
      .fromTo(d, { opacity: 0 }, { opacity: 1, duration: 0.14 })
      .fromTo(d.firstChild, { scale: 0.5, y: 24 }, { scale: 1, y: 0, duration: 0.42, ease: 'back.out(2.4)' }, 0)
      .to(d.firstChild, { scale: 1.06, duration: 0.3 })
      .to(d, { opacity: 0, duration: 0.26 }, '+=.42');
  }

  function kill(t) { if (t && t.kill) t.kill(); }

  return {
    g, REDUCE, s, tone, noise, buzz,
    burst, burstEl, pop, reveal, shake, flash, hit, hitstop, punch, wave, boom,
    float, floatEl, count, coins, drag, tilt, shine, flip, flipAll,
    hop, drop, path, draw, idle, pulse, ripple, pressable, stars, confetti, roll, banner, kill, refresh,
    rnd, pick,
  };
})();
