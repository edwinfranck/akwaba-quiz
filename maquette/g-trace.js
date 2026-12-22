/* FAMILLE PLATEAUX TRACÉS — un seul moteur, trois jeux.
   Achi (Ghana), Shisima (Kenya), Dara (Nigéria/Niger).
   Tous : on pose ses pions, puis on les glisse le long des traits. Ce qui change, c'est
   le dessin du plateau, le nombre de pions et ce que rapporte un alignement. */

(() => {
  // ---------- fabriques de plateaux ----------
  function gridBoard(cols, rows, step = 20) {
    const nodes = [], links = [];
    const id = (x, y) => y * cols + x;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) nodes.push({ id: id(x, y), x: x * step, y: y * step });
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (x + 1 < cols) links.push([id(x, y), id(x + 1, y)]);
      if (y + 1 < rows) links.push([id(x, y), id(x, y + 1)]);
    }
    const mills = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x + 2 < cols; x++) mills.push([id(x, y), id(x + 1, y), id(x + 2, y)]);
    for (let x = 0; x < cols; x++) for (let y = 0; y + 2 < rows; y++) mills.push([id(x, y), id(x, y + 1), id(x, y + 2)]);
    // les suites de 4 et plus sont interdites : on les liste pour les refuser
    const runs = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x + 3 < cols; x++) runs.push([id(x, y), id(x + 1, y), id(x + 2, y), id(x + 3, y)]);
    for (let x = 0; x < cols; x++) for (let y = 0; y + 3 < rows; y++) runs.push([id(x, y), id(x, y + 1), id(x, y + 2), id(x, y + 3)]);
    return { nodes, links, mills, runs, w: (cols - 1) * step, h: (rows - 1) * step };
  }

  function achiBoard() {
    const s = 34, nodes = [], links = [];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) nodes.push({ id: y * 3 + x, x: x * s, y: y * s });
    const L = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8], [0, 4], [4, 8], [2, 4], [4, 6]];
    const mills = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    return { nodes, links: L, mills, runs: [], w: 2 * s, h: 2 * s };
  }

  function shisimaBoard() {
    const R = 36, nodes = [{ id: 8, x: R, y: R }], links = [], mills = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      nodes.push({ id: i, x: R + Math.cos(a) * R, y: R + Math.sin(a) * R });
    }
    nodes.sort((a, b) => a.id - b.id);
    for (let i = 0; i < 8; i++) { links.push([i, (i + 1) % 8]); links.push([i, 8]); }
    for (let i = 0; i < 4; i++) mills.push([i, 8, i + 4]);
    return { nodes, links, mills, runs: [], w: R * 2, h: R * 2 };
  }

  // ---------- moteur commun ----------
  function engine(cfg) {
    const n = cfg.nodes.length;
    const adj = {}; cfg.nodes.forEach((x) => { adj[x.id] = []; });
    cfg.links.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });

    const millsOf = {};
    cfg.nodes.forEach((x) => { millsOf[x.id] = []; });
    cfg.mills.forEach((m) => m.forEach((i) => millsOf[i].push(m)));

    function inMill(pos, i, p) { return millsOf[i].some((m) => m.every((k) => pos[k] === p)); }
    function newMills(pos, i, p) { return millsOf[i].filter((m) => m.every((k) => pos[k] === p)); }
    function breaksRun(pos, i, p) {
      if (!cfg.runs || !cfg.runs.length) return false;
      return cfg.runs.some((r) => r.indexOf(i) >= 0 && r.every((k) => pos[k] === p));
    }
    function count(pos, p) { let c = 0; for (let i = 0; i < n; i++) if (pos[i] === p) c++; return c; }

    function moves(st, p) {
      const out = [];
      if (st.hand[p - 1] > 0) {
        for (let i = 0; i < n; i++) if (!st.pos[i]) {
          if (cfg.noMillOnPlace) {
            const t = st.pos.slice(); t[i] = p;
            if (newMills(t, i, p).length) continue;
          }
          out.push({ to: i });
        }
        return out;
      }
      const c = count(st.pos, p);
      const fly = cfg.fly && c <= cfg.fly;
      for (let i = 0; i < n; i++) {
        if (st.pos[i] !== p) continue;
        const dests = fly ? cfg.nodes.map((x) => x.id).filter((k) => !st.pos[k]) : adj[i].filter((k) => !st.pos[k]);
        dests.forEach((d) => {
          const t = st.pos.slice(); t[i] = 0; t[d] = p;
          if (breaksRun(t, d, p)) return;
          out.push({ from: i, to: d });
        });
      }
      return out;
    }

    function targets(st, p) {
      const o = 3 - p, all = [];
      for (let i = 0; i < n; i++) if (st.pos[i] === o) all.push(i);
      const free = all.filter((i) => !inMill(st.pos, i, o));
      return free.length ? free : all;
    }

    function apply(st, p, mv, removeAt) {
      const pos = st.pos.slice(), hand = st.hand.slice();
      if (mv.from != null) pos[mv.from] = 0; else hand[p - 1]--;
      pos[mv.to] = p;
      const got = newMills(pos, mv.to, p);
      let mill = got.length > 0;
      if (mill && cfg.millRemoves && removeAt != null) pos[removeAt] = 0;
      return { st: { pos, hand }, mill, line: got[0] };
    }

    function winner(st, toPlay) {
      if (cfg.winOnAlign) {
        for (const p of [1, 2]) if (cfg.mills.some((m) => m.every((k) => st.pos[k] === p))) return p;
      }
      if (cfg.millRemoves) {
        for (const p of [1, 2]) {
          const c = count(st.pos, p) + st.hand[p - 1];
          if (c < cfg.loseBelow) return 3 - p;
        }
      }
      if (!moves(st, toPlay).length) return cfg.stuckLoses ? 3 - toPlay : 0;
      return 0;
    }

    function evalFor(st, p) {
      const o = 3 - p;
      let s = (count(st.pos, p) - count(st.pos, o)) * 14;
      s += (moves(st, p).length - moves(st, o).length) * 0.6;
      cfg.mills.forEach((m) => {
        const a = m.filter((k) => st.pos[k] === p).length, b = m.filter((k) => st.pos[k] === o).length;
        if (b === 0 && a === 2) s += 5; if (b === 0 && a === 3) s += 9;
        if (a === 0 && b === 2) s -= 6; if (a === 0 && b === 3) s -= 11;
      });
      if (cfg.winOnAlign) {
        cfg.mills.forEach((m) => {
          const a = m.filter((k) => st.pos[k] === p).length, e = m.filter((k) => !st.pos[k]).length;
          if (a === 2 && e === 1) s += 22;
          const b = m.filter((k) => st.pos[k] === o).length;
          if (b === 2 && e === 1) s -= 26;
        });
      }
      return s;
    }

    function search(st, p, d, a, b) {
      const w = winner(st, p);
      if (w === p) return 9000 + d; if (w) return -9000 - d;
      if (d <= 0) return evalFor(st, p);
      const ms = moves(st, p);
      if (!ms.length) return cfg.stuckLoses ? -9000 : evalFor(st, p);
      let best = -1e9;
      for (const mv of ms) {
        const r = apply(st, p, mv, null);
        let ns = r.st;
        if (r.mill && cfg.millRemoves) {
          const t = targets({ pos: r.st.pos, hand: r.st.hand }, p);
          if (t.length) { const pos2 = r.st.pos.slice(); pos2[t[0]] = 0; ns = { pos: pos2, hand: r.st.hand }; }
        }
        const v = -search(ns, 3 - p, d - 1, -b, -a);
        if (v > best) best = v;
        if (best > a) a = best;
        if (a >= b) break;
      }
      return best;
    }

    function bestMove(st, p, depth) {
      const ms = moves(st, p);
      if (!ms.length) return null;
      if (depth <= 0) return ms[Math.floor(Math.random() * ms.length)];
      let bm = ms[0], bv = -1e9;
      const shuffled = ms.slice().sort(() => Math.random() - 0.5);
      for (const mv of shuffled) {
        const r = apply(st, p, mv, null);
        let ns = r.st, bonus = 0;
        if (r.mill && cfg.millRemoves) {
          const t = targets({ pos: r.st.pos, hand: r.st.hand }, p);
          if (t.length) { const pos2 = r.st.pos.slice(); pos2[t[0]] = 0; ns = { pos: pos2, hand: r.st.hand }; bonus = 6; }
        }
        const v = -search(ns, 3 - p, depth - 1, -1e9, 1e9) + bonus;
        if (v > bv) { bv = v; bm = mv; }
      }
      return bm;
    }

    return { adj, moves, apply, winner, bestMove, targets, inMill, count, newMills };
  }

  // ---------- enveloppe de jeu ----------
  function make(cfg, meta) {
    Hub.register(Object.assign({
      family: 'plateaux', color: '#1CB0F6', players: '1 vs bot',
      levels: ['Facile', 'Moyen', 'Difficile'],
      start(stage, api) {
        const E = engine(cfg);
        const DEPTH = [0, 2, 4][api.level];
        let st = { pos: new Array(cfg.nodes.length).fill(0), hand: [cfg.pieces, cfg.pieces] };
        (cfg.setup || []).forEach(([i, p]) => { st.pos[i] = p; st.hand[p - 1]--; });
        let turn = 1, sel = null, removing = false, busy = false, dead = false;
        const ids = {}; let nextId = 1;

        const b = Board.graph(stage, { nodes: cfg.nodes, links: cfg.links, w: cfg.w, h: cfg.h, r: cfg.r || 5.5, pr: cfg.pr || 6.4, bg: cfg.bg !== false });

        function pieces() {
          const out = [];
          for (let i = 0; i < st.pos.length; i++) {
            if (!st.pos[i]) continue;
            if (!ids[i]) ids[i] = 'p' + (nextId++);
            out.push({ id: ids[i], node: i, owner: st.pos[i], sel: sel === i, r: cfg.pr || 6.4 });
          }
          return out;
        }
        function reindex(from, to) { ids[to] = ids[from] || ('p' + (nextId++)); delete ids[from]; }

        function draw(msg) {
          b.setPieces(pieces());
          let hot = [];
          if (!busy && turn === 1) {
            if (removing) hot = E.targets(st, 1);
            else if (st.hand[0] > 0) hot = E.moves(st, 1).map((m) => m.to);
            else if (sel != null) hot = E.moves(st, 1).filter((m) => m.from === sel).map((m) => m.to);
          }
          b.hot(hot.map(String).concat(hot));
          b.ghosts(st.hand[0] > 0 && turn === 1 && !removing && !busy ? [] : []);
          const left = cfg.millRemoves
            ? `<span class="sc">${E.count(st.pos, 1) + st.hand[0]}</span>` : `<span class="sc">${st.hand[0]}</span>`;
          const right = cfg.millRemoves
            ? `<span class="sc">${E.count(st.pos, 2) + st.hand[1]}</span>` : `<span class="sc">${st.hand[1]}</span>`;
          api.setStatus(`<span class="who"><span class="pip" style="background:#F77F00"></span>Toi</span>${left}
            <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${msg || (turn === 1 ? (removing ? 'Mange un pion !' : st.hand[0] > 0 ? 'Pose un pion' : 'Déplace un pion') : 'Le bot joue…')}</span>
            ${right}<span class="who">Bot<span class="pip" style="background:#1CB0F6"></span></span>`);
        }

        function endIf() {
          const w = E.winner(st, turn);
          if (!w) return false;
          api.timer(() => api.end({ win: w === 1, stars: w === 1 ? 3 : 0,
            title: w === 1 ? 'Tu l\'as eu !' : 'Le bot t\'a eu',
            text: cfg.winOnAlign ? 'Alignement décisif.' : 'Plus assez de pions pour continuer.', emoji: w === 1 ? '🏆' : '🤖' }), 1500);
          return true;
        }

        function afterMove(p, r) {
          if (r.line) b.mark(r.line);
          else b.mark(null);
          if (r.mill && cfg.millRemoves) {
            J.s.zap(); J.buzz(14);
            const t = E.targets(st, p);
            if (!t.length) { next(p); return; }
            if (p === 1) { removing = true; busy = false; draw('Mange un pion du bot'); return; }
            const victim = pickVictim(t);
            st.pos[victim] = 0; delete ids[victim];
            draw(); api.timer(() => next(p), 320); return;
          }
          if (r.mill && cfg.winOnAlign) { draw(); endIf(); return; }
          next(p);
        }
        function pickVictim(t) {
          if (api.level === 0) return api.pick(t);
          let best = t[0], bv = -1e9;
          t.forEach((i) => {
            const pos = st.pos.slice(); pos[i] = 0;
            const v = -0; let s = 0;
            cfg.mills.forEach((m) => { if (m.indexOf(i) >= 0) { const a = m.filter((k) => st.pos[k] === 1).length; if (a === 2) s += 7; } });
            s += E.adj[i].filter((k) => !st.pos[k]).length * 0.4;
            if (s > bv) { bv = s; best = i; }
          });
          return best;
        }

        function next(p) {
          sel = null; busy = false;
          if (endIf()) return;
          turn = 3 - p;
          draw();
          if (endIf()) return;
          if (turn === 2) botTurn();
        }

        async function botTurn() {
          busy = true; api.thinking(true);
          await api.sleep(360);
          if (dead) return;
          const mv = E.bestMove(st, 2, DEPTH);
          api.thinking(false);
          if (!mv) { api.end({ win: true, stars: 3, title: 'Le bot est bloqué', text: 'Plus aucun coup possible pour lui.' }); return; }
          play(2, mv);
        }

        function play(p, mv) {
          if (mv.from != null) reindex(mv.from, mv.to);
          const r = E.apply(st, p, mv, null);
          st = r.st;
          Sfx.pop();
          draw();
          api.timer(() => afterMove(p, r), 260);
        }

        b.onTap((raw) => {
          const i = +raw;
          if (busy || turn !== 1 || dead) return;
          if (removing) {
            if (E.targets(st, 1).indexOf(i) < 0) { Sfx.wrong(); return; }
            st.pos[i] = 0; delete ids[i]; J.s.zap(); J.buzz(18);
            removing = false; draw();
            api.timer(() => next(1), 300);
            return;
          }
          const ms = E.moves(st, 1);
          if (st.hand[0] > 0) {
            const mv = ms.find((m) => m.to === i);
            if (!mv) { J.s.bad(); J.shake(b.svg, .5); return; }
            busy = true; play(1, mv); return;
          }
          if (st.pos[i] === 1) { sel = sel === i ? null : i; Sfx.tap(); draw(); return; }
          if (sel != null) {
            const mv = ms.find((m) => m.from === sel && m.to === i);
            if (!mv) { Sfx.wrong(); return; }
            busy = true; play(1, mv); return;
          }
          Sfx.wrong();
        });

        api.setFoot(`<p class="hint">${cfg.hint}</p>`);
        draw();
        return { destroy() { dead = true; b.destroy(); } };
      },
    }, meta));
  }

  // ---------- les quatre jeux ----------
  const achi = achiBoard();
  make({ ...achi, pieces: 4, winOnAlign: true, millRemoves: false, stuckLoses: true, r: 6, pr: 8,
    hint: 'Pose tes 4 pions, puis fais-les glisser le long des traits. Trois alignés et c\'est gagné.' },
    { id: 'achi', name: 'ACHI', glyph: '⭕', origin: 'Ghana', color: '#E63946',
      sub: 'Le morpion qui ne finit jamais en match nul.',
      rules: `<b>Le but :</b> aligner 3 pions.
        <ul><li>Chacun pose ses <b>4 pions</b> à tour de rôle sur les 9 points.</li>
        <li>Ensuite, on ne pose plus : on <b>glisse</b> un pion vers le point vide voisin, le long d'un trait.</li>
        <li>Le premier qui aligne 3 pions gagne.</li></ul>
        <p style="margin-top:8px;color:var(--mut);font-size:12.5px">Parties de 30 secondes. Candidat idéal pour un format « vite fait » dans le hub.</p>` });

  const shi = shisimaBoard();
  make({ ...shi, pieces: 0, setup: [[0, 1], [1, 1], [2, 1], [4, 2], [5, 2], [6, 2]], winOnAlign: true, millRemoves: false,
    stuckLoses: true, r: 6, pr: 8, bg: false,
    hint: 'Glisse un pion vers un point vide voisin. Pour gagner, il faut passer par le centre.' },
    { id: 'shisima', name: 'SHISIMA', glyph: '💧', origin: 'Kenya', color: '#0E9594',
      sub: 'Une mare, huit berges, et le centre qui décide tout.',
      rules: `<b>Le but :</b> aligner tes 3 pions en passant par le <b>centre</b>.
        <ul><li>Shisima veut dire « étendue d'eau ». Les pions sont des poissons.</li>
        <li>Pas de phase de pose : tout le monde démarre placé.</li>
        <li>Un pion glisse vers un point vide voisin, y compris le centre.</li></ul>
        <p style="margin-top:8px;color:var(--mut);font-size:12.5px">Le plateau le plus beau du lot, et le plus court à coder. Très bon pour un tutoriel.</p>` });

  const dara = gridBoard(6, 5, 18);
  make({ ...dara, pieces: 12, millRemoves: true, noMillOnPlace: true, loseBelow: 3, stuckLoses: true, r: 4.4, pr: 6.2,
    hint: 'Pose tes 12 pions sans aligner, puis déplace. Chaque alignement de 3 te fait manger un pion du bot.' },
    { id: 'dara', name: 'DARA', glyph: '🏜️', origin: 'Nigéria / Niger', color: '#8C5A2B',
      sub: 'Aligner trois pour manger. Joué dans le sable.',
      rules: `<b>Le but :</b> réduire l'adversaire à moins de 3 pions.
        <ul><li><b>Phase 1 :</b> chacun pose ses 12 pions. Interdit d'aligner 3 pendant cette phase.</li>
        <li><b>Phase 2 :</b> on déplace un pion d'une case, en ligne droite.</li>
        <li>Chaque fois que tu formes un alignement de <b>exactement 3</b>, tu manges un pion adverse.</li>
        <li>Les alignements de 4 sont interdits.</li></ul>` });

})();
