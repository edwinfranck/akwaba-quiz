/* LUDO — toi contre 3 bots. Le seul vrai jeu à 4 du hub, et le plus grand public.
   Pas africain d'origine (il vient du pachisi indien) mais joué partout sur le continent.

   L'interface : un vrai plateau de ludo — quatre cours colorées avec leurs
   nids, le moulin central en quatre triangles, les couloirs fléchés.
   Les pions sont des pions (dôme + socle + ombre), ils SAUTENT de case
   en case en s'écrasant à l'arrivée, et la case visée s'allume avant le coup. */

(() => {
  const NSS = 'http://www.w3.org/2000/svg';
  const el = (n, a = {}) => { const e = document.createElementNS(NSS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  // --- le circuit : 52 cases autour de la croix, en grille 15×15 ---
  const TRACK = [];
  const push = (x, y) => TRACK.push([x, y]);
  for (let x = 1; x <= 5; x++) push(x, 6);
  for (let y = 5; y >= 0; y--) push(6, y);
  push(7, 0);
  for (let y = 0; y <= 5; y++) push(8, y);
  for (let x = 9; x <= 14; x++) push(x, 6);
  push(14, 7);
  for (let x = 14; x >= 9; x--) push(x, 8);
  for (let y = 9; y <= 14; y++) push(8, y);
  push(7, 14);
  for (let y = 14; y >= 9; y--) push(6, y);
  for (let x = 5; x >= 0; x--) push(x, 8);
  push(0, 7); push(0, 6);

  const STARTS = [0, 13, 26, 39];
  const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  const HOMECOL = [
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  ];
  const BASE = [[0, 0], [9, 0], [9, 9], [0, 9]];
  const COL = [
    { f: '#F77F00', d: '#A34F00', n: 'Toi' },
    { f: '#1CB0F6', d: '#0A6FA3', n: 'Kouassi' },
    { f: '#00A86B', d: '#00603C', n: 'Aya' },
    { f: '#A560F0', d: '#6B2EB0', n: 'Zié' },
  ];
  const C = 10, END = 56;
  // Le centre d'un nid dans la cour. Un seul calcul, partagé par le dessin et
  // par les pions : c'est ce qui garantit qu'un pion tombe pile dans son rond.
  const NEST = (b, k) => [(b[0] + 3 + (k % 2 ? 1 : -1)) * C, (b[1] + 3 + (k > 1 ? 1 : -1)) * C];

  // position (en unités du plateau) d'un pion
  const cell = (p, pos, slot) => {
    if (pos < 0) return NEST(BASE[p], slot);
    if (pos >= END) { const a = (slot / 4) * Math.PI * 2 + p * 1.1; return [7.5 * C + Math.cos(a) * 10, 7.5 * C + Math.sin(a) * 10]; }
    if (pos > 50) { const h = HOMECOL[p][pos - 51]; return [h[0] * C + C / 2, h[1] * C + C / 2]; }
    const t = TRACK[(STARTS[p] + pos) % 52];
    return [t[0] * C + C / 2, t[1] * C + C / 2];
  };
  const absPos = (p, pos) => (pos >= 0 && pos <= 50 ? (STARTS[p] + pos) % 52 : -1);

  // une étoile, dessinée : plus net qu'un caractère ★ à cette taille
  const star = (cx, cy, r) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.44 : r, a = -Math.PI / 2 + i * Math.PI / 5;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ' ' + (cy + Math.sin(a) * rr).toFixed(2);
    }
    return d + 'Z';
  };

  Hub.register({
    id: 'ludo', name: 'LUDO', glyph: '🎲', origin: 'Joué partout en Afrique', color: '#00A86B',
    family: 'damier', players: '1 vs 3 bots', levels: ['Facile', 'Moyen', 'Difficile'],
    sub: 'Quatre joueurs, des dés, des coups bas. Le plus grand public.',
    rules: `<b>Le but :</b> ramener tes 4 pions à la maison avant les autres.
      <ul><li>Il faut un <b>6</b> pour sortir un pion de ta cour. Un 6 te redonne la main.</li>
      <li>Tomber sur un pion adverse le <b>renvoie chez lui</b> — sauf sur les cases étoilées.</li>
      <li>Pour rentrer, il faut le compte <b>exact</b>.</li>
      <li>Les pions que tu peux bouger <b>clignotent</b>, et leur case d'arrivée s'allume.</li></ul>`,

    start(stage, api) {
      const LV = api.level;
      const toks = [];
      for (let p = 0; p < 4; p++) for (let k = 0; k < 4; k++) toks.push({ p, k, pos: -1, id: p + '-' + k });
      let turn = 0, die = 0, busy = false, dead = false;
      let pulses = [];

      const svg = el('svg', { class: 'ludo', viewBox: '-3 -3 156 156' });

      /* ---------------- le plateau ---------------- */
      let bg = `<rect x="-3" y="-3" width="156" height="156" rx="10" fill="var(--card)"/>`;
      // les quatre cours
      BASE.forEach((b, p) => {
        // la cour respire : elle ne colle plus au circuit
        bg += `<rect x="${(b[0] + .35) * C}" y="${(b[1] + .35) * C}" width="${5.3 * C}" height="${5.3 * C}" rx="10" fill="${COL[p].d}" opacity=".9"/>`;
        bg += `<rect x="${(b[0] + .35) * C}" y="${(b[1] + .35) * C}" width="${5.3 * C}" height="${5.1 * C}" rx="10" fill="${COL[p].f}"/>`;
        bg += `<rect x="${(b[0] + 1.15) * C}" y="${(b[1] + 1.15) * C}" width="${3.7 * C}" height="${3.7 * C}" rx="8" fill="var(--bg)"/>`;
        // les nids : quatre ronds à égale distance du centre de la cour
        for (let k = 0; k < 4; k++) {
          const [cx, cy] = NEST(b, k);
          bg += `<circle cx="${cx}" cy="${cy}" r="5.6" fill="${COL[p].f}" opacity=".16"/>`;
          bg += `<circle cx="${cx}" cy="${cy}" r="5.6" fill="none" stroke="${COL[p].f}" stroke-width="1.5" stroke-dasharray="2.4 2.2" opacity=".7"/>`;
        }
      });
      // le circuit
      TRACK.forEach((t, i) => {
        const si = STARTS.indexOf(i), sa = SAFE.indexOf(i) >= 0;
        bg += `<rect class="trk" x="${t[0] * C + .3}" y="${t[1] * C + .3}" width="${C - .6}" height="${C - .6}" rx="2.2"
          fill="${si >= 0 ? COL[si].f : 'var(--bg)'}" stroke="var(--line)" stroke-width=".7"/>`;
        if (sa && si < 0) bg += `<path d="${star(t[0] * C + C / 2, t[1] * C + C / 2, 3.4)}" fill="var(--mut)" opacity=".45"/>`;
        if (si >= 0) bg += `<path d="${star(t[0] * C + C / 2, t[1] * C + C / 2, 3.2)}" fill="#fff" opacity=".8"/>`;
      });
      // les couloirs d'arrivée, fléchés vers le centre
      HOMECOL.forEach((h, p) => h.forEach((c, k) => {
        bg += `<rect x="${c[0] * C + .3}" y="${c[1] * C + .3}" width="${C - .6}" height="${C - .6}" rx="2.2"
          fill="${COL[p].f}" opacity="${0.4 + k * 0.1}" stroke="var(--line)" stroke-width=".7"/>`;
      }));
      // le moulin central : quatre triangles, un par joueur
      const m0 = 6 * C, m1 = 9 * C, mc = 7.5 * C;
      bg += `<g><path d="M${m0} ${m0} L${m1} ${m0} L${mc} ${mc}Z" fill="${COL[1].f}"/>
        <path d="M${m1} ${m0} L${m1} ${m1} L${mc} ${mc}Z" fill="${COL[2].f}"/>
        <path d="M${m1} ${m1} L${m0} ${m1} L${mc} ${mc}Z" fill="${COL[3].f}"/>
        <path d="M${m0} ${m1} L${m0} ${m0} L${mc} ${mc}Z" fill="${COL[0].f}"/>
        <rect x="${m0}" y="${m0}" width="${3 * C}" height="${3 * C}" rx="4" fill="none" stroke="var(--card)" stroke-width="1.6"/></g>`;
      svg.insertAdjacentHTML('afterbegin', bg);

      const gGhost = el('g', { class: 'ghosts' });
      const gTok = el('g');
      svg.appendChild(gGhost); svg.appendChild(gTok);
      stage.insertBefore(svg, stage.firstChild);

      /* ---------------- les pions ---------------- */
      // Un vrai pion : une ombre au sol, un socle, un dôme, un reflet.
      const tokEls = {};
      toks.forEach((t) => {
        const g = el('g', { class: 'ltok', 'data-id': t.id });
        g.innerHTML = `
          <ellipse cx="0" cy="4" rx="3.6" ry="1.3" fill="rgba(0,0,0,.28)"/>
          <path d="M-2.9 3.6 C-2.9 1.9 -1.9 1.6 -1.9 .4 A2.6 2.6 0 1 1 1.9 .4 C1.9 1.6 2.9 1.9 2.9 3.6 Z"
                fill="${COL[t.p].f}" stroke="${COL[t.p].d}" stroke-width=".8" stroke-linejoin="round"/>
          <ellipse cx="0" cy="3.6" rx="3.3" ry="1.2" fill="${COL[t.p].d}"/>
          <circle cx="-.9" cy="-1.5" r=".95" fill="rgba(255,255,255,.55)"/>`;
        g.addEventListener('click', () => tapTok(t));
        gTok.appendChild(g); tokEls[t.id] = g;
      });

      const slotOf = (t) => toks.filter((x) => x.p === t.p && x.pos === t.pos).indexOf(t);
      function xyOf(t) {
        const [x, y] = cell(t.p, t.pos, t.pos < 0 ? t.k : slotOf(t));
        const stack = toks.filter((x2) => x2.p === t.p && x2.pos === t.pos && t.pos >= 0 && t.pos < END).length;
        const off = stack > 1 ? (slotOf(t) - (stack - 1) / 2) * 2.4 : 0;
        return [x + off, y];
      }
      function place(t, now) {
        const [x, y] = xyOf(t);
        const g = tokEls[t.id];
        if (!J.g) { g.setAttribute('transform', `translate(${x} ${y})`); return; }
        if (now) J.g.set(g, { x, y, scale: t.pos >= END ? 0.82 : 1 });
        else J.g.to(g, { x, y, scale: t.pos >= END ? 0.82 : 1, duration: 0.22, ease: 'power2.out' });
      }
      // un pas = un saut, avec l'écrasement à l'arrivée
      function hopTo(t) {
        const [x, y] = xyOf(t), g = tokEls[t.id];
        if (!J.g) { place(t, true); return Promise.resolve(); }
        return new Promise((done) => {
          J.g.timeline({ onComplete: done })
            .to(g, { scaleX: 1.25, scaleY: 0.78, duration: 0.05, ease: 'power2.out' })
            .to(g, { x, y, duration: 0.15, ease: 'power1.inOut' }, '<')
            .to(g, { scaleX: 0.86, scaleY: 1.18, duration: 0.06 }, '<')
            .to(g, { scaleX: 1, scaleY: 1, duration: 0.17, ease: 'back.out(3)' });
        });
      }

      /* ---------------- ce qu'on peut jouer ---------------- */
      function canMove(t, d) {
        if (!d || t.pos >= END) return false;
        if (t.pos < 0) return d === 6;
        return t.pos + d <= END;
      }
      const legalFor = (p, d) => toks.filter((t) => t.p === p && canMove(t, d));

      // les pions jouables clignotent, et leur case d'arrivée s'allume
      function highlight() {
        pulses.forEach(J.kill); pulses = [];
        gGhost.innerHTML = '';
        toks.forEach((t) => tokEls[t.id].classList.remove('can'));
        if (turn !== 0 || busy || !die) return;
        legalFor(0, die).forEach((t) => {
          tokEls[t.id].classList.add('can');
          if (J.g) pulses.push(J.g.to(tokEls[t.id], { y: '-=2.4', duration: 0.5, yoyo: true, repeat: -1, ease: 'sine.inOut' }));
          const np = t.pos < 0 ? 0 : t.pos + die;
          const [gx, gy] = cell(t.p, Math.min(np, END), 0);
          gGhost.insertAdjacentHTML('beforeend',
            `<circle class="gh" cx="${gx}" cy="${gy}" r="4" fill="${COL[0].f}" opacity=".45"/>`);
        });
      }

      function drawStatus() {
        const done = [0, 1, 2, 3].map((p) => toks.filter((t) => t.p === p && t.pos >= END).length);
        api.setStatus(`<span class="who"><span class="pip" style="background:${COL[turn].f}"></span>${COL[turn].n}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${busy ? '…' : turn === 0 ? (die ? 'Choisis un pion' : 'Lance le dé') : COL[turn].n + ' joue'}</span>
          <span class="ludo-done">${done.map((d, p) => `<i style="--c:${COL[p].f}">${d}</i>`).join('')}</span>`);
      }

      /* ---------------- déplacement ---------------- */
      async function moveTok(t, d) {
        const target = t.pos < 0 ? 0 : t.pos + d;
        if (t.pos < 0) {
          t.pos = 0;
          J.s.thud(); J.punch(svg, 1.04);
          place(t, false);
          await api.sleep(240);
          J.burstEl(tokEls[t.id], { n: 12, colors: [COL[t.p].f, '#fff'], spread: Math.PI * 2, speed: [100, 240], grav: 600, size: [3, 6], life: [0.3, 0.6] });
          return land(t);
        }
        while (t.pos < target) {
          if (dead) return;
          t.pos++;
          J.s.tick();
          await hopTo(t);
        }
        return land(t);
      }

      function land(t) {
        if (dead) return;
        if (t.pos >= END) {
          J.s.win();
          J.burstEl(tokEls[t.id], { n: 26, colors: [COL[t.p].f, '#FFC800', '#fff'], shapes: ['star', 'circle'], spread: Math.PI * 2, speed: [150, 400], grav: 500 });
          J.banner('À LA MAISON', COL[t.p].f, COL[t.p].n);
          return;
        }
        const a = absPos(t.p, t.pos);
        if (a < 0 || SAFE.indexOf(a) >= 0) return;
        const victims = toks.filter((x) => x.p !== t.p && absPos(x.p, x.pos) === a);
        if (!victims.length) return;

        // on mange : gel, flash, le pion victime est renvoyé chez lui
        J.hitstop(130);
        J.s.boom(); J.shake(api.wrap, 0.8); J.buzz(30);
        J.burstEl(tokEls[t.id], { n: 22, colors: [COL[victims[0].p].f, '#fff'], spread: Math.PI * 2, speed: [180, 460], grav: 700 });
        victims.forEach((v) => {
          const g = tokEls[v.id];
          v.pos = -1;
          const [bx, by] = xyOf(v);
          if (J.g) J.g.timeline()
            .to(g, { scale: 1.5, rotation: -25, duration: 0.12 })
            .to(g, { x: bx, y: by, scale: 1, rotation: 0, duration: 0.55, ease: 'back.inOut(1.6)' })
            .add(() => J.s.thud());
          else place(v, true);
        });
        J.banner('MANGÉ !', COL[t.p].f, COL[t.p].n + ' renvoie ' + COL[victims[0].p].n);
      }

      /* ---------------- le bot ---------------- */
      function score(t, d) {
        let s = 0;
        const np = t.pos < 0 ? 0 : t.pos + d;
        if (t.pos < 0) s += 28;
        if (np >= END) s += 70;
        const a = t.pos < 0 ? STARTS[t.p] : (STARTS[t.p] + np) % 52;
        if (np <= 50) {
          const eat = toks.filter((x) => x.p !== t.p && absPos(x.p, x.pos) === a && SAFE.indexOf(a) < 0);
          if (eat.length) s += 55 + eat.length * 12;
          if (SAFE.indexOf(a) >= 0) s += 9;
          if (LV >= 2) {
            for (const x of toks) {
              if (x.p === t.p || x.pos < 0 || x.pos > 50) continue;
              const gap = (a - absPos(x.p, x.pos) + 52) % 52;
              if (gap >= 1 && gap <= 6 && SAFE.indexOf(a) < 0) s -= 13;
            }
          }
        } else s += 16;
        return s + np * 0.35;
      }

      /* ---------------- le dé ---------------- */
      const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
      function paintDie(n) {
        const d = document.getElementById('ldie'); if (!d) return;
        [...d.children].forEach((e, i) => e.classList.toggle('on', (PIP[n] || []).indexOf(i) >= 0));
      }
      function drawFoot() {
        api.setFoot(`<div class="col" style="width:100%;gap:9px;align-items:center">
          <div class="dice${turn === 0 && !die && !busy ? ' ready' : ''}"><div class="die big" id="ldie">${Array.from({ length: 9 }, (_, i) =>
            `<i class="${(PIP[die || 1] || []).indexOf(i) >= 0 ? 'on' : ''}"></i>`).join('')}</div></div>
          <button class="btn3d" id="rollb" style="width:100%;--c:${COL[turn].f};--cd:${COL[turn].d}"${turn === 0 && !die && !busy ? '' : ' disabled'}>
            ${turn === 0 ? 'LANCER LE DÉ' : COL[turn].n + ' joue…'}</button></div>`);
        const r = document.getElementById('rollb');
        if (r && turn === 0 && !die && !busy) r.onclick = roll;
      }

      async function roll() {
        if (busy || dead) return;
        busy = true; drawFoot(); drawStatus();
        const d = 1 + api.rnd(6);
        await J.roll(document.getElementById('ldie'), d, paintDie);
        if (dead) return;
        die = d;
        if (d === 6) J.banner('6 — tu rejoues', COL[turn].f);
        const ms = legalFor(turn, die);
        if (!ms.length) {
          api.setStatus(`<span class="grow" style="text-align:center">Aucun coup possible avec ${die}.</span>`);
          await api.sleep(650); if (dead) return;
          return pass();
        }
        if (turn === 0) { busy = false; drawStatus(); drawFoot(); highlight(); return; }
        await api.sleep(340); if (dead) return;
        let best = ms[0];
        if (LV === 0) best = api.pick(ms);
        else { let bv = -1e9; ms.forEach((t) => { const v = score(t, die); if (v > bv) { bv = v; best = t; } }); }
        await moveTok(best, die);
        if (dead) return;
        after();
      }

      function pass() {
        if (checkWin()) return;
        turn = (turn + 1) % 4; die = 0; busy = false;
        highlight(); drawStatus(); drawFoot();
        if (turn === 0) J.banner('À TOI', COL[0].f);
        else api.timer(roll, 450);
      }
      function after() {
        if (checkWin()) return;
        if (die === 6) {
          die = 0; busy = false; highlight(); drawStatus(); drawFoot();
          if (turn !== 0) api.timer(roll, 400);
          return;
        }
        pass();
      }
      function checkWin() {
        for (let p = 0; p < 4; p++) {
          if (toks.filter((t) => t.p === p && t.pos >= END).length === 4) {
            dead = true;
            const mine = toks.filter((t) => t.p === 0 && t.pos >= END).length;
            api.end({
              win: p === 0, stars: p === 0 ? 3 : mine >= 3 ? 2 : mine >= 1 ? 1 : 0,
              title: p === 0 ? 'Tu rentres à la maison !' : COL[p].n + ' a gagné',
              text: p === 0 ? 'Tes 4 pions sont arrivés.' : `${mine} pion${mine > 1 ? 's' : ''} sur 4 rentré${mine > 1 ? 's' : ''}.`,
              emoji: p === 0 ? '🏆' : '🎲',
            });
            return true;
          }
        }
        return false;
      }
      function tapTok(t) {
        if (busy || dead || turn !== 0 || !die) return;
        if (t.p !== 0 || !canMove(t, die)) {
          J.s.bad();
          if (J.g) J.g.fromTo(tokEls[t.id], { rotation: -10 }, { rotation: 0, duration: 0.45, ease: 'shiver' });
          return;
        }
        busy = true;
        pulses.forEach(J.kill); pulses = []; gGhost.innerHTML = '';
        toks.forEach((x) => tokEls[x.id].classList.remove('can'));
        drawStatus(); drawFoot();
        moveTok(t, die).then(() => { if (!dead) after(); });
      }

      toks.forEach((t) => place(t, true));
      drawStatus(); drawFoot();
      if (J.g) J.g.fromTo(Object.values(tokEls), { scale: 0, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2.4)', stagger: 0.03 });

      return { destroy() { dead = true; pulses.forEach(J.kill); svg.remove(); } };
    },
  });
})();
