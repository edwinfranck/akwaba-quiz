/* AWALÉ — Côte d'Ivoire. Semer, affamer, ramasser.
   Le moteur est paramétrable (nombre de trous, de graines, valeurs de prise) : les variantes
   régionales (adji, songo, oware) se rajoutent en une ligne si on en veut un jour. */

(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  // --- règles par variante. Les variantes régionales sont des approximations À VALIDER. ---
  // Un seul jeu retenu. Le moteur reste paramétrable : rajouter l'adji, le songo
  // ou l'oware, c'est rajouter une ligne ici (voir l'historique git).
  const VARIANTS = {
    awale: { pits: 6, seeds: 4, cap: [2, 3], anyPit: false },
  };

  // ---------- moteur pur ----------
  function mk(V) {
    const N = V.pits * 2;
    const mine = (p, i) => (p === 1 ? i < V.pits : i >= V.pits);

    function sow(b, i, V2) {
      const bb = b.slice();
      let n = bb[i]; bb[i] = 0;
      let k = i;
      const touched = [];
      while (n > 0) { k = (k + 1) % N; if (k === i) continue; bb[k]++; n--; touched.push(k); }
      return { b: bb, last: k, touched };
    }

    function apply(st, p, i) {
      const r = sow(st.b, i, V);
      let bb = r.b, got = 0;
      if (V.anyPit) {
        // Adji : toute case qui atteint exactement 4 est ramassée par le semeur
        r.touched.forEach((k) => { if (bb[k] === V.cap[0]) { got += bb[k]; bb[k] = 0; } });
      } else {
        let k = r.last;
        const grab = [];
        while (!mine(p, k) && V.cap.indexOf(bb[k]) >= 0) {
          grab.push(k);
          k = (k - 1 + N) % N;
          if (grab.length >= V.pits) break;
        }
        // le « grand chelem » : on ne peut pas affamer complètement l'adversaire
        let after = bb.slice(); grab.forEach((g) => { after[g] = 0; });
        const oppLeft = after.reduce((s, v, idx) => s + (mine(p, idx) ? 0 : v), 0);
        if (!(V.noSlam && grab.length && oppLeft === 0)) {
          grab.forEach((g) => { got += bb[g]; bb[g] = 0; });
        }
      }
      const cap = st.cap.slice(); cap[p - 1] += got;
      return { b: bb, cap, got };
    }

    function moves(st, p) {
      const base = [];
      for (let i = 0; i < N; i++) if (mine(p, i) && st.b[i] > 0) base.push(i);
      const oppEmpty = st.b.every((v, i) => mine(p, i) || v === 0);
      if (!oppEmpty) return base;
      const feed = base.filter((i) => {
        const r = sow(st.b, i, V);
        return r.b.some((v, idx) => !mine(p, idx) && v > 0);
      });
      return feed;
    }

    function over(st, p) {
      const total = st.cap[0] + st.cap[1];
      const goal = Math.floor((V.pits * 2 * V.seeds) / 2) + 1;
      if (st.cap[0] >= goal) return 1;
      if (st.cap[1] >= goal) return 2;
      if (!moves(st, p).length) return 'stuck';
      return 0;
    }

    function evalFor(st, p) {
      const me = st.cap[p - 1], you = st.cap[2 - p];
      let onSide = 0, vuln = 0;
      for (let i = 0; i < N; i++) {
        if (mine(p, i)) onSide += st.b[i];
        else if (st.b[i] === 1 || st.b[i] === 2) vuln++;
      }
      return (me - you) * 10 + onSide * 0.55 + vuln * 0.9;
    }

    function best(st, p, depth) {
      const ms = moves(st, p);
      if (!ms.length) return null;
      let bi = ms[0], bv = -1e9;
      ms.forEach((i) => {
        const ns = apply(st, p, i);
        const v = -neg({ b: ns.b, cap: ns.cap }, 3 - p, depth - 1, -1e9, 1e9);
        if (v > bv) { bv = v; bi = i; }
      });
      return bi;
    }
    function neg(st, p, d, a, b) {
      const o = over(st, p);
      if (o === p) return 1e6; if (o && o !== 'stuck' && o !== p) return -1e6;
      if (d <= 0 || o === 'stuck') return evalFor(st, p);
      const ms = moves(st, p);
      if (!ms.length) return evalFor(st, p);
      let v = -1e9;
      for (const i of ms) {
        const ns = apply(st, p, i);
        v = Math.max(v, -neg({ b: ns.b, cap: ns.cap }, 3 - p, d - 1, -b, -a));
        a = Math.max(a, v); if (a >= b) break;
      }
      return v;
    }
    return { N, mine, apply, moves, over, best, sow };
  }

  // ---------- jeu ----------
  function make(key, meta) {
    const V = VARIANTS[key];
    const E = mk(V);
    const N = V.pits * 2;

    Hub.register(Object.assign({
      family: 'plateaux', color: '#F77F00', players: '1 vs bot',
      levels: ['Facile', 'Moyen', 'Difficile'],
      start(stage, api) {
        const DEPTH = [1, 3, 6][api.level];
        let st = { b: new Array(N).fill(V.seeds), cap: [0, 0] };
        let turn = 1, busy = false, dead = false;

        // --- dessin ---
        // Un vrai plateau d'awalé : du bois creusé, deux greniers aux bouts,
        // et des graines qu'on voit. Le compte est dans une pastille, pas
        // par-dessus les graines.
        const W = 200, H = 108;
        const SX = 17, PX0 = 33, PW = 200 - 33 * 2, DX = PW / V.pits;
        const px = (i) => (i < V.pits ? PX0 + DX / 2 + i * DX : PX0 + DX / 2 + (N - 1 - i) * DX);
        const py = (i) => (i < V.pits ? 75 : 33);
        const PRX = DX * 0.42, PRY = 15;

        const svg = el('svg', { class: 'awale', viewBox: `0 0 ${W} ${H}` });
        svg.innerHTML = `<defs>
            <linearGradient id="awWood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--wood-l)"/><stop offset=".45" stop-color="var(--wood)"/><stop offset="1" stop-color="var(--wood-d)"/>
            </linearGradient>
            <radialGradient id="awHole" cx=".5" cy=".26" r=".82">
              <stop offset="0" stop-color="#2A1A0A"/><stop offset=".55" stop-color="#432A10"/>
              <stop offset="1" stop-color="#6B4A22"/>
            </radialGradient>
            <linearGradient id="awLip" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="rgba(255,235,195,.55)"/>
              <stop offset=".5" stop-color="rgba(255,235,195,0)"/>
              <stop offset="1" stop-color="rgba(0,0,0,.3)"/>
            </linearGradient>
          </defs>
          <rect x="2" y="4" width="${W - 4}" height="${H - 8}" rx="17" fill="url(#awWood)" stroke="var(--wood-d)" stroke-width="2.5"/>
          <rect x="6" y="8" width="${W - 12}" height="${H - 16}" rx="13" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.6"/>
          <g opacity=".13" stroke="#3A2510" stroke-width=".7" fill="none">
            ${[18, 34, 54, 74, 90].map((y) => `<path d="M8 ${y} q50 ${y % 3 ? -4 : 4} 96 0 t88 0"/>`).join('')}
          </g>
          <g transform="translate(0 54)">
            <path d="M${PX0 - 4} 0 H${W - PX0 + 4}" stroke="rgba(0,0,0,.26)" stroke-width="1.6"/>
            <path d="M${PX0 - 4} 1.6 H${W - PX0 + 4}" stroke="rgba(255,235,195,.22)" stroke-width="1.2"/>
            ${[0, 1, 2, 3, 4].map((k) => {
              const x = PX0 + 6 + k * ((W - PX0 * 2 - 12) / 4);
              return `<path d="M${x - 3.4} 0 L${x} -3.4 L${x + 3.4} 0 L${x} 3.4Z"
                fill="none" stroke="rgba(255,235,195,.3)" stroke-width="1.1"/>`;
            }).join('')}
          </g>`;

        // les deux greniers
        [0, 1].forEach((k) => {
          const cx = k ? W - SX : SX;
          svg.insertAdjacentHTML('beforeend',
            `<ellipse cx="${cx}" cy="${H / 2 + 1}" rx="13.5" ry="33" fill="url(#awLip)"/>
             <ellipse cx="${cx}" cy="${H / 2}" rx="11.5" ry="31" fill="url(#awHole)" stroke="var(--wood-d)" stroke-width="2"/>
             <ellipse cx="${cx}" cy="${H / 2 - 13}" rx="8.6" ry="7" fill="none" stroke="rgba(0,0,0,.34)" stroke-width="2"/>
             <g class="storeS" data-k="${k}"></g>
             <text class="scount" font-size="17" x="${cx}" y="${H / 2 + 7}" data-s="${k}">0</text>`);
        });

        const pitG = [];
        for (let i = 0; i < N; i++) {
          const g = el('g', { class: 'pitw' });
          g.innerHTML = `<ellipse cx="${px(i)}" cy="${py(i) + 1}" rx="${PRX + 2}" ry="${PRY + 2}" fill="url(#awLip)"/>
            <ellipse class="pit" cx="${px(i)}" cy="${py(i)}" rx="${PRX}" ry="${PRY}" fill="url(#awHole)"/>
            <ellipse cx="${px(i)}" cy="${py(i) - PRY * 0.42}" rx="${PRX * 0.78}" ry="${PRY * 0.34}"
              fill="none" stroke="rgba(0,0,0,.38)" stroke-width="2.2"/>
            <ellipse class="rim" cx="${px(i)}" cy="${py(i)}" rx="${PRX}" ry="${PRY}"/>`;
          const seeds = el('g'); g.appendChild(seeds);
          g.insertAdjacentHTML('beforeend',
            (() => {
              const hb = i < 6 ? py(i) + PRY + 1.4 : py(i) - PRY - 9.8;   // hors du trou
              return `<g class="cnt" font-size="7"><rect x="${px(i) - 7}" y="${hb}" width="14" height="8.6" rx="4.3"/>
               <text x="${px(i)}" y="${hb + 4.6}"></text></g>`;
            })());
          g._seeds = seeds;
          g._cnt = g.querySelector('.cnt');
          g._txt = g.querySelector('.cnt text');
          g._i = i;
          g.addEventListener('click', () => tap(i));
          svg.appendChild(g); pitG.push(g);
        }
        const gFly = el('g', { class: 'fly' });
        svg.appendChild(gFly);
        stage.insertBefore(svg, stage.firstChild);

        const sTxt = [svg.querySelector('[data-s="1"]'), svg.querySelector('[data-s="0"]')];
        const storeS = [svg.querySelector('.storeS[data-k="1"]'), svg.querySelector('.storeS[data-k="0"]')];

        // une graine : la même forme partout, posée toujours au même endroit
        // pour un trou donné — sinon tout saute à chaque redessin.
        const seedAt = (x, y, k) => {
          const a = (k * 2.39996) + 0.7, rr = 1.9 + Math.sqrt(k) * 2.5;
          const sx = x + Math.cos(a) * rr, sy = y + Math.sin(a) * rr * 0.62;
          return `<g transform="translate(${sx.toFixed(2)} ${sy.toFixed(2)}) rotate(${((k * 47) % 180) - 90})">
            <ellipse class="seed" rx="2.5" ry="1.95"/>
            <ellipse class="shine" cx="-.7" cy="-.6" rx=".9" ry=".55"/></g>`;
        };
        function drawPit(i) {
          const g = pitG[i], n = st.b[i];
          const show = Math.min(n, 11);
          let h = '';
          for (let k = 0; k < show; k++) h += seedAt(px(i), py(i), k);
          g._seeds.innerHTML = h;
          g._txt.textContent = n || '';
          g._cnt.style.opacity = n ? 1 : 0;
        }
        function drawStores() {
          [0, 1].forEach((k) => {
            const n = Math.min(st.cap[k], 14);
            const cx = k ? W - SX : SX;
            let h = '';
            for (let j = 0; j < n; j++) {
              const a = j * 2.39996, rr = 1.6 + Math.sqrt(j) * 2.4;
              h += `<g transform="translate(${(cx + Math.cos(a) * rr * .75).toFixed(2)} ${(H / 2 + Math.sin(a) * rr * 1.5).toFixed(2)})">
                <ellipse class="seed" rx="2.4" ry="1.9"/></g>`;
            }
            storeS[k].innerHTML = h;
          });
        }

        function draw() {
          for (let i = 0; i < N; i++) drawPit(i);
          drawStores();
          sTxt[0].textContent = st.cap[0]; sTxt[1].textContent = st.cap[1];
          const ms = turn === 1 && !busy ? E.moves(st, 1) : [];
          pitG.forEach((g, i) => {
            g.classList.toggle('dis', !(ms.indexOf(i) >= 0));
            g.classList.toggle('can', ms.indexOf(i) >= 0);
          });
          const goal = Math.floor(N * V.seeds / 2) + 1;
          api.setStatus(`<span class="who"><span class="pip" style="background:#F77F00"></span>Toi</span>
            <span class="sc" id="awA">${st.cap[0]}</span><span class="grow" style="text-align:center;color:var(--mut);font-size:11px">${busy ? '…' : turn === 1 ? 'À toi' : 'Le bot sème'} · ${goal} pour gagner</span>
            <span class="sc" id="awB">${st.cap[1]}</span><span class="who">Bot<span class="pip" style="background:#1CB0F6"></span></span>`);
        }

        // --- une graine qui vole d'un trou à l'autre ---
        // C'est le geste du jeu : on la voit partir et retomber.
        function flySeed(x0, y0, x1, y1, dur) {
          return new Promise((done) => {
            if (!J.g) { done(); return; }
            const s0 = el('g', { class: 'fseed' });
            const jx = Math.random() * 3 - 1.5, jy = Math.random() * 2.4 - 1.2;
            s0.innerHTML = `<ellipse class="seed" rx="2.6" ry="2.05"/><ellipse class="shine" cx="-.7" cy="-.6" rx=".9" ry=".55"/>`;
            gFly.appendChild(s0);
            const o = { t: 0 };
            const lift = 13 + Math.abs(x1 - x0) * 0.1 + (Math.random() * 5 - 2.5);
            const spin = 180 + Math.random() * 190;
            J.g.to(o, {
              t: 1, duration: dur, ease: 'power1.inOut',
              onUpdate() {
                const t = o.t;
                const x = x0 + (x1 - x0) * t + jx * t;
                const y = y0 + (y1 - y0) * t + jy * t - Math.sin(Math.PI * t) * lift;
                s0.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(t * spin).toFixed(0)})`);
              },
              onComplete() { s0.remove(); done(); },
            });
          });
        }

        // --- semis animé ---
        async function doMove(p, i) {
          const snapshot = { b: st.b.slice(), cap: st.cap.slice() };
          busy = true; draw();
          let n = st.b[i], k = i;
          st.b[i] = 0; drawPit(i);
          J.s.seed();
          // On ne pose pas une graine PUIS la suivante : on les lance en
          // chapelet. La main n'attend jamais, et le semis coule.
          const fast = n > 12;
          const step = fast ? 70 : 112;              // écart entre deux départs (ms)
          const dur = fast ? 0.26 : 0.34;            // durée d'un vol
          const vol = [];
          while (n > 0) {
            k = (k + 1) % N; if (k === i) continue;
            const kk = k;
            vol.push(flySeed(px(i), py(i), px(kk), py(kk), dur).then(() => {
              if (dead) return;
              st.b[kk]++; drawPit(kk);
              J.s.seed();
              const pit = pitG[kk].querySelector('.pit');
              if (J.g) J.g.fromTo(pit, { scale: 1.13, transformOrigin: `${px(kk)}px ${py(kk)}px` },
                { scale: 1, duration: 0.34, ease: 'elastic.out(1,.5)' });
            }));
            n--;
            if (n > 0) await api.sleep(step);
          }
          await Promise.all(vol);
          if (dead) return;
          const res = E.apply(snapshot, p, i);
          const got = res.cap[p - 1] - snapshot.cap[p - 1];

          if (got > 0) {
            // les graines prises filent vers le grenier
            const taken = [];
            for (let q = 0; q < N; q++) if (snapshot.b[q] !== res.b[q] && res.b[q] === 0 && st.b[q] > 0) taken.push(q);
            const sx = p === 1 ? W - SX : SX;
            J.hitstop(110); J.s.ok();
            await Promise.all(taken.map(async (q, idx) => {
              const cnt = Math.min(st.b[q], 4);
              st.b[q] = 0; drawPit(q);
              for (let c = 0; c < cnt; c++) flySeed(px(q), py(q), sx, H / 2, 0.36);
              await api.sleep(80 + idx * 40);
            }));
            await api.sleep(260);
          }

          st = { b: res.b, cap: res.cap };
          draw();
          if (got > 0) {
            J.s.coin(); J.buzz(20);
            const sel = document.getElementById(p === 1 ? 'awA' : 'awB');
            if (sel) J.count(sel, snapshot.cap[p - 1], res.cap[p - 1], 0.5);
            J.punch(svg, 1.05);
            J.floatEl(stage, svg, '+' + got, p === 1 ? '#F77F00' : '#1CB0F6', 30);
            J.burstEl(svg, { n: 14, colors: ['#F0DFB8', '#C8873F'], shapes: ['seed', 'circle'], spread: Math.PI * 2, speed: [120, 300], grav: 700, size: [4, 8] });
          }
          busy = false;
          check(p);
        }

        function check(p) {
          const goal = Math.floor(N * V.seeds / 2) + 1;
          if (st.cap[0] >= goal || st.cap[1] >= goal) return finish();
          turn = 3 - p;
          const ms = E.moves(st, turn);
          if (!ms.length) {
            // le joueur bloqué laisse ses graines à l'adversaire
            let rest = 0;
            for (let i = 0; i < N; i++) if (E.mine(3 - turn, i)) { rest += st.b[i]; st.b[i] = 0; }
            st.cap[2 - turn] += rest; draw();
            return finish();
          }
          draw();
          if (turn === 2) botTurn();
        }

        async function botTurn() {
          api.thinking(true);
          await api.sleep(420);
          if (dead) return;
          const i = E.best(st, 2, DEPTH);
          api.thinking(false);
          if (i == null) return finish();
          await doMove(2, i);
        }

        function finish() {
          const a = st.cap[0], b = st.cap[1];
          api.end({ win: a > b, score: a, scoreLabel: 'graines',
            stars: a >= b * 2 ? 3 : a > b ? 2 : a === b ? 1 : 0,
            title: a > b ? 'Tu as mangé !' : a === b ? 'Égalité' : 'Le bot a mangé',
            text: `${a} graines contre ${b}.`, emoji: a > b ? '🏆' : a === b ? '🤝' : '🫘' });
        }

        function tap(i) {
          if (busy || turn !== 1 || dead) return;
          if (E.moves(st, 1).indexOf(i) < 0) { J.s.bad(); J.shake(svg, 0.55); return; }
          doMove(1, i);
        }

        api.setFoot(`<p class="hint" style="margin:0">Touche un de <b>tes</b> trous (en bas) : les graines partent une à une, dans le sens inverse des aiguilles.</p>`);
        draw();
        return { destroy() { dead = true; } };
      },
    }, meta));
  }

  make('awale', {
    id: 'awale', name: 'AWALÉ', glyph: '🫘', origin: 'Côte d\'Ivoire',
    sub: 'Semer, affamer, ramasser. Le classique.',
    rules: `<b>Le but :</b> ramasser plus de la moitié des graines.
      <ul><li>Tu prends toutes les graines d'un de <b>tes</b> trous et tu les sèmes une par une, dans le sens inverse des aiguilles d'une montre.</li>
      <li>Si ta dernière graine tombe chez l'adversaire et que le trou contient alors <b>2 ou 3</b> graines, tu les manges — et tu remontes tant que c'est vrai.</li>
      <li>Tu dois toujours laisser de quoi jouer à l'adversaire.</li></ul>`,
  });
})();
