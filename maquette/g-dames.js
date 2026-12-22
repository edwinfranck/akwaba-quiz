/* DAMES — règles internationales 10x10, prise obligatoire et maximale, dames volantes.
   C'est la version jouée en Afrique de l'Ouest (le Sénégal a produit des champions du monde). */

(() => {
  const S = 10, N = S * S;
  const idx = (x, y) => y * S + x;
  const XX = (i) => i % S, YY = (i) => Math.floor(i / S);
  const own = (v) => (v === 1 || v === 3 ? 1 : v === 2 || v === 4 ? 2 : 0);
  const king = (v) => v >= 3;
  const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const inB = (x, y) => x >= 0 && y >= 0 && x < S && y < S;

  function startPos() {
    const b = new Array(N).fill(0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if ((x + y) % 2 !== 1) continue;
      if (y < 4) b[idx(x, y)] = 2;
      if (y > S - 5) b[idx(x, y)] = 1;
    }
    return b;
  }

  /* --- génération des prises : séquences maximales --- */
  function capturesFrom(b, i, caught, path) {
    const v = b[i], p = own(v), out = [];
    const dirs = D;
    for (const [dx, dy] of dirs) {
      if (!king(v)) {
        const mx = XX(i) + dx, my = YY(i) + dy, lx = XX(i) + dx * 2, ly = YY(i) + dy * 2;
        if (!inB(lx, ly)) continue;
        const m = idx(mx, my), l = idx(lx, ly);
        if (own(b[m]) !== 3 - p || caught.indexOf(m) >= 0 || b[l] !== 0) continue;
        const nb = b.slice(); nb[i] = 0; nb[l] = v;
        const deeper = capturesFrom(nb, l, caught.concat(m), path.concat(l));
        if (deeper.length) out.push(...deeper);
        else out.push({ steps: path.concat(l), caught: caught.concat(m) });
      } else {
        let x = XX(i) + dx, y = YY(i) + dy, found = -1;
        while (inB(x, y)) {
          const k = idx(x, y);
          if (b[k] !== 0) {
            if (own(b[k]) === p || caught.indexOf(k) >= 0) break;
            found = k; x += dx; y += dy; break;
          }
          x += dx; y += dy;
        }
        if (found < 0) continue;
        while (inB(x, y)) {
          const k = idx(x, y);
          if (b[k] !== 0 || caught.indexOf(k) >= 0) break;
          const nb = b.slice(); nb[i] = 0; nb[k] = v;
          const deeper = capturesFrom(nb, k, caught.concat(found), path.concat(k));
          if (deeper.length) out.push(...deeper);
          else out.push({ steps: path.concat(k), caught: caught.concat(found) });
          x += dx; y += dy;
        }
      }
    }
    return out;
  }

  function legal(b, p) {
    let caps = [];
    for (let i = 0; i < N; i++) if (own(b[i]) === p) {
      const c = capturesFrom(b, i, [], []);
      c.forEach((s) => caps.push({ from: i, ...s }));
    }
    if (caps.length) {
      const max = Math.max(...caps.map((c) => c.caught.length));
      return caps.filter((c) => c.caught.length === max);
    }
    const out = [];
    for (let i = 0; i < N; i++) {
      if (own(b[i]) !== p) continue;
      const v = b[i];
      for (const [dx, dy] of D) {
        if (!king(v) && ((p === 1 && dy > 0) || (p === 2 && dy < 0))) continue;
        if (!king(v)) {
          const x = XX(i) + dx, y = YY(i) + dy;
          if (inB(x, y) && b[idx(x, y)] === 0) out.push({ from: i, steps: [idx(x, y)], caught: [] });
        } else {
          let x = XX(i) + dx, y = YY(i) + dy;
          while (inB(x, y) && b[idx(x, y)] === 0) { out.push({ from: i, steps: [idx(x, y)], caught: [] }); x += dx; y += dy; }
        }
      }
    }
    return out;
  }

  function doMove(b, mv) {
    const nb = b.slice();
    let v = nb[mv.from]; nb[mv.from] = 0;
    mv.caught.forEach((c) => { nb[c] = 0; });
    const end = mv.steps[mv.steps.length - 1];
    const p = own(v);
    if (!king(v) && ((p === 1 && YY(end) === 0) || (p === 2 && YY(end) === S - 1))) v = p === 1 ? 3 : 4;
    nb[end] = v;
    return nb;
  }

  function evalB(b, p) {
    let s = 0;
    for (let i = 0; i < N; i++) {
      const v = b[i]; if (!v) continue;
      const o = own(v), sign = o === p ? 1 : -1;
      s += sign * (king(v) ? 34 : 10);
      if (!king(v)) {
        const adv = o === 1 ? (S - 1 - YY(i)) : YY(i);
        s += sign * adv * 0.45;
      }
      const cx = Math.abs(XX(i) - 4.5);
      s += sign * (4.5 - cx) * 0.12;
    }
    return s;
  }

  function search(b, p, d, a, bb) {
    const ms = legal(b, p);
    if (!ms.length) return -9000 - d;
    if (d <= 0) return evalB(b, p);
    let best = -1e9;
    for (const mv of ms) {
      const v = -search(doMove(b, mv), 3 - p, d - 1, -bb, -a);
      if (v > best) best = v;
      if (best > a) a = best;
      if (a >= bb) break;
    }
    return best;
  }
  function bestMove(b, p, depth) {
    const ms = legal(b, p);
    if (!ms.length) return null;
    if (depth <= 0) return ms[Math.floor(Math.random() * ms.length)];
    let bm = ms[0], bv = -1e9;
    for (const mv of ms.slice().sort(() => Math.random() - 0.5)) {
      const v = -search(doMove(b, mv), 3 - p, depth - 1, -1e9, 1e9);
      if (v > bv) { bv = v; bm = mv; }
    }
    return bm;
  }

  Hub.register({
    id: 'dames', name: 'DAMES', glyph: '⚫', origin: 'Afrique de l\'Ouest', color: '#2F3E4E',
    family: 'damier', players: '1 vs bot', levels: ['Facile', 'Moyen', 'Difficile'],
    sub: 'Internationales 10×10, prise obligatoire. Le poids lourd.',
    rules: `<b>Le but :</b> prendre ou bloquer tous les pions adverses.
      <ul><li>Plateau <b>10×10</b>, 20 pions chacun. C'est la version internationale, celle des championnats.</li>
      <li>Le pion avance en diagonale, mais il <b>prend dans les quatre sens</b>.</li>
      <li>La prise est <b>obligatoire</b>, et il faut prendre le <b>maximum</b> de pions possible.</li>
      <li>Arrivé au bout, le pion devient une <b>dame</b> : elle glisse et prend à distance.</li></ul>`,
    start(stage, api) {
      const DEPTH = [1, 3, 4][api.level];
      let b = startPos(), turn = 1, dead = false, busy = false;
      let sel = null, seqs = [], prefix = [];
      const ids = {}; let nid = 1;
      const bd = Board.grid(stage, S);

      const key = (i) => { if (!ids[i]) ids[i] = 'd' + (nid++); return ids[i]; };
      function pieces() {
        const out = [];
        for (let i = 0; i < N; i++) if (b[i]) out.push({ id: key(i), x: XX(i), y: YY(i), owner: own(b[i]), king: king(b[i]), sel: sel === i });
        return out;
      }
      function cnt(p) { let m = 0, k = 0; for (let i = 0; i < N; i++) if (own(b[i]) === p) (king(b[i]) ? k++ : m++); return m + k; }
      function draw(msg) {
        bd.setPieces(pieces());
        const cells = [];
        if (sel != null) cells.push({ x: XX(sel), y: YY(sel), cls: 'from' });
        nextDests().forEach((i) => cells.push({ x: XX(i), y: YY(i), cls: 'hot' }));
        bd.hot(cells);
        const forced = turn === 1 && legal(b, 1).some((m) => m.caught.length);
        api.setStatus(`<span class="who"><span class="pip" style="background:#F9F0DC"></span>Toi</span><span class="sc">${cnt(1)}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${msg || (turn === 1 ? (forced ? 'Prise obligatoire !' : 'À toi') : 'Le bot calcule…')}</span>
          <span class="sc">${cnt(2)}</span><span class="who">Bot<span class="pip" style="background:#2B2B2B"></span></span>`);
      }
      function nextDests() {
        if (sel == null) return [];
        const k = prefix.length;
        const s = seqs.filter((q) => prefix.every((v, i) => q.steps[i] === v));
        return [...new Set(s.filter((q) => q.steps.length > k).map((q) => q.steps[k]))];
      }

      function finish(win) {
        api.end({ win, stars: win ? (cnt(1) >= 8 ? 3 : cnt(1) >= 4 ? 2 : 1) : 0,
          title: win ? 'Tu as tout raflé !' : 'Le bot t\'a raflé',
          text: `${cnt(1)} pions contre ${cnt(2)}.`, emoji: win ? '🏆' : '⚫' });
      }
      function next(p) {
        sel = null; seqs = []; prefix = []; busy = false;
        turn = 3 - p;
        if (!legal(b, turn).length) { api.timer(() => finish(turn === 2), 400); return; }
        draw();
        if (turn === 2) bot();
      }
      async function bot() {
        busy = true; api.thinking(true);
        await api.sleep(260);
        if (dead) return;
        const mv = bestMove(b, 2, DEPTH);
        api.thinking(false);
        if (!mv) { finish(true); return; }
        await animate(mv, 2);
        if (dead) return;
        next(2);
      }
      async function animate(mv, p) {
        let cur = mv.from;
        for (let k = 0; k < mv.steps.length; k++) {
          const to = mv.steps[k];
          ids[to] = ids[cur] || key(cur); delete ids[cur];
          const v = b[cur]; b[cur] = 0; b[to] = v;
          if (mv.caught.length) {
            const eaten = mv.caught.filter((c) => between(cur, to, c));
            eaten.forEach((c) => { b[c] = 0; delete ids[c]; });
          }
          cur = to;
          Sfx.pop();
          draw();
          await api.sleep(mv.steps.length > 1 ? 300 : 180);
          if (dead) return;
        }
        const end = mv.steps[mv.steps.length - 1];
        if (!king(b[end]) && ((p === 1 && YY(end) === 0) || (p === 2 && YY(end) === S - 1))) {
          b[end] = p === 1 ? 3 : 4; Sfx.levelUp(); Fx.sparkles(bd.svg, { n: 10 });
          delete ids[end]; draw();
        }
        if (mv.caught.length > 1) { J.banner('RAFLE ×' + mv.caught.length, '#FF4B4B', 'le bot enchaîne'); J.hitstop(130); }
      }
      function between(a, c, m) {
        const dx = Math.sign(XX(c) - XX(a)), dy = Math.sign(YY(c) - YY(a));
        let x = XX(a) + dx, y = YY(a) + dy;
        while (inB(x, y) && idx(x, y) !== c) { if (idx(x, y) === m) return true; x += dx; y += dy; }
        return false;
      }

      bd.onTap((x, y) => {
        if (busy || turn !== 1 || dead) return;
        const i = idx(x, y);
        if (own(b[i]) === 1 && !prefix.length) {
          const ms = legal(b, 1).filter((m) => m.from === i);
          if (!ms.length) { Sfx.wrong(); return; }
          sel = i; seqs = ms; prefix = []; Sfx.tap(); draw(); return;
        }
        if (sel == null) { Sfx.wrong(); return; }
        if (nextDests().indexOf(i) < 0) { Sfx.wrong(); return; }
        prefix.push(i);
        const done = seqs.filter((q) => prefix.every((v, k) => q.steps[k] === v) && q.steps.length === prefix.length);
        const cont = seqs.filter((q) => prefix.every((v, k) => q.steps[k] === v) && q.steps.length > prefix.length);
        // on déplace visuellement pas à pas
        const from = prefix.length === 1 ? sel : prefix[prefix.length - 2];
        ids[i] = ids[from] || key(from); delete ids[from];
        const v = b[from]; b[from] = 0; b[i] = v;
        const eaten = seqs[0].caught.filter((c) => between(from, i, c) && b[c] !== 0 && own(b[c]) === 2);
        eaten.forEach((c) => { b[c] = 0; delete ids[c]; });
        if (!eaten.length) J.s.pop();   // la prise, c'est kill() qui la fait sentir
        if (cont.length) { sel = i; draw('Continue la prise !'); return; }
        if (!king(b[i]) && YY(i) === 0) { b[i] = 3; delete ids[i]; Sfx.levelUp(); Fx.sparkles(bd.svg, { n: 10 }); }
        const total = done.length ? done[0].caught.length : 0;
        if (total > 1) { J.banner('RAFLE ×' + total, '#00A86B', 'belle enfilade'); J.confetti(1); }
        busy = true; draw();
        api.timer(() => next(1), 280);
      });

      api.setFoot(`<p class="hint">Touche un pion clair, puis une case en surbrillance. Si une prise existe, elle est obligatoire.</p>`);
      draw();
      return { destroy() { dead = true; bd.destroy(); } };
    },
  });
})();
