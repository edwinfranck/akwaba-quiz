/* Moteur de plateau partagé.
   Board.graph : un plateau = une liste de points + une liste de traits. Dara, Achi, Shisima,
   Morabaraba et Yoté tournent tous là-dessus : on ne change que les points, les traits et les règles.
   Board.grid  : un damier, pour les dames.
   Les pions sont suivis par identité, donc un déplacement s'anime tout seul. */

const Board = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const COLORS = {
    1: { fill: '#F77F00', dark: '#C46200' },
    2: { fill: '#1CB0F6', dark: '#1899D6' },
    3: { fill: '#00A86B', dark: '#007F51' },
    4: { fill: '#A560F0', dark: '#8440D0' },
  };

  // un pion pris s'en va en tournant, avec une gerbe : on voit qu'il a été mangé
  // Un pion mangé s'efface avec de la tenue : il se soulève, tourne un peu,
  // se referme sur lui-même et laisse une onde de SA couleur. Pas d'explosion,
  // pas de secousse — c'est net, c'est lisible, et ça ne brutalise personne.
  function kill(g) {
    const J = window.J;
    if (!J || !J.g) { g.classList.add('dead'); setTimeout(() => g.remove(), 420); return; }
    const sv = g.ownerSVGElement, at = g._at;
    const top = g.querySelector('circle:nth-of-type(2)') || g.querySelector('circle');
    const col = (g._col && g._col.f) || (top && top.getAttribute('fill')) || '#888';

    J.s.pop();
    if (sv && at) {
      const NS = 'http://www.w3.org/2000/svg';
      const vb = sv.viewBox.baseVal, unit = (vb && vb.width ? vb.width : 100) / 24;
      const w = document.createElementNS(NS, 'circle');
      w.setAttribute('class', 'gone');
      w.setAttribute('cx', at.x); w.setAttribute('cy', at.y); w.setAttribute('r', unit);
      w.setAttribute('stroke', col);
      sv.appendChild(w);
      J.g.fromTo(w, { scale: 0.5, opacity: 0.75, transformOrigin: `${at.x}px ${at.y}px` },
        { scale: 2.4, opacity: 0, duration: 0.5, ease: 'power2.out', onComplete: () => w.remove() });
    }
    J.burstEl(g, { n: 8, spread: Math.PI * 2, speed: [40, 110], grav: 180,
      size: [2, 4], life: [.3, .55], col: [col, '#fff'] });
    J.g.timeline({ onComplete: () => g.remove() })
      .to(g, { y: '-=3', scale: 1.14, duration: 0.14, ease: 'power2.out' })
      .to(g, { scale: 0, rotation: 70, opacity: 0, duration: 0.3, ease: 'power2.in' });
  }

  function graph(mountEl, opt) {
    const { nodes, links = [], w = 100, h = 100, r = 6, pr = 4.4, bg = false } = opt;
    const pad = opt.pad != null ? opt.pad : 10;
    const svg = el('svg', { class: 'board', viewBox: `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}` });
    const byId = {}; nodes.forEach((n) => { byId[n.id] = n; });

    if (bg) svg.appendChild(el('rect', { class: 'bg', x: -pad + 2, y: -pad + 2, width: w + pad * 2 - 4, height: h + pad * 2 - 4, rx: 8 }));
    const gLines = el('g'); svg.appendChild(gLines);
    links.forEach(([a, b]) => {
      const A = byId[a], B = byId[b];
      if (A && B) gLines.appendChild(el('line', { class: 'ln', x1: A.x, y1: A.y, x2: B.x, y2: B.y }));
    });
    const gSpots = el('g'), gGhost = el('g'), gPieces = el('g'), gTap = el('g');
    svg.appendChild(gSpots); svg.appendChild(gGhost); svg.appendChild(gPieces); svg.appendChild(gTap);

    const spots = {};
    nodes.forEach((n) => {
      const c = el('circle', { class: 'spot', cx: n.x, cy: n.y, r: n.r || r });
      gSpots.appendChild(c); spots[n.id] = c;
    });
    const taps = {};
    nodes.forEach((n) => {
      const t = el('circle', { class: 'tap', cx: n.x, cy: n.y, r: (n.r || r) + 4.5 });
      gTap.appendChild(t); taps[n.id] = t;
    });

    mountEl.appendChild(svg);
    let tapFn = null;
    nodes.forEach((n) => { taps[n.id].addEventListener('click', () => { if (tapFn) tapFn(n.id); }); });

    const pieceEls = {};
    function setPieces(list) {
      const seen = {};
      list.forEach((p) => {
        seen[p.id] = 1;
        const n = byId[p.node];
        if (!n) return;
        let g = pieceEls[p.id];
        if (!g) {
          g = el('g', { class: 'pc' });
          const col = COLORS[p.owner] || COLORS[1];
          const R = p.r || pr;
          // un pion a une épaisseur : ombre au sol, tranche, dessus, reflet
          g.innerHTML = `<ellipse cx="0" cy="${R * 0.62}" rx="${R * 0.92}" ry="${R * 0.3}" fill="rgba(0,0,0,.26)"/>
            <circle cx="0" cy="${R * 0.24}" r="${R}" fill="${col.dark}"/>
            <circle cx="0" cy="0" r="${R}" fill="${col.fill}"/>
            <ellipse class="hl" cx="${-R * 0.3}" cy="${-R * 0.34}" rx="${R * 0.36}" ry="${R * 0.24}"/>`;
          gPieces.appendChild(g); pieceEls[p.id] = g;
          g._at = { x: n.x, y: n.y };
          if (window.J && J.g) J.g.fromTo(g, { x: n.x, y: n.y, scale: 0.1 },
            { x: n.x, y: n.y, scale: 1, duration: 0.42, ease: 'back.out(2.4)' });
          else {
            g.setAttribute('transform', `translate(${n.x} ${n.y}) scale(.1)`);
            requestAnimationFrame(() => g.setAttribute('transform', `translate(${n.x} ${n.y}) scale(1)`));
          }
        } else if (window.J && J.g) {
          // Un pion ne se téléporte pas : il se soulève, traverse, puis
          // retombe en s'écrasant. On sent le poids et on suit le coup.
          const was = g._at || { x: n.x, y: n.y };
          const far = Math.hypot(n.x - was.x, n.y - was.y) > 0.5;
          if (far) {
            J.g.timeline({ overwrite: 'auto' })
              .to(g, { scale: 1.22, duration: 0.11, ease: 'power2.out' })
              .to(g, { x: n.x, y: n.y, duration: 0.33, ease: 'power2.inOut' }, 0)
              .to(g, { scaleX: 1.2, scaleY: 0.8, duration: 0.08, ease: 'power2.out' })
              .to(g, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1,.45)' })
              .add(() => { ring(n.x, n.y); if (J.s) J.s.sel(); }, 0.44);
          } else J.g.to(g, { x: n.x, y: n.y, scale: 1, duration: 0.22, ease: 'back.out(1.8)', overwrite: 'auto' });
          g._at = { x: n.x, y: n.y };
        } else {
          g.setAttribute('transform', `translate(${n.x} ${n.y}) scale(1)`);
        }
        g.classList.toggle('sel', !!p.sel);
        g.classList.toggle('king', !!p.king);
        if (p.king && !g._crown) {
          g._crown = el('path', { d: 'M-3 1 l-1.4 -4 2.4 1.6 2-2.6 2 2.6 2.4 -1.6 -1.4 4 z', fill: '#FFF2C0', stroke: 'rgba(0,0,0,.3)', 'stroke-width': .5 });
          g.appendChild(g._crown);
        }
      });
      Object.keys(pieceEls).forEach((id) => {
        if (!seen[id]) {
          const g = pieceEls[id]; delete pieceEls[id];
          kill(g);
        }
      });
    }
    function hot(ids) {
      Object.keys(spots).forEach((k) => spots[k].classList.toggle('hot', ids.indexOf(k) >= 0 || ids.indexOf(+k) >= 0));
    }
    function ghosts(ids) {
      gGhost.innerHTML = '';
      ids.forEach((id) => { const n = byId[id]; if (n) gGhost.appendChild(el('circle', { class: 'ghost', cx: n.x, cy: n.y, r: pr * 0.55 })); });
    }
    // l'onde que laisse un pion qui se pose
    function ring(x, y) {
      if (!window.J || !J.g) return;
      const c = el('circle', { class: 'land', cx: x, cy: y, r: pr * 0.7 });
      gGhost.appendChild(c);
      J.g.fromTo(c, { scale: 0.3, opacity: 0.8, transformOrigin: `${x}px ${y}px` },
        { scale: 2.1, opacity: 0, duration: 0.45, ease: 'power2.out', onComplete: () => c.remove() });
    }

    // Le trait gagnant : il se trace, il brille, une étincelle le parcourt
    // et chaque pion aligné envoie une onde. Pas juste une barre verte.
    function mark(ids) {
      svg.querySelectorAll('.mark,.markg,.marknode,.markspark').forEach((m) => m.remove());
      if (!ids || ids.length < 2) return;
      const d = ids.map((id, i) => `${i ? 'L' : 'M'}${byId[id].x} ${byId[id].y}`).join(' ');
      const glow = el('path', { class: 'markg', d });
      const line = el('path', { class: 'mark', d });
      svg.insertBefore(glow, gPieces); svg.insertBefore(line, gPieces);
      if (!window.J || !J.g) return;
      const dur = 0.42;
      if (window.DrawSVGPlugin) J.g.fromTo([glow, line], { drawSVG: '0%' }, { drawSVG: '100%', duration: dur, ease: 'power2.out' });
      else J.g.fromTo([glow, line], { opacity: 0 }, { opacity: 1, duration: dur });
      ids.forEach((id, i) => {
        const n = byId[id];
        const c = el('circle', { class: 'marknode', cx: n.x, cy: n.y, r: pr * 0.85 });
        svg.insertBefore(c, gPieces);
        J.g.fromTo(c, { scale: 0.2, opacity: 0.95, transformOrigin: `${n.x}px ${n.y}px` },
          { scale: 1.9, opacity: 0, duration: 0.62, delay: dur * 0.5 + i * 0.1, ease: 'power2.out', repeat: 1 });
        // le pion aligné sursaute, l'un après l'autre
        const pid = Object.keys(pieceEls).find((k) => {
          const a = pieceEls[k]._at; return a && Math.hypot(a.x - n.x, a.y - n.y) < 0.6;
        });
        if (pid) J.g.timeline({ delay: dur * 0.5 + i * 0.1 })
          .to(pieceEls[pid], { scale: 1.35, duration: 0.14, ease: 'back.out(3)' })
          .to(pieceEls[pid], { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)' });
      });
      // l'étincelle qui court le long du trait
      if (window.MotionPathPlugin) {
        const sp = el('circle', { class: 'markspark', cx: 0, cy: 0, r: pr * 0.3 });
        svg.appendChild(sp);
        J.g.to(sp, { motionPath: { path: line, align: line, alignOrigin: [0.5, 0.5] },
          duration: 0.66, delay: dur * 0.6, ease: 'power1.inOut', repeat: 1,
          onComplete: () => sp.remove() });
      }
    }
    return { svg, setPieces, hot, ghosts, mark, ring, onTap(f) { tapFn = f; }, node: (id) => byId[id], destroy() { svg.remove(); } };
  }

  /* Damier classique, pour les dames. */
  function grid(mountEl, n, opt = {}) {
    const cell = 10, w = n * cell;
    const svg = el('svg', { class: 'grid-b', viewBox: `-2 -2 ${w + 4} ${w + 4}` });
    svg.appendChild(el('rect', { x: -2, y: -2, width: w + 4, height: w + 4, rx: 3, fill: 'var(--wood-d)' }));
    const gSq = el('g'), gPieces = el('g'), gTap = el('g');
    svg.appendChild(gSq); svg.appendChild(gPieces); svg.appendChild(gTap);
    const sq = {}, taps = {};
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dark = (x + y) % 2 === 1;
      const c = el('rect', { class: 'sq ' + (dark ? 'dk' : 'lt'), x: x * cell, y: y * cell, width: cell, height: cell });
      gSq.appendChild(c); sq[x + ',' + y] = c;
      const t = el('rect', { class: 'tap', x: x * cell, y: y * cell, width: cell, height: cell });
      gTap.appendChild(t); taps[x + ',' + y] = t;
    }
    mountEl.appendChild(svg);
    let tapFn = null;
    Object.keys(taps).forEach((k) => taps[k].addEventListener('click', () => { if (tapFn) tapFn(...k.split(',').map(Number)); }));

    const pieceEls = {};
    function setPieces(list) {
      const seen = {};
      list.forEach((p) => {
        seen[p.id] = 1;
        let g = pieceEls[p.id];
        const cx = p.x * cell + cell / 2, cy = p.y * cell + cell / 2;
        if (!g) {
          g = el('g', { class: 'pc' });
          const col = p.owner === 1 ? { f: '#F9F0DC', d: '#C2A878' } : { f: '#3A3A3A', d: '#141414' };
          const R = cell * 0.38;
          g.innerHTML = `<ellipse cx="0" cy="${R * 0.64}" rx="${R * 0.95}" ry="${R * 0.3}" fill="rgba(0,0,0,.3)"/>
            <circle cx="0" cy="${R * 0.26}" r="${R}" fill="${col.d}"/>
            <circle cx="0" cy="0" r="${R}" fill="${col.f}" stroke="${col.d}" stroke-width=".5"/>
            <circle cx="0" cy="0" r="${R * 0.64}" fill="none" stroke="${col.d}" stroke-width=".55" opacity=".55"/>
            <ellipse cx="${-R * 0.3}" cy="${-R * 0.36}" rx="${R * 0.34}" ry="${R * 0.2}" fill="rgba(255,255,255,.4)"/>`;
          g._col = col;
          gPieces.appendChild(g); pieceEls[p.id] = g;
          g._at = { x: cx, y: cy };
          if (window.J && J.g) J.g.fromTo(g, { x: cx, y: cy, scale: 0.1 },
            { x: cx, y: cy, scale: 1, duration: 0.4, ease: 'back.out(2.4)' });
          else {
            g.setAttribute('transform', `translate(${cx} ${cy}) scale(.1)`);
            requestAnimationFrame(() => g.setAttribute('transform', `translate(${cx} ${cy}) scale(1)`));
          }
        } else if (window.J && J.g) {
          // Le pion ne saute pas d'une case à l'autre : il se lève, glisse
          // lentement, et retombe. On a le temps de suivre le coup.
          const was = g._at || { x: cx, y: cy };
          const dist = Math.hypot(cx - was.x, cy - was.y);
          if (dist > cell * 0.2) {
            const dur = Math.min(0.62, 0.3 + dist / (cell * 9));
            J.g.timeline({ overwrite: 'auto' })
              .to(g, { scale: 1.18, duration: 0.12, ease: 'power2.out' })
              .to(g, { x: cx, y: cy, duration: dur, ease: 'power1.inOut' }, 0)
              .to(g, { scaleX: 1.22, scaleY: 0.78, duration: 0.08, ease: 'power2.out' })
              .to(g, { scaleX: 1, scaleY: 1, duration: 0.46, ease: 'elastic.out(1,.45)' })
              .add(() => { ring(cx, cy); if (J.s) J.s.sel(); }, dur + 0.1);
          } else J.g.to(g, { x: cx, y: cy, scale: 1, duration: 0.22, ease: 'back.out(1.8)', overwrite: 'auto' });
          g._at = { x: cx, y: cy };
        } else g.setAttribute('transform', `translate(${cx} ${cy}) scale(1)`);
        g.classList.toggle('sel', !!p.sel);
        if (p.king && !g._crown) {
          g._crown = el('text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central',
            'font-size': cell * 0.46, fill: p.owner === 1 ? '#C48A00' : '#FFC800' });
          g._crown.textContent = '★';
          g.appendChild(g._crown);
        }
      });
      Object.keys(pieceEls).forEach((id) => {
        if (!seen[id]) { const g = pieceEls[id]; delete pieceEls[id]; kill(g); }
      });
    }
    function ring(x, y) {
      if (!window.J || !J.g) return;
      const c = el('circle', { class: 'land', cx: x, cy: y, r: cell * 0.28 });
      gPieces.parentNode.insertBefore(c, gPieces);
      J.g.fromTo(c, { scale: 0.3, opacity: 0.75, transformOrigin: `${x}px ${y}px` },
        { scale: 2.2, opacity: 0, duration: 0.45, ease: 'power2.out', onComplete: () => c.remove() });
    }
    function hot(cells, cls = 'hot') {
      Object.keys(sq).forEach((k) => { sq[k].classList.remove('hot', 'from'); });
      (cells || []).forEach((c) => { const s = sq[c.x + ',' + c.y]; if (s) s.classList.add(c.cls || cls); });
    }
    return { svg, setPieces, hot, ring, onTap(f) { tapFn = f; }, destroy() { svg.remove(); } };
  }

  return { graph, grid, COLORS };
})();
