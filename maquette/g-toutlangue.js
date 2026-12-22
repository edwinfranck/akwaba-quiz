/* TOUTLANGUE — le scrabble qui accepte le français, l'anglais et le nouchi sur le même plateau.
   Pas d'accents : le plateau ne connaît que A-Z. Chaque mot validé affiche sa langue.

   L'interface tient en une règle : on PREND une lettre et on la POSE.
   Les jetons sont de vrais éléments qu'on traîne au doigt (GSAP Draggable),
   la case la plus proche s'allume, et le jeton s'y colle tout seul.
   Un jeton posé se reprend de la même façon, ou se renvoie au chevalet. */

(() => {
  const S = 11, CEN = 5;
  const VAL = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10, L: 1, M: 2, N: 1, O: 1,
    P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4, W: 10, X: 10, Y: 10, Z: 10 };
  const BAG = { A: 7, B: 2, C: 2, D: 3, E: 12, F: 2, G: 2, H: 2, I: 6, J: 1, K: 1, L: 4, M: 3, N: 5, O: 5,
    P: 2, Q: 1, R: 5, S: 5, T: 5, U: 5, V: 2, W: 1, X: 1, Y: 1, Z: 1 };

  // primes : un quart, puis miroir
  const Q = { '0,0': 'TW', '0,3': 'DL', '0,5': 'TW', '1,1': 'DW', '1,5': 'TL', '2,2': 'DW', '2,4': 'DL',
    '3,0': 'DL', '3,3': 'DW', '4,2': 'DL', '4,4': 'DW', '5,0': 'TW', '5,1': 'TL' };
  const PREM = {};
  Object.keys(Q).forEach((k) => {
    const [x, y] = k.split(',').map(Number);
    [[x, y], [S - 1 - x, y], [x, S - 1 - y], [S - 1 - x, S - 1 - y],
     [y, x], [S - 1 - y, x], [y, S - 1 - x], [S - 1 - y, S - 1 - x]].forEach(([a, b]) => { PREM[a + ',' + b] = Q[k]; });
  });
  PREM[CEN + ',' + CEN] = 'ST';
  const FILL = { TW: 'c3m', DW: 'c2m', TL: 'c3l', DL: 'c2l', ST: 'cst' };
  const SHORT = { TW: 'M3', DW: 'M2', TL: 'L3', DL: 'L2', ST: '★' };

  Hub.register({
    id: 'toutlangue', name: 'TOUTLANGUE', glyph: '🔤', origin: 'Français · Anglais · Nouchi', color: '#0E6BA8',
    family: 'cartes', players: '1 vs bot', levels: ['Facile', 'Moyen', 'Lettré'],
    sub: 'Le scrabble où le nouchi compte autant que le français.',
    rules: `<b>Le but :</b> marquer plus de points que le bot.
      <ul><li><b>Prends une lettre et pose-la</b> : le jeton suit ton doigt et se colle dans la case.
      Pour le reprendre, traîne-le ailleurs ou renvoie-le au chevalet.</li>
      <li>Trois langues sur le <b>même plateau</b> : français, anglais, <b>nouchi et mots ivoiriens</b>.
      Chaque mot validé affiche sa langue.</li>
      <li>Pas d'accents : <b>ATTIÉKÉ</b> se pose <b>ATTIEKE</b>.</li></ul>`,

    start(stage, api) {
      const LV = api.level;
      let grid = Array.from({ length: S }, () => new Array(S).fill(null)); // lettres confirmées
      let bag = [], rack = [], botRack = [], score = [0, 0], dead = false;
      let placed = [], passes = 0; // placed : [{x,y,L,el}] jetons posés mais pas encore validés

      Object.keys(BAG).forEach((L) => { for (let i = 0; i < BAG[L]; i++) bag.push(L); });
      bag = api.shuffle(bag);
      const fill = (r) => { while (r.length < 7 && bag.length) r.push(bag.pop()); };
      fill(rack); fill(botRack);

      const wrap = document.createElement('div');
      wrap.className = 'sc-stage';
      wrap.innerHTML = `
        <div class="sc-wrap" id="bd"><div class="sc-layer" id="layer"></div></div>
        <div class="sc-word" id="wordc"><b>—</b></div>
        <div class="rack" id="rack"></div>`;
      stage.insertBefore(wrap, stage.firstChild);
      api.top();
      const $ = (i) => document.getElementById(i);
      const bd = $('bd'), layer = $('layer'), rackEl = $('rack');

      const cw = () => bd.clientWidth / S;           // côté d'une case, en pixels
      const occupied = (x, y) => !!grid[y][x] || placed.some((p) => p.x === x && p.y === y);

      /* ---------------- le plateau (cases + lettres confirmées) ---------------- */
      function boardSvg() {
        let s = `<svg class="sc-board" viewBox="0 0 ${S * 10} ${S * 10}">
          <defs><linearGradient id="tlFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#FCF1D8"/><stop offset="1" stop-color="#F0DCB0"/>
          </linearGradient></defs>`;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const p = PREM[x + ',' + y];
          s += `<rect class="cell ${p ? FILL[p] : 'c0'}" x="${x * 10 + .25}" y="${y * 10 + .25}" width="9.5" height="9.5" rx="1.5" data-x="${x}" data-y="${y}"/>`;
          if (p && !grid[y][x]) s += `<text class="mini" font-size="${p === 'ST' ? 5 : 2.7}" x="${x * 10 + 5}" y="${y * 10 + 6.3}">${SHORT[p]}</text>`;
        }
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const g = grid[y][x];
          if (!g) continue;
          s += `<g class="fixed" data-fx="${x},${y}"><rect class="tile-e" x="${x * 10 + .7}" y="${y * 10 + 1.3}" width="8.6" height="8.6" rx="1.6"/>
            <rect class="tile-b" x="${x * 10 + .7}" y="${y * 10 + .7}" width="8.6" height="8.6" rx="1.6"/>
            <text class="lt" font-size="5.6" x="${x * 10 + 5}" y="${y * 10 + 5.4}">${g}</text>
            <text class="vl" font-size="2.6" x="${x * 10 + 8.1}" y="${y * 10 + 8.8}">${VAL[g]}</text></g>`;
        }
        return s + '</svg>';
      }
      function drawBoard() {
        const old = bd.querySelector('svg');
        if (old) old.remove();
        bd.insertAdjacentHTML('afterbegin', boardSvg());
      }
      const cellAt = (x, y) => bd.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);

      /* ---------------- un jeton ---------------- */
      function tileHtml(L) {
        return `<span class="lt">${L}</span><small>${VAL[L]}</small>`;
      }
      function makeTile(L) {
        const t = document.createElement('div');
        t.className = 'sc-tile';
        t.innerHTML = tileHtml(L);
        t.dataset.l = L;
        return t;
      }

      // Les cases qui peuvent accueillir un jeton, plus le chevalet.
      function zones(self) {
        const z = [];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          if (grid[y][x]) continue;
          const taken = placed.find((p) => p.x === x && p.y === y);
          if (taken && taken.el !== self) continue;
          const el = cellAt(x, y);
          if (el) z.push({ el, x, y });
        }
        z.push({ el: rackEl, rack: true });
        return z;
      }

      function arm(tile) {
        if (tile._drag) tile._drag.kill();
        tile._drag = J.drag(tile, {
          snap: 34,
          zones: () => zones(tile),
          onOver: (z) => { if (!z.rack) z.el.classList.add('hot'); else rackEl.classList.add('hot'); },
          onOut: (z) => { if (!z.rack) z.el.classList.remove('hot'); else rackEl.classList.remove('hot'); },
          drop: () => true,
          after: (z) => {
            bd.querySelectorAll('.cell.hot').forEach((c) => c.classList.remove('hot'));
            rackEl.classList.remove('hot');
            if (z.rack) toRack(tile); else toCell(tile, z.x, z.y);
          },
          home: () => { // relâché loin de tout : un jeton du plateau rentre au chevalet
            bd.querySelectorAll('.cell.hot').forEach((c) => c.classList.remove('hot'));
            rackEl.classList.remove('hot');
            if (placed.some((q) => q.el === tile)) api.timer(() => toRack(tile), 10);
          },
        });
      }

      // Pose un jeton sur une case, en pixels.
      function setAt(tile, x, y) {
        const c = cw();
        tile.style.left = (x * c + c * 0.06) + 'px';
        tile.style.top = (y * c + c * 0.06) + 'px';
        tile.style.width = tile.style.height = (c * 0.88) + 'px';
        tile.style.fontSize = (c * 0.52) + 'px';
        if (J.g) J.g.set(tile, { x: 0, y: 0 });
      }

      function toCell(tile, x, y) {
        const was = placed.find((p) => p.el === tile);
        const st = window.Flip ? Flip.getState(tile) : null;
        if (!was) { // il vient du chevalet
          const i = [...rackEl.children].indexOf(tile);
          if (i >= 0) rack.splice(i, 1);
          layer.appendChild(tile);
          tile.classList.add('on-board');
          placed.push({ x, y, L: tile.dataset.l, el: tile });
        } else { was.x = x; was.y = y; }
        setAt(tile, x, y);
        if (st) Flip.from(st, { duration: 0.34, ease: 'back.out(1.8)', absolute: true, onComplete: () => J.refresh(tile) });
        J.refresh(tile);
        J.shine(tile);
        sync();
      }

      function toRack(tile) {
        const i = placed.findIndex((p) => p.el === tile);
        if (i < 0) { // déjà au chevalet : il reprend juste sa place
          if (J.g) J.g.to(tile, { x: 0, y: 0, duration: 0.3, ease: 'back.out(2)' });
          return;
        }
        const st = window.Flip ? Flip.getState(tile) : null;
        placed.splice(i, 1);
        rack.push(tile.dataset.l);
        tile.classList.remove('on-board');
        tile.style.cssText = '';
        rackEl.appendChild(tile);
        if (J.g) J.g.set(tile, { x: 0, y: 0 });
        if (st) Flip.from(st, { duration: 0.36, ease: 'power3.out', absolute: true, onComplete: () => J.refresh(tile) });
        J.refresh(tile);
        J.s.pop();
        sync();
      }

      /* ---------------- rendu des mains ---------------- */
      function drawRack() {
        rackEl.innerHTML = '';
        rack.forEach((L) => { const t = makeTile(L); rackEl.appendChild(t); arm(t); });
        if (!rack.length) rackEl.innerHTML = '<span class="hint">chevalet vide</span>';
      }
      function replaceLayer() {
        layer.innerHTML = '';
        placed.forEach((p) => { layer.appendChild(p.el); setAt(p.el, p.x, p.y); arm(p.el); });
      }

      /* ---------------- état affiché ---------------- */
      function sync() {
        const w = readWord();
        const chip = $('wordc');
        if (!placed.length) { chip.className = 'sc-word'; chip.innerHTML = '<b>—</b><span>pose une lettre</span>'; }
        else if (w.word.length > 1 && w.ok) {
          chip.className = 'sc-word ok';
          chip.innerHTML = `<b>${w.word}</b><span>${DICT.tag(w.word)} · ${w.pts} pts</span>`;
        } else {
          chip.className = 'sc-word ko';
          chip.innerHTML = `<b>${w.word || '?'}</b><span>${w.word.length > 1 ? 'pas au dictionnaire' : 'coup incomplet'}</span>`;
        }
        const ok = $('ok');
        if (ok) ok.disabled = !(placed.length && w.ok);

        api.setStatus(`<span class="who"><span class="pip" style="background:#F77F00"></span>Toi</span><span class="sc" id="sc0">${score[0]}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${bag.length} au sac</span>
          <span class="sc" id="sc1">${score[1]}</span><span class="who">Bot<span class="pip" style="background:#1CB0F6"></span></span>`);
      }
      function drawFoot() {
        api.setFoot(`<div class="row" style="width:100%;gap:6px">
          <button class="btn3d gh sm" id="undo" style="flex:1">TOUT RETIRER</button>
          <button class="btn3d ok" id="ok" style="flex:1.6" disabled>VALIDER</button>
          <button class="btn3d gh sm" id="pass" style="flex:1">PASSER</button></div>`);
        $('undo').onclick = () => { placed.slice().forEach((p) => toRack(p.el)); };
        $('ok').onclick = validate;
        $('pass').onclick = pass;
      }

      /* ---------------- lecture du coup en cours ---------------- */
      // On lit le plateau « confirmé + en cours » comme un seul tout.
      const at = (x, y) => {
        if (x < 0 || y < 0 || x >= S || y >= S) return null;
        const p = placed.find((q) => q.x === x && q.y === y);
        return p ? p.L : grid[y][x];
      };
      function wordAt(x, y, d) {
        const dx = d === 'H' ? 1 : 0, dy = d === 'H' ? 0 : 1;
        let sx = x, sy = y;
        while (at(sx - dx, sy - dy)) { sx -= dx; sy -= dy; }
        const cells = []; let w = '';
        let cx = sx, cy = sy;
        while (at(cx, cy)) { w += at(cx, cy); cells.push({ x: cx, y: cy }); cx += dx; cy += dy; }
        return w ? { w, cells } : null;
      }
      function scoreWord(m) {
        let s = 0, mult = 1;
        m.cells.forEach((c) => {
          const isNew = placed.some((p) => p.x === c.x && p.y === c.y);
          const p = isNew ? PREM[c.x + ',' + c.y] : null;
          let v = VAL[at(c.x, c.y)];
          if (p === 'TL') v *= 3; if (p === 'DL') v *= 2;
          if (p === 'TW') mult *= 3; if (p === 'DW' || p === 'ST') mult *= 2;
          s += v;
        });
        return s * mult;
      }
      function readWord() {
        if (!placed.length) return { word: '', ok: false, pts: 0, cells: [] };
        const xs = placed.map((p) => p.x), ys = placed.map((p) => p.y);
        const horiz = new Set(ys).size === 1, vert = new Set(xs).size === 1;
        if (!horiz && !vert) return { word: '', ok: false, pts: 0, cells: [] };
        const d = placed.length === 1 ? (wordAt(placed[0].x, placed[0].y, 'H').w.length > 1 ? 'H' : 'V')
          : (horiz ? 'H' : 'V');
        const main = wordAt(placed[0].x, placed[0].y, d);
        if (!main) return { word: '', ok: false, pts: 0, cells: [] };
        let ok = main.w.length > 1 && DICT.has(main.w);
        let pts = scoreWord(main);
        const all = main.cells.slice();
        placed.forEach((p) => {
          const c = wordAt(p.x, p.y, d === 'H' ? 'V' : 'H');
          if (c && c.w.length > 1) { if (!DICT.has(c.w)) ok = false; pts += scoreWord(c); all.push(...c.cells); }
        });
        // contiguïté : tous les jetons posés doivent être sur la ligne du mot
        const inLine = main.cells.filter((c) => placed.some((p) => p.x === c.x && p.y === c.y)).length;
        if (inLine !== placed.length) ok = false;
        if (placed.length === 7) pts += 35;
        const first = !grid.some((row) => row.some((v) => v));
        if (first) { if (!placed.some((p) => p.x === CEN && p.y === CEN)) ok = false; }
        else {
          const touches = placed.some((p) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .some(([dx, dy]) => grid[p.y + dy] && grid[p.y + dy][p.x + dx]));
          if (!touches) ok = false;
        }
        return { word: main.w, ok, pts, cells: all };
      }

      /* ---------------- valider ---------------- */
      function validate() {
        const w = readWord();
        if (!placed.length || !w.ok) {
          J.s.bad(); J.shake(bd, 0.6);
          placed.forEach((p) => J.g && J.g.fromTo(p.el, { rotation: -6 }, { rotation: 0, duration: 0.5, ease: 'shiver' }));
          return;
        }
        // les jetons passent du calque au plateau : ils deviennent du décor
        const tiles = placed.map((p) => p.el);
        placed.forEach((p) => { grid[p.y][p.x] = p.L; });
        const pts = w.pts, from = tiles[Math.floor(tiles.length / 2)];
        placed = []; passes = 0;

        J.s.ok();
        if (J.g) J.g.timeline()
          .to(tiles, { scale: 1.16, duration: 0.11, stagger: 0.05, ease: 'power2.out' })
          .to(tiles, { scale: 1, duration: 0.22, stagger: 0.05, ease: 'back.out(3)' }, '>-.12');
        tiles.forEach((t, i) => api.timer(() => J.burstEl(t, {
          n: 10, spread: Math.PI * 2, speed: [120, 300], grav: 700, size: [4, 8], life: [0.4, 0.8],
          colors: ['#FFC800', '#00A86B', '#fff'],
        }), 90 + i * 50));

        api.timer(() => {
          tiles.forEach((t) => t.remove());
          drawBoard();
          const before = score[0];
          score[0] += pts;
          fill(rack); drawRack(); sync();
          const scEl = document.getElementById('sc0');
          if (scEl) J.count(scEl, before, score[0], 0.7);
          J.floatEl(stage, from, '+' + pts, '#00A86B', 34);
          J.punch(bd, 1.06);
          if (J.g) J.g.fromTo(rackEl.children, { y: 26, opacity: 0, scale: 0.6 },
            { y: 0, opacity: 1, scale: 1, duration: 0.42, ease: 'back.out(2)', stagger: 0.05, clearProps: 'transform,opacity' });
          J.banner(w.word, '#00A86B', DICT.tag(w.word) + ' · ' + pts + ' points');
          api.timer(botTurn, 1000);
        }, 420 + tiles.length * 50);
      }

      function pass() {
        passes++;
        placed.slice().forEach((p) => toRack(p.el));
        J.s.tap();
        if (bag.length >= 7) { bag.push(...rack.splice(0, rack.length)); bag = api.shuffle(bag); fill(rack); drawRack(); }
        sync();
        if (passes >= 4) return finish();
        api.timer(botTurn, 700);
      }

      /* ---------------- le bot cherche un mot ---------------- */
      function findMove(r) {
        // On ne garde que ce que le chevalet peut réellement écrire (plus une
        // lettre déjà posée que le mot vient croiser). Sans ça, le bot
        // essaierait les 285 000 mots du dictionnaire sur chaque ancre.
        const words = DICT.makeable(r, 8, 1);
        const anchors = [];
        let empty = true;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (grid[y][x]) { anchors.push({ x, y, L: grid[y][x] }); empty = false; }
        const cands = [];
        const canMake = (need) => {
          const pool = r.slice();
          for (const L of need) { const i = pool.indexOf(L); if (i < 0) return false; pool.splice(i, 1); }
          return true;
        };
        const tryPlace = (w, sx, sy, d) => {
          const dx = d === 'H' ? 1 : 0, dy = d === 'H' ? 0 : 1;
          const ex = sx + dx * (w.length - 1), ey = sy + dy * (w.length - 1);
          if (sx < 0 || sy < 0 || ex >= S || ey >= S) return null;
          const bx = sx - dx, by = sy - dy;
          if (bx >= 0 && by >= 0 && grid[by][bx]) return null;
          const ax = ex + dx, ay = ey + dy;
          if (ax < S && ay < S && grid[ay][ax]) return null;
          const need = [], cells = [];
          let touch = false;
          for (let i = 0; i < w.length; i++) {
            const x = sx + dx * i, y = sy + dy * i, g = grid[y][x];
            if (g) { if (g !== w[i]) return null; touch = true; continue; }
            need.push(w[i]); cells.push({ x, y, L: w[i] });
            const px = d === 'H' ? 0 : 1, py = d === 'H' ? 1 : 0;
            if (y - py >= 0 && x - px >= 0 && grid[y - py][x - px]) return null;
            if (y + py < S && x + px < S && grid[y + py][x + px]) return null;
          }
          if (!cells.length) return null;
          if (!empty && !touch) return null;
          if (empty && !cells.some((c) => c.x === CEN && c.y === CEN)) return null;
          if (!canMake(need)) return null;
          let s = 0, mult = 1;
          for (let i = 0; i < w.length; i++) {
            const x = sx + dx * i, y = sy + dy * i;
            const isNew = cells.some((c) => c.x === x && c.y === y);
            const p = isNew ? PREM[x + ',' + y] : null;
            let v = VAL[w[i]];
            if (p === 'TL') v *= 3; if (p === 'DL') v *= 2;
            if (p === 'TW') mult *= 3; if (p === 'DW' || p === 'ST') mult *= 2;
            s += v;
          }
          s *= mult;
          if (cells.length === 7) s += 35;
          return { w, cells, pts: s };
        };
        if (empty) {
          words.forEach((w) => { for (let i = 0; i < w.length; i++) { const m = tryPlace(w, CEN - i, CEN, 'H'); if (m) cands.push(m); } });
        } else {
          anchors.forEach((a) => {
            words.forEach((w) => {
              for (let i = 0; i < w.length; i++) {
                if (w[i] !== a.L) continue;
                const h = tryPlace(w, a.x - i, a.y, 'H'); if (h) cands.push(h);
                const v = tryPlace(w, a.x, a.y - i, 'V'); if (v) cands.push(v);
              }
            });
          });
        }
        if (!cands.length) return null;
        cands.sort((x, y) => y.pts - x.pts);
        const slice = LV === 0 ? cands.slice(Math.floor(cands.length * 0.6))
          : LV === 1 ? cands.slice(0, Math.max(1, Math.floor(cands.length * 0.35))) : cands.slice(0, 3);
        return api.pick(slice) || cands[0];
      }

      function botTurn() {
        if (dead) return;
        api.thinking(true);
        api.timer(() => {
          if (dead) return;
          api.thinking(false);
          const mv = findMove(botRack);
          if (!mv) {
            passes++;
            J.banner('Le bot passe', '#1CB0F6');
            if (passes >= 4) return finish();
            sync(); return;
          }
          // le bot pose ses lettres une par une, on le voit faire
          mv.cells.forEach((c, i) => api.timer(() => {
            if (dead) return;
            grid[c.y][c.x] = c.L;
            const k = botRack.indexOf(c.L); if (k >= 0) botRack.splice(k, 1);
            drawBoard();
            const g = bd.querySelector(`.fixed[data-fx="${c.x},${c.y}"]`);
            if (g && J.g) J.g.fromTo(g, { scale: 0.2, transformOrigin: `${c.x * 10 + 5}px ${c.y * 10 + 5}px`, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2.4)' });
            J.s.card();
          }, 140 * i));

          api.timer(() => {
            if (dead) return;
            const before = score[1];
            score[1] += mv.pts;
            fill(botRack); passes = 0;
            sync();
            const scEl = document.getElementById('sc1');
            if (scEl) J.count(scEl, before, score[1], 0.7);
            J.banner(mv.w, '#1CB0F6', 'le bot · ' + DICT.tag(mv.w) + ' · ' + mv.pts + ' pts');
            if (!bag.length && !botRack.length) api.timer(finish, 900);
          }, 140 * mv.cells.length + 260);
        }, 620);
      }

      function finish() {
        if (dead) return;
        dead = true;
        const win = score[0] > score[1];
        api.end({
          win, score: score[0], scoreLabel: 'points',
          stars: score[0] >= score[1] * 2 ? 3 : win ? 2 : score[0] > score[1] * 0.6 ? 1 : 0,
          title: win ? 'Tu as plus de points !' : 'Le bot a plus de points',
          text: `${score[0]} — ${score[1]}`, emoji: win ? '🏆' : '🔤',
        });
      }

      /* ---------------- démarrage ---------------- */
      drawBoard(); drawRack(); drawFoot(); sync();
      if (J.g) J.g.fromTo(bd.querySelectorAll('.cell'), { opacity: 0, scale: 0.4 },
        { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)', stagger: { amount: 0.5, grid: [S, S], from: 'center' }, clearProps: 'transform,opacity' });
      if (J.g) J.g.fromTo(rackEl.children, { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: 'back.out(2)', stagger: 0.05, delay: 0.35, clearProps: 'transform,opacity' });

      const onResize = () => { placed.forEach((p) => setAt(p.el, p.x, p.y)); };
      addEventListener('resize', onResize);

      return { destroy() { dead = true; removeEventListener('resize', onResize); wrap.remove(); } };
    },
  });
})();
