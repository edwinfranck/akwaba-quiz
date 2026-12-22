/* LE PLATEAU — relecture du Monopoly sur Abidjan. Le nom joue sur les deux sens :
   le plateau de jeu, et Le Plateau, le quartier d'affaires.
   Version courte exprès : 20 cases, 20 tours max. Une partie = 6 minutes.

   Ce qu'on construit : quand tu tiens TOUTE une couleur, tu montes
   un MAQUIS, puis un BAR, puis une BOÎTE. Chaque étage multiplie le loyer.
   C'est là que se joue la partie : acheter ne suffit pas, il faut bâtir. */

(() => {
  const G = { brun: '#8C5A2B', bleu: '#1CB0F6', rose: '#FF4B91', orange: '#F77F00', rouge: '#FF4B4B', vert: '#00A86B' };
  const CASES = [
    { n: 'DÉPART', t: 'go' },
    { n: 'Abobo', t: 'p', g: 'brun', px: 60, r: 8 },
    { n: 'Adjamé', t: 'p', g: 'brun', px: 70, r: 10 },
    { n: 'TONTINE', t: 'card' },
    { n: 'Yopougon', t: 'p', g: 'bleu', px: 100, r: 14 },
    { n: 'GARE GBAKA', t: 'rest' },
    { n: 'Koumassi', t: 'p', g: 'bleu', px: 110, r: 16 },
    { n: 'Treichville', t: 'p', g: 'rose', px: 140, r: 22 },
    { n: 'PALABRE', t: 'card' },
    { n: 'Marcory', t: 'p', g: 'rose', px: 150, r: 24 },
    { n: 'MAQUIS', t: 'free' },
    { n: 'Port-Bouët', t: 'p', g: 'orange', px: 180, r: 30 },
    { n: 'Attécoubé', t: 'p', g: 'orange', px: 190, r: 32 },
    { n: 'TONTINE', t: 'card' },
    { n: 'Cocody', t: 'p', g: 'rouge', px: 230, r: 40 },
    { n: 'CONTRÔLE', t: 'jail' },
    { n: 'Riviera', t: 'p', g: 'rouge', px: 250, r: 44 },
    { n: 'Deux-Plateaux', t: 'p', g: 'vert', px: 300, r: 55 },
    { n: 'PALABRE', t: 'card' },
    { n: 'Le Plateau', t: 'p', g: 'vert', px: 340, r: 62 },
  ];
  // la case i sur la grille 6×6 (le tour de l'anneau, dans le sens du jeu)
  const POS = [[5, 5], [4, 5], [3, 5], [2, 5], [1, 5], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1],
    [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [5, 1], [5, 2], [5, 3], [5, 4]];

  // les étages qu'on peut monter sur un quartier
  const BUILD = [
    null,
    { n: 'MAQUIS', mult: 3, cost: 0.6, col: '#00A86B' },
    { n: 'BAR', mult: 6, cost: 0.9, col: '#F77F00' },
    { n: 'BOÎTE', mult: 12, cost: 1.4, col: '#A560F0' },
  ];
  const cost = (i, lvl) => Math.round(CASES[i].px * BUILD[lvl].cost);

  const CARDS = [
    { t: 'Ton oncle du village t\'envoie 120.', m: 120 },
    { t: 'Le gbaka est tombé en panne : 80 de réparation.', m: -80 },
    { t: 'Tu as vendu ton stock d\'attiéké : +100.', m: 100 },
    { t: 'Amende pour tapage au maquis : 60.', m: -60 },
    { t: 'La tontine te reverse ta part : +200.', m: 200 },
    { t: 'Facture CIE en retard : 90.', m: -90 },
    { t: 'Tu gagnes un contrat au Plateau : +160.', m: 160 },
    { t: 'Palabre de famille, tu arbitres : chacun te donne 30.', m: 'all' },
    { t: 'Contrôle routier : va à la case CONTRÔLE.', go: 15 },
    { t: 'Retour au DÉPART, encaisse 200.', go: 0 },
  ];
  const NAMES = ['Toi', 'Kouassi', 'Aya', 'Zié'];
  const COLS = ['#F77F00', '#1CB0F6', '#00A86B', '#A560F0'];
  const MAXT = 20;

  // pictogrammes des étages, dessinés pour rester lisibles à 10 px
  const ICON = {
    1: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0 2.4 L2.6 0 L5.2 2.4 Z" fill="#00A86B"/><rect x=".8" y="2.3" width="3.6" height="2.4" rx=".4" fill="#00A86B"/></g>`,
    2: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M1.6 0h2v1.3l1 1.4v2.3h-4V2.7l1-1.4Z" fill="#F77F00"/></g>`,
    3: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M2.6 0 3.4 1.8 5.3 2 3.9 3.3 4.3 5.2 2.6 4.2 .9 5.2 1.3 3.3 0 2 1.8 1.8Z" fill="#A560F0"/></g>`,
  };

  Hub.register({
    id: 'plateau', name: 'LE PLATEAU', glyph: '🏙️', origin: 'Monopoly d\'Abidjan', color: '#7A3FB0',
    family: 'abidjan', players: '1 vs 3 bots', levels: ['Facile', 'Moyen', 'Requin'],
    sub: 'Rachète Abidjan, quartier par quartier, puis bâtis dessus.',
    rules: `<b>Le but :</b> être le plus riche au bout de 20 tours, ou ruiner les autres.
      <ul><li>20 cases, d'Abobo au Plateau. Tu achètes les quartiers où tu tombes.</li>
      <li><b>Tiens toute une couleur</b> et tu peux bâtir : <b>MAQUIS</b> (loyer ×3),
      puis <b>BAR</b> (×6), puis <b>BOÎTE</b> (×12). C'est là que la partie se gagne.</li>
      <li>Cartes <b>TONTINE</b> et <b>PALABRE</b> : la chance et les imprévus.</li>
      <li>20 tours maximum : une partie dure 6 minutes, pas 3 heures.</li></ul>`,

    start(stage, api) {
      const LV = api.level;
      const P = [0, 1, 2, 3].map((i) => ({ i, pos: 0, money: 1200, out: false, skip: 0 }));
      const owner = new Array(20).fill(-1);
      const lvl = new Array(20).fill(0);        // étages bâtis
      let turn = 0, dead = false, busy = false, round = 0;

      const wrap = document.createElement('div');
      wrap.className = 'mn-stage';
      wrap.innerHTML = `
        <div class="mn-wrap" id="bd"><div class="mn-layer" id="toks"></div></div>
        <div class="money-row" id="money"></div>
        <p class="mn-msg" id="msg">Lance les dés pour commencer.</p>`;
      stage.insertBefore(wrap, stage.firstChild);
        const $ = (i) => document.getElementById(i);
      const bd = $('bd'), toks = $('toks');

      const C = 22;                              // côté d'une case, en unités du viewBox
      const cpx = () => bd.clientWidth / 6;      // côté d'une case, en pixels

      /* ---------------- le plateau ---------------- */
      // De quel côté de l'anneau est la case. La bande de couleur regarde
      // toujours vers le centre, et le liseré du propriétaire vers l'extérieur :
      // c'est ce qui fait qu'un plateau se lit d'un coup d'œil.
      const SIDE = (x, y) => (y === 0 ? 'h' : y === 5 ? 'b' : x === 0 ? 'g' : 'd');
      const CORNER = (x, y) => (x === 0 || x === 5) && (y === 0 || y === 5);
      const BW = 4.6;                              // épaisseur de la bande

      function boardSvg() {
        const T = 6 * C;
        let s = `<svg class="mn-board" viewBox="-1 -1 ${T + 2} ${T + 2}">`;

        // le fond : un vrai plateau vert, avec un liseré sombre
        s += `<rect x="-1" y="-1" width="${T + 2}" height="${T + 2}" rx="7" fill="#0A5740"/>`;
        s += `<rect x="0.4" y="0.4" width="${T - 0.8}" height="${T - 0.8}" rx="6" fill="#0E6B4F"/>`;

        // le cœur : les deux pioches en diagonale, le titre, le compteur
        const i0 = C, iw = 4 * C;
        s += `<g><defs><clipPath id="mnMid"><rect x="${i0}" y="${i0}" width="${iw}" height="${iw}" rx="4"/></clipPath></defs>
          <rect x="${i0}" y="${i0}" width="${iw}" height="${iw}" rx="4" fill="#FDF6E8"/>
          <g clip-path="url(#mnMid)" opacity=".16">
            <path d="M${i0 - 10} ${i0 + 14} L${i0 + 14} ${i0 - 10} L${i0 + 40} ${i0 - 10} L${i0 - 10} ${i0 + 40}Z" fill="#FFC800"/>
            <path d="M${i0 + iw + 10} ${i0 + iw - 14} L${i0 + iw - 14} ${i0 + iw + 10} L${i0 + iw - 40} ${i0 + iw + 10} L${i0 + iw + 10} ${i0 + iw - 40}Z" fill="#1CB0F6"/>
          </g>`;
        // les deux paquets, posés de travers
        const deck = (x, y, rot, col, dark, lbl) => `<g transform="translate(${x},${y}) rotate(${rot})">
            <rect x="-7.2" y="-10" width="14.4" height="20" rx="2.2" fill="${dark}" opacity=".25" transform="translate(1,1.4)"/>
            <rect x="-7.2" y="-10" width="14.4" height="20" rx="2.2" fill="${col}"/>
            <rect x="-5.4" y="-8" width="10.8" height="16" rx="1.4" fill="none" stroke="rgba(255,255,255,.6)" stroke-width=".8"/>
            <text class="mn-dk" font-size="2.9" x="0" y="0" fill="#fff">${lbl}</text></g>`;
        s += deck(i0 + 15, i0 + 15, -13, '#FFC800', '#8A6A00', 'TONTINE');
        s += deck(i0 + iw - 15, i0 + iw - 15, 11, '#1CB0F6', '#0A5E85', 'PALABRE');
        s += `<g transform="translate(${3 * C},${3 * C}) rotate(-16)">
            <text class="mn-ttl" font-size="11" x="0" y="0">LE PLATEAU</text>
            <text class="mn-sub" font-size="4.4" x="0" y="8">tour ${Math.min(round + 1, MAXT)} / ${MAXT}</text></g></g>`;

        // les 20 cases de l'anneau
        CASES.forEach((c, i) => {
          const [x, y] = POS[i], px = x * C, py = y * C;
          const own = owner[i], sd = SIDE(x, y), corner = CORNER(x, y);
          const band = !!c.g && !corner;
          s += `<g class="cs">`;
          s += `<rect class="c${corner ? ' corner' : ''}" x="${px + .8}" y="${py + .8}" width="${C - 1.6}" height="${C - 1.6}" rx="2.6"
                 ${own >= 0 ? `style="fill:color-mix(in srgb,${COLS[own]} 20%,#FDF6E8)"` : ''}/>`;

          // bande de couleur, tournée vers le centre
          if (band) {
            const g = G[c.g];
              const r = { h: [px + .8, py + C - .8 - BW, C - 1.6, BW],
                        b: [px + .8, py + .8, C - 1.6, BW],
                        g: [px + C - .8 - BW, py + .8, BW, C - 1.6],
                        d: [px + .8, py + .8, BW, C - 1.6] }[sd];
            s += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="1.6" fill="${g}"/>`;
            s += `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="1.6" fill="#000" opacity=".12"
                   style="mix-blend-mode:multiply"/>`;
          }

          // le centre utile de la case, une fois la bande retirée
          const free = band && (sd === 'h' || sd === 'b');
          const cy = py + C / 2 + (free ? (sd === 'h' ? -BW / 2 : BW / 2) : 0);
          const cx = px + C / 2 + (band && sd === 'g' ? -BW / 2 : band && sd === 'd' ? BW / 2 : 0);

          // le pictogramme de la case, au-dessus du nom
          const ic = (fn) => { s += fn; };
          if (c.t === 'go') ic(`<g transform="translate(${cx},${cy - 4.2})"><circle r="4.6" fill="#00A86B" opacity=".16"/>
            <path d="M-3 0 h5 m-2 -2.2 l2.2 2.2 -2.2 2.2" fill="none" stroke="#00A86B" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g>`);
          if (c.t === 'card') ic(`<g transform="translate(${cx},${cy - 4.2}) rotate(-10)">
            <rect x="-4.6" y="-3.3" width="9.2" height="6.6" rx="1.3" fill="${c.n === 'TONTINE' ? '#FFC800' : '#1CB0F6'}"/>
            <rect x="-3" y="-1.9" width="6" height="3.8" rx=".8" fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".8"/></g>`);
          if (c.t === 'jail') ic(`<g transform="translate(${cx},${cy - 4.2})"><rect x="-4.4" y="-3.6" width="8.8" height="7.2" rx="1.4" fill="#FF4B4B" opacity=".18"/>
            <g stroke="#FF4B4B" stroke-width="1.1" stroke-linecap="round">${[-2.2, 0, 2.2].map((k) => `<line x1="${k}" y1="-2.2" x2="${k}" y2="2.2"/>`).join('')}</g></g>`);
          if (c.t === 'free') ic(`<g transform="translate(${cx},${cy - 4.2})"><circle r="4.6" fill="#00A86B" opacity=".16"/>${ICON[1](-2.6, -2.4, 1)}</g>`);
          if (c.t === 'rest') ic(`<g transform="translate(${cx},${cy - 4.2})"><circle r="4.6" fill="#8C5A2B" opacity=".18"/>
            <rect x="-4" y="-1.6" width="8" height="3.4" rx="1.1" fill="#8C5A2B"/><circle cx="-2.2" cy="2" r="1" fill="#8C5A2B"/><circle cx="2.2" cy="2" r="1" fill="#8C5A2B"/></g>`);

          // une bande verticale mange de la largeur : le nom se raccourcit
          const vb = band && (sd === 'g' || sd === 'd');
          const max = vb ? 9 : 10;
          const nm = c.n.length > max ? c.n.slice(0, max - 1) + '.' : c.n;
          const named = c.t === 'p';
          s += `<text class="nm${named ? '' : ' key'}" font-size="${named ? (vb ? 2.85 : 3.1) : 2.9}" x="${cx}" y="${named ? cy + 2.6 : cy + 3.4}">${nm}</text>`;

          if (named) {
            if (lvl[i]) {
              const n = lvl[i] === 3 ? 1 : lvl[i], w = n * 5.2;
              for (let k = 0; k < n; k++) s += ICON[lvl[i]](cx - w / 2 + k * 5.2, cy + 4.6, 0.95);
            } else s += `<text class="pr" font-size="3.8" x="${cx}" y="${cy + 7.4}">${c.px}</text>`;
          }

          // le liseré du propriétaire, vers l'extérieur du plateau
          if (own >= 0) {
            const o = { h: [px + 2.4, py + .9, C - 4.8, 1.9],
                        b: [px + 2.4, py + C - 2.8, C - 4.8, 1.9],
                        g: [px + .9, py + 2.4, 1.9, C - 4.8],
                        d: [px + C - 2.8, py + 2.4, 1.9, C - 4.8] }[sd];
            s += `<rect x="${o[0]}" y="${o[1]}" width="${o[2]}" height="${o[3]}" rx=".95" fill="${COLS[own]}"/>`;
          }
          s += `</g>`;
        });
        return s + '</svg>';
      }
      function drawBoard() {
        const old = bd.querySelector('svg');
        if (old) old.remove();
        bd.insertAdjacentHTML('afterbegin', boardSvg());
      }

      /* ---------------- les pions ---------------- */
      // Un pion par joueur, en DOM par-dessus le plateau : il peut sauter de
      // case en case au lieu de se téléporter.
      function makeToks() {
        toks.innerHTML = P.map((p) => `<i class="mn-tok" id="tok${p.i}" style="background:${COLS[p.i]}"></i>`).join('');
        P.forEach((p) => placeTok(p, true));
      }
      // Les pions se rangent du côté du CENTRE du plateau : ils ne couvrent
      // plus le nom ni le prix de la case où ils sont posés.
      function tokXY(p) {
        const c = cpx(), [x, y] = POS[p.pos];
        const dx = Math.sign(2.5 - x), dy = Math.sign(2.5 - y);
        const ox = (p.i % 2) * (c * 0.2) - c * 0.1 + dx * c * 0.26;
        const oy = (p.i > 1 ? 1 : 0) * (c * 0.2) - c * 0.1 + dy * c * 0.26;
        return { x: x * c + c / 2 + ox - 7, y: y * c + c / 2 + oy - 7 };
      }
      function placeTok(p, now) {
        const t = $('tok' + p.i); if (!t) return;
        const { x, y } = tokXY(p);
        if (now || !J.g) { t.style.transform = `translate(${x}px,${y}px)`; if (J.g) J.g.set(t, { x, y, clearProps: 'none' }); }
        else J.g.set(t, { x, y });
      }
      // un pas = un petit saut qui pèse
      function stepTok(p) {
        const t = $('tok' + p.i);
        const { x, y } = tokXY(p);
        if (!t || !J.g) { placeTok(p, true); return Promise.resolve(); }
        return new Promise((done) => {
          J.g.timeline({ onComplete: done })
            .to(t, { scaleX: 1.25, scaleY: 0.75, duration: 0.06, ease: 'power2.out' })
            .to(t, { x, y, duration: 0.17, ease: 'power1.inOut' }, '<')
            .to(t, { scaleX: 0.85, scaleY: 1.2, duration: 0.07 }, '<')
            .to(t, { scaleX: 1, scaleY: 1, duration: 0.17, ease: 'back.out(3)' });
        });
      }

      /* ---------------- bandeaux et compteurs ---------------- */
      function drawMoney() {
        $('money').innerHTML = P.map((p) => `<div class="money${turn === p.i && !p.out ? ' turn' : ''}" id="mn${p.i}"
          style="${p.out ? 'opacity:.4;' : ''}--pc:${COLS[p.i]}">
          <span class="n">${NAMES[p.i]}</span><span class="m" id="mv${p.i}">${p.out ? '✕' : p.money}</span></div>`).join('');
        api.setStatus(`<span class="who"><span class="pip" style="background:${COLS[turn]}"></span>${NAMES[turn]}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${P.filter((p) => !p.out).length} en lice · tour ${Math.min(round + 1, MAXT)}/${MAXT}</span>
          <span class="sc">${P[0].money}</span>`);
      }
      // L'argent ne change pas d'un coup : il vole et le compteur monte.
      function pay(fromI, toI, amount) {
        const a = fromI != null ? $('mn' + fromI) : null;
        const b = toI != null ? $('mn' + toI) : null;
        if (a) { const was = P[fromI].money + amount; J.count($('mv' + fromI), was, P[fromI].money, 0.6); }
        if (b) { const was = P[toI].money - amount; J.count($('mv' + toI), was, P[toI].money, 0.7); }
        if (a && b) J.coins(stage, a, b, Math.min(9, 3 + Math.floor(amount / 40)));
        else if (b) J.coins(stage, bd, b, 6);
        if (fromI === 0 || toI === 0) J.buzz(16);
      }
      const msg = (t) => { const m = $('msg'); m.innerHTML = t; if (J.g) J.g.fromTo(m, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25 }); };

      /* ---------------- les dés ---------------- */
      const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
      const dieHtml = (n, id) => `<div class="die" id="${id}">${Array.from({ length: 9 }, (_, i) =>
        `<i class="${(PIP[n] || []).indexOf(i) >= 0 ? 'on' : ''}"></i>`).join('')}</div>`;
      function paintDie(id, n) {
        const d = $(id); if (!d) return;
        [...d.children].forEach((e, i) => e.classList.toggle('on', (PIP[n] || []).indexOf(i) >= 0));
      }
      function drawFoot() {
        const mine = buildable(0);
        api.setFoot(`<div class="col" style="width:100%;gap:8px">
          <div class="dice">${dieHtml(1, 'd1')}${dieHtml(1, 'd2')}</div>
          <div class="row" style="width:100%;gap:6px">
            ${mine.length ? '<button class="btn3d vi sm" id="bb" style="flex:1">BÂTIR</button>' : ''}
            <button class="btn3d" id="rb" style="flex:2"${turn === 0 && !busy && !P[0].out ? '' : ' disabled'}>LANCER LES DÉS</button>
          </div></div>`);
        const r = $('rb'); if (r && turn === 0 && !busy) r.onclick = roll;
        const b = $('bb'); if (b) b.onclick = () => { if (!busy) buildPanel(); };
      }

      async function roll() {
        if (busy || dead) return;
        busy = true; drawFoot();
        const a = 1 + api.rnd(6), b = 1 + api.rnd(6);
        await Promise.all([
          J.roll($('d1'), a, (n) => paintDie('d1', n)),
          J.roll($('d2'), b, (n) => paintDie('d2', n)),
        ]);
        if (dead) return;
        const p = P[turn], n = a + b;
        msg(`${NAMES[turn]} fait <b>${n}</b>.`);
        for (let k = 0; k < n; k++) {
          p.pos = (p.pos + 1) % 20;
          if (p.pos === 0) {
            p.money += 200; drawMoney(); pay(null, p.i, 200);
            J.banner('+200', '#00A86B', 'passage au DÉPART');
          }
          await stepTok(p);
          J.s.tick();
          if (dead) return;
        }
        await api.sleep(220); if (dead) return;
        await landOn(p);
      }

      /* ---------------- la case où l'on tombe ---------------- */
      async function landOn(p) {
        const c = CASES[p.pos];
        if (c.t === 'go') { msg('Case départ.'); return done(); }
        if (c.t === 'free') { msg('Au maquis. Tu te reposes.'); return done(); }
        if (c.t === 'rest') { msg('Gare de gbaka. Rien à payer.'); return done(); }
        if (c.t === 'jail') {
          p.skip = 1; msg(`<b>Contrôle !</b> ${NAMES[p.i]} passe un tour.`);
          J.s.bad(); J.shake(bd, 0.6); return done();
        }
        if (c.t === 'card') return drawCard(p, c);

        const o = owner[p.pos];
        if (o < 0) return offer(p, c);
        if (o === p.i) { msg(`${NAMES[p.i]} est chez lui à ${c.n}.`); await api.sleep(600); return done(); }

        // un loyer
        const full = hasGroup(o, c.g);
        const rent = Math.round(c.r * (full ? 2 : 1) * (lvl[p.pos] ? BUILD[lvl[p.pos]].mult : 1));
        p.money -= rent; P[o].money += rent;
        drawMoney(); pay(p.i, o, rent);
        J.s.bad();
        const et = lvl[p.pos] ? ` · ${BUILD[lvl[p.pos]].n} ×${BUILD[lvl[p.pos]].mult}` : full ? ' · couleur complète ×2' : '';
        msg(`${NAMES[p.i]} paie <b>${rent}</b> à ${NAMES[o]} pour ${c.n}${et}.`);
        if (p.i === 0) { J.shake(api.wrap, 0.4); J.floatEl(stage, bd, '-' + rent, '#FF4B4B', 30); }
        else if (o === 0) J.floatEl(stage, bd, '+' + rent, '#00A86B', 30);
        await api.sleep(950); return done();
      }

      // La carte arrive comme une vraie carte qu'on retourne.
      async function drawCard(p, c) {
        const k = api.pick(CARDS);
        const col = c.n === 'TONTINE' ? '#FFC800' : '#1CB0F6';
        const card = document.createElement('div');
        card.className = 'mn-card';
        card.innerHTML = `<div class="inner" style="--cc:${col}"><b>${c.n}</b><p>${api.esc(k.t)}</p></div>`;
        stage.appendChild(card);
        J.s.card();
        if (J.g) J.g.timeline()
          .fromTo(card.firstChild, { rotationY: 180, scale: 0.5, opacity: 0 },
            { rotationY: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.6)' })
          .to(card.firstChild, { y: -4, duration: 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' });
        await api.sleep(1500);
        if (dead) { card.remove(); return; }

        if (k.go != null) {
          if (k.go === 0) { p.money += 200; drawMoney(); pay(null, p.i, 200); }
          p.pos = k.go; if (k.go === 15) p.skip = 1;
          placeTok(p); drawBoard();
        } else if (k.m === 'all') {
          P.forEach((o) => { if (o !== p && !o.out) { o.money -= 30; p.money += 30; } });
          drawMoney();
          P.forEach((o) => { if (o !== p && !o.out) pay(o.i, p.i, 30); });
        } else {
          p.money += k.m; drawMoney();
          if (k.m > 0) pay(null, p.i, k.m); else { J.count($('mv' + p.i), p.money - k.m, p.money, 0.6); J.s.bad(); }
        }
        msg(`<b>${c.n} :</b> ${api.esc(k.t)}`);
        if (J.g) J.g.to(card.firstChild, { y: 30, opacity: 0, scale: 0.8, duration: 0.3, onComplete: () => card.remove() });
        else card.remove();
        await api.sleep(500); return done();
      }

      // Le titre de propriété : un panneau qui monte du bas.
      async function offer(p, c) {
        if (p.money < c.px) { msg(`${NAMES[p.i]} n'a pas les moyens pour ${c.n}.`); await api.sleep(700); return done(); }
        if (p.i !== 0) {
          const want = LV === 0 ? Math.random() < 0.55
            : p.money - c.px > (LV === 2 ? 180 : 260) || groupNear(p.i, c.g);
          if (want) {
            p.money -= c.px; owner[p.pos] = p.i;
            drawBoard(); drawMoney(); J.count($('mv' + p.i), p.money + c.px, p.money, 0.5); J.s.coin();
            msg(`${NAMES[p.i]} achète <b>${c.n}</b>.`);
            botBuild(p);
          } else msg(`${NAMES[p.i]} laisse ${c.n}.`);
          await api.sleep(780); return done();
        }

        msg(`<b>${c.n}</b> est libre.`);
        const take = await deed(c, `ACHETER (${c.px})`, 'LAISSER');
        if (dead) return;
        if (take) {
          p.money -= c.px; owner[p.pos] = 0;
          drawBoard(); drawMoney();
          J.count($('mv0'), p.money + c.px, p.money, 0.5);
          J.s.coin(); J.burstEl(bd, { n: 18, colors: ['#FFC800', '#fff'], shapes: ['coin', 'circle'], spread: Math.PI * 2, speed: [160, 400], grav: 700 });
          msg(`Tu achètes <b>${c.n}</b>.`);
          if (hasGroup(0, c.g)) { J.banner('COULEUR COMPLÈTE', G[c.g], 'tu peux bâtir sur ' + c.g); J.s.level(); }
        }
        drawFoot();
        await api.sleep(420); return done();
      }

      function deed(c, okTxt, noTxt) {
        const d = document.createElement('div');
        d.className = 'mn-deed';
        d.innerHTML = `<div class="sheet" style="--cc:${G[c.g] || '#8C5A2B'}">
          <div class="band"></div>
          <b>${api.esc(c.n)}</b>
          <div class="rows">
            <span>Prix</span><em>${c.px}</em>
            <span>Loyer</span><em>${c.r}</em>
            <span>Couleur complète</span><em>${c.r * 2}</em>
            <span>Avec MAQUIS</span><em>${c.r * 2 * 3}</em>
          </div>
          <div class="row" style="gap:7px"><button class="btn3d ok" data-a="1" style="flex:1.5">${okTxt}</button>
          <button class="btn3d gh sm" data-a="0" style="flex:1">${noTxt}</button></div></div>`;
        stage.appendChild(d);
        J.pressable(d);
        if (J.g) J.g.fromTo(d.firstChild, { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' });
        return new Promise((res) => {
          d.querySelectorAll('[data-a]').forEach((b) => {
            b.onclick = () => {
              const v = b.dataset.a === '1';
              J.s.tap();
              if (J.g) J.g.to(d.firstChild, { y: 70, opacity: 0, duration: 0.24, onComplete: () => d.remove() });
              else d.remove();
              res(v);
            };
          });
        });
      }

      /* ---------------- bâtir ---------------- */
      // On ne bâtit que sur une couleur qu'on tient entièrement.
      const groupCases = (g) => CASES.map((c, i) => (c.g === g ? i : -1)).filter((i) => i >= 0);
      const hasGroup = (pi, g) => g && groupCases(g).every((i) => owner[i] === pi);
      const groupNear = (pi, g) => g && groupCases(g).some((i) => owner[i] === pi);
      function buildable(pi) {
        const out = [];
        CASES.forEach((c, i) => {
          if (c.t !== 'p' || owner[i] !== pi || lvl[i] >= 3) return;
          if (!hasGroup(pi, c.g)) return;
          if (P[pi].money < cost(i, lvl[i] + 1)) return;
          out.push(i);
        });
        return out;
      }

      function buildPanel() {
        const list = buildable(0);
        if (!list.length) return;
        const d = document.createElement('div');
        d.className = 'mn-deed';
        d.innerHTML = `<div class="sheet build">
          <b>Bâtir</b>
          <p class="sub">Tu tiens la couleur. Chaque étage multiplie le loyer.</p>
          <div class="bl">${list.map((i) => {
            const nx = lvl[i] + 1;
            return `<button class="bopt" data-i="${i}" style="--cc:${G[CASES[i].g]}">
              <span class="nm">${api.esc(CASES[i].n)}</span>
              <span class="st">${BUILD[nx].n} · loyer ×${BUILD[nx].mult}</span>
              <span class="pz">${cost(i, nx)}</span></button>`;
          }).join('')}</div>
          <button class="btn3d gh sm" data-a="0">FERMER</button></div>`;
        stage.appendChild(d);
        J.pressable(d);
        if (J.g) J.g.fromTo(d.firstChild, { y: 70, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.6)' });
        const close = () => { if (J.g) J.g.to(d.firstChild, { y: 70, opacity: 0, duration: 0.24, onComplete: () => d.remove() }); else d.remove(); };
        d.querySelector('[data-a="0"]').onclick = () => { J.s.tap(); close(); };
        d.querySelectorAll('.bopt').forEach((b) => {
          b.onclick = () => {
            const i = +b.dataset.i, nx = lvl[i] + 1, pr = cost(i, nx);
            if (P[0].money < pr) { J.s.bad(); J.shake(b, 0.5); return; }
            P[0].money -= pr; lvl[i] = nx;
            drawBoard(); drawMoney(); J.count($('mv0'), P[0].money + pr, P[0].money, 0.5);
            J.s.level();
            const cell = bd.querySelectorAll('.cs')[i];
            if (cell) { J.burstEl(cell, { n: 16, colors: [BUILD[nx].col, '#fff'], spread: Math.PI * 2, speed: [140, 360], grav: 700 }); J.punch(bd, 1.05); }
            J.banner(BUILD[nx].n, BUILD[nx].col, CASES[i].n + ' · loyer ×' + BUILD[nx].mult);
            close(); drawFoot();
          };
        });
      }

      // Les bots bâtissent dès qu'ils peuvent, d'autant plus vite qu'ils sont forts.
      function botBuild(p) {
        const list = buildable(p.i);
        if (!list.length) return;
        const keep = LV === 2 ? 150 : LV === 1 ? 300 : 450;
        const i = list[0], pr = cost(i, lvl[i] + 1);
        if (p.money - pr < keep) return;
        p.money -= pr; lvl[i]++;
        drawBoard(); drawMoney();
        J.s.tap();
        msg(`${NAMES[p.i]} monte un <b>${BUILD[lvl[i]].n}</b> à ${CASES[i].n}.`);
      }

      /* ---------------- enchaînement des tours ---------------- */
      function done() {
        if (dead) return;
        const p = P[turn];
        if (p.money < 0) {
          p.out = true;
          owner.forEach((o, i) => { if (o === p.i) { owner[i] = -1; lvl[i] = 0; } });
          J.s.lose();
          const t = $('tok' + p.i); if (t && J.g) J.g.to(t, { scale: 0, opacity: 0, duration: 0.4, ease: 'back.in(2)' });
          msg(`<b>${NAMES[p.i]} est ruiné</b> et quitte la partie.`);
          J.banner(NAMES[p.i] + ' est ruiné', '#FF4B4B');
          drawBoard();
        }
        drawMoney();
        const live = P.filter((x) => !x.out);
        if (live.length <= 1 || (turn === 3 && round + 1 >= MAXT)) return finish();
        api.timer(nextTurn, 650);
      }
      function nextTurn() {
        if (dead) return;
        let guard = 0;
        do { turn = (turn + 1) % 4; if (turn === 0) round++; guard++; } while (P[turn].out && guard < 9);
        if (P[turn].skip) {
          P[turn].skip = 0; msg(`${NAMES[turn]} passe son tour (contrôle).`);
          drawMoney(); return api.timer(nextTurn, 750);
        }
        busy = false;
        drawBoard(); drawMoney(); drawFoot();
        if (turn !== 0) { api.thinking(true); api.timer(() => { api.thinking(false); roll(); }, 600); }
        else J.banner('À TOI', '#F77F00');
      }
      function worth(p) { let s = p.money; owner.forEach((o, i) => { if (o === p.i) s += CASES[i].px + (lvl[i] ? cost(i, lvl[i]) : 0); }); return s; }

      function finish() {
        if (dead) return;
        dead = true;
        const live = P.filter((x) => !x.out);
        const best = live.reduce((a, b) => (worth(a) >= worth(b) ? a : b), live[0]);
        const mine = worth(P[0]);
        const rank = P.slice().sort((a, b) => (a.out ? -1 : worth(a)) - (b.out ? -1 : worth(b))).reverse();
        const place = rank.findIndex((p) => p.i === 0);
        api.end({
          win: best.i === 0, score: P[0].out ? 0 : mine, scoreLabel: 'de patrimoine',
          stars: P[0].out ? 0 : [3, 2, 1, 0][place],
          title: best.i === 0 ? 'Tu as racheté Babi !' : NAMES[best.i] + ' a racheté Babi',
          text: rank.map((p) => `${NAMES[p.i]} ${p.out ? '✕' : worth(p)}`).join(' · '),
          emoji: best.i === 0 ? '🏆' : '🏙️',
        });
      }

      /* ---------------- démarrage ---------------- */
      drawBoard(); makeToks(); drawMoney(); drawFoot();
      if (J.g) J.g.fromTo(bd.querySelectorAll('.cs'), { opacity: 0, scale: 0.6 },
        { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(2)', stagger: 0.025, clearProps: 'transform,opacity' });
      const onResize = () => P.forEach((p) => placeTok(p, true));
      addEventListener('resize', onResize);

      return { destroy() { dead = true; removeEventListener('resize', onResize); wrap.remove(); } };
    },
  });
})();
