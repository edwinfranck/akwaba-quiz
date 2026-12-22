/* GBANGBAN — notre relecture du Uno.
   Deux choses le rendent différent :
   1) LE SAUT : si tu as exactement la même carte que celle qui vient d'être posée,
      tu la poses hors de ton tour et la main revient à toi. C'est la règle de cour.
   2) KPÊ ! : au lieu de crier « Uno », tu tapes KPÊ quand il te reste une carte.
      Si tu oublies, un bot te dénonce et tu pioches deux.

   Côté image : les cartes sont de vraies cartes — cadre blanc, face colorée,
   reflet, index aux coins. La main s'ouvre en éventail, la carte jouée
   VOLE jusqu'au talon et la pile s'épaissit à chaque tour. */

(() => {
  const FAM = [
    { n: 'PAGNE', c: '#F77F00', d: '#A34F00', g: '▦' },
    { n: 'CAURI', c: '#1CB0F6', d: '#0A6FA3', g: '✦' },
    { n: 'TAM-TAM', c: '#00A86B', d: '#00603C', g: '◉' },
    { n: 'PALME', c: '#A560F0', d: '#6B2EB0', g: '❋' },
  ];
  const LBL = { skip: 'BLOQUÉ', rev: 'DEMI-TOUR', d2: '+2', wild: 'WORO', d4: '+4' };
  // Les symboles des cartes spéciales, dessinés dans une boîte de 20 centrée
  // sur l'origine. On les met à l'échelle selon l'endroit où ils servent.
  const SYM = {
    skip: (c) => `<g stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round">
      <circle cx="0" cy="0" r="8"/><line x1="-5.7" y1="5.7" x2="5.7" y2="-5.7"/></g>`,
    rev: (c) => `<g fill="${c}">
      <path d="M-6.4 -1.2 A6.4 6.4 0 0 1 6.4 -1.2" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
      <path d="M6.4 4.2 L2.7 -2.6 L10.1 -2.6Z"/>
      <path d="M6.4 1.2 A6.4 6.4 0 0 1 -6.4 1.2" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
      <path d="M-6.4 -4.2 L-10.1 2.6 L-2.7 2.6Z"/></g>`,
    wild: () => `<g>${FAM.map((q, k) => `<path d="M0 0 L${8.4 * Math.cos((k * 90 - 45) * Math.PI / 180)} ${8.4 * Math.sin((k * 90 - 45) * Math.PI / 180)}
      A8.4 8.4 0 0 1 ${8.4 * Math.cos((k * 90 + 45) * Math.PI / 180)} ${8.4 * Math.sin((k * 90 + 45) * Math.PI / 180)} Z" fill="${q.c}"/>`).join('')}</g>`,
  };
  const sym = (v, x, y, sc, col) => (SYM[v] ? `<g transform="translate(${x},${y}) scale(${sc})">${SYM[v](col)}</g>` : '');
  // ce que fait chaque carte spéciale, écrit sur la carte elle-même
  const EFF = { skip: 'il saute son tour', rev: 'le sens change', d2: 'il pioche 2',
                wild: 'tu choisis la famille', d4: 'il pioche 4' };
  const NAMES = ['Toi', 'Kouassi', 'Aya', 'Zié'];
  const PCOL = ['#F77F00', '#1CB0F6', '#00A86B', '#A560F0'];

  /* ---- le dessin d'une carte ----
     Cadre blanc, face colorée, reflet en diagonale, pastille centrale,
     index aux deux coins. Tout tient dans un viewBox 70×104. */
  function cardSvg(c) {
    const f = c.f >= 0 ? FAM[c.f] : { c: '#2A2A3A', d: '#0E0E16', g: '✺' };
    const num = typeof c.v === 'number';
    const txt = num ? c.v : (c.v === 'd2' ? '+2' : c.v === 'd4' ? '+4' : '');
    const fs = num ? 34 : 27;
    const idx = num ? c.v : (c.v === 'd2' ? '+2' : c.v === 'd4' ? '+4' : '');
    return `<svg viewBox="0 0 70 104" class="cdsvg" preserveAspectRatio="none">
      <rect x="0" y="0" width="70" height="104" rx="11" fill="#fff"/>
      <rect x="3.6" y="3.6" width="62.8" height="96.8" rx="8" fill="${f.c}"/>
      ${c.f < 0 ? `<g>${FAM.map((q, k) => `<path d="M35 52 L${35 + 30 * Math.cos((k * 90 - 45) * Math.PI / 180)} ${52 + 44 * Math.sin((k * 90 - 45) * Math.PI / 180)} L${35 + 30 * Math.cos((k * 90 + 45) * Math.PI / 180)} ${52 + 44 * Math.sin((k * 90 + 45) * Math.PI / 180)} Z" fill="${q.c}" opacity=".9"/>`).join('')}</g>` : ''}
      <ellipse cx="35" cy="52" rx="24.5" ry="31" transform="rotate(-20 35 52)" fill="#fff"/>
      ${txt ? `<text class="big" x="35" y="52" font-size="${fs}" fill="${f.d}">${txt}</text>`
        : sym(c.v, 35, 52, 1.78, f.d)}
      <path d="M3.6 3.6 H66.4 V30 Q35 50 3.6 28 Z" fill="#fff" opacity=".16"/>
      ${idx ? `<text class="ix" x="9" y="17" font-size="12" fill="#fff">${idx}</text>
        <text class="ix" x="61" y="95" font-size="12" fill="#fff">${idx}</text>`
        : `${sym(c.v, 10, 15, 0.5, '#fff')}${sym(c.v, 60, 89, 0.5, '#fff')}`}
    </svg>`;
  }
  // Le dos : un tissage de pagne. Pas de logo, pas de texte collé dessus.
  const backSvg = (() => {
    const C = ['#F77F00', '#1CB0F6', '#00A86B', '#E8368F'];
    let w = '';
    for (let i = -7; i < 14; i++) {                 // bandes diagonales croisées
      const x = i * 9;
      w += `<path d="M${x} -10 L${x + 7} -10 L${x + 7 + 52} 114 L${x + 52} 114Z" fill="${C[(i + 7) % 4]}" opacity=".5"/>`;
      w += `<path d="M${x} 114 L${x + 7} 114 L${x + 7 + 52} -10 L${x + 52} -10Z" fill="${C[(i + 9) % 4]}" opacity=".28"/>`;
    }
    return `<svg viewBox="0 0 70 104" class="cdsvg" preserveAspectRatio="none">
      <defs><clipPath id="gbBk"><rect x="4.4" y="4.4" width="61.2" height="95.2" rx="7.5"/></clipPath></defs>
      <rect x="0" y="0" width="70" height="104" rx="11" fill="#fff"/>
      <rect x="4.4" y="4.4" width="61.2" height="95.2" rx="7.5" fill="#20243A"/>
      <g clip-path="url(#gbBk)">${w}</g>
      <rect x="4.4" y="4.4" width="61.2" height="95.2" rx="7.5" fill="none"
        stroke="rgba(255,255,255,.22)" stroke-width="1.4"/>
      <g transform="translate(35 52)">
        <path d="M0 -21 L15 0 L0 21 L-15 0Z" fill="#20243A"/>
        <path d="M0 -21 L15 0 L0 21 L-15 0Z" fill="none" stroke="#FFC800" stroke-width="1.6"/>
        <path d="M0 -11 L8 0 L0 11 L-8 0Z" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.2"/>
        <circle cx="0" cy="0" r="3.1" fill="#FFC800"/>
      </g></svg>`;
  })();

  Hub.register({
    id: 'gbangban', name: 'GBANGBAN', glyph: '🃏', origin: 'Relecture ivoirienne du Uno', color: '#E8368F',
    family: 'cartes', players: '1 vs 3 bots', levels: ['Facile', 'Moyen', 'Vicieux'],
    sub: 'Le Uno, mais avec le saut et le KPÊ.',
    rules: `<b>Le but :</b> vider ta main le premier.
      <ul><li>Tu poses une carte de la <b>même famille</b> ou du <b>même chiffre</b>.</li>
      <li><b>LE SAUT :</b> si tu as exactement la même carte que celle qui vient d'être posée
      (même famille <i>et</i> même valeur), tu peux la poser <b>hors de ton tour</b> — et la main revient à toi.</li>
      <li><b>KPÊ !</b> : quand il te reste une carte, tape KPÊ. Si tu oublies, tu pioches deux.</li>
      <li>Familles : Pagne, Cauri, Tam-tam, Palme. Spéciales : Bloqué, Demi-tour, +2, Woro (joker), +4.</li></ul>`,

    start(stage, api) {
      const LV = api.level;
      let deck = [], disc = [], hands = [[], [], [], []], turn = 0, dir = 1, dead = false;
      let cur = null, curFam = 0, busy = false, jumpWin = null, kpeNeeded = false, kpeTimer = null;

      FAM.forEach((f, i) => {
        deck.push({ f: i, v: 0 });
        for (let v = 1; v <= 9; v++) { deck.push({ f: i, v }); deck.push({ f: i, v }); }
        ['skip', 'rev', 'd2'].forEach((v) => { deck.push({ f: i, v }); deck.push({ f: i, v }); });
      });
      for (let i = 0; i < 4; i++) { deck.push({ f: -1, v: 'wild' }); deck.push({ f: -1, v: 'd4' }); }
      deck = api.shuffle(deck);
      for (let p = 0; p < 4; p++) hands[p] = deck.splice(0, 7);
      while (deck[0].f < 0 || typeof deck[0].v !== 'number') deck.push(deck.shift());
      cur = deck.shift(); curFam = cur.f; disc.push(cur);

      const wrap = document.createElement('div');
      wrap.className = 'gb-stage';
      wrap.innerHTML = `
        <div class="bots-row" id="bots"></div>
        <div class="gb-table" id="table">
          <div class="gb-deckwrap">
          <div class="gb-deck" id="deckEl"><i class="b3"></i><i class="b2"></i><span class="top">${backSvg}</span></div>
          <span class="gb-deckn">pioche · <b id="deckN"></b></span>
        </div>
          <div class="gb-pile" id="pile"></div>
          <div class="gb-side">
            <div class="gb-fam" id="famchip"></div>
            <button class="gb-help" id="helpb" aria-label="Les cartes spéciales">?</button>
          </div>
        </div>
        <div id="jump" class="gb-jump"></div>
        <div class="hand" id="hand"></div>
        <div class="gb-fly" id="fly"></div>`;
      stage.insertBefore(wrap, stage.firstChild);
      const $ = (i) => document.getElementById(i);
      const handEl = $('hand'), pileEl = $('pile'), flyEl = $('fly');

      const playable = (c) => c.f < 0 || c.f === curFam || (typeof c.v === typeof cur.v && c.v === cur.v);
      const same = (a, b) => a.f === b.f && a.v === b.v && a.f >= 0;

      /* ---------------- la pile : elle s'épaissit ---------------- */
      function drawPile() {
        const last = disc.slice(-6);
        const base = disc.length - last.length;
        pileEl.innerHTML = last.map((c, i) => {
          const n = base + i;                        // index stable : la carte ne bouge plus une fois posée
          const r = ((n * 73) % 23) - 11, dx = ((n * 29) % 13) - 6, dy = ((n * 17) % 11) - 5;
          return `<span class="cd pl" style="--r:${r}deg;--dx:${dx}px;--dy:${dy}px;--z:${i}">${cardSvg(c)}</span>`;
        }).join('');
        const f = FAM[curFam];
        $('famchip').innerHTML = `<span style="background:${f.c}">${f.n}</span>`;
        $('deckN').textContent = deck.length;
      }

      /* ---------------- la main en éventail ---------------- */
      function drawHand() {
        handEl.innerHTML = hands[0].map((c, i) => {
          const ok = turn === 0 && !busy && playable(c);
          return `<span class="cd hc ${ok ? 'play' : 'dis'}" data-i="${i}">${cardSvg(c)}</span>`;
        }).join('');
        fan();
        handEl.querySelectorAll('.cd').forEach((e) => { e.onclick = () => tap(+e.dataset.i); });
      }
      // Les cartes s'ouvrent en éventail. On calcule l'écart à partir de la
      // place réellement disponible : une carte inclinée occupe plus large
      // qu'une carte droite, et sept cartes ne doivent jamais sortir de l'écran.
      function fan(anim) {
        const els = [...handEl.children], n = els.length;
        if (!n) return;
        const avail = (handEl.clientWidth || 340) - 10;
        const CW = 70, CH = 104;
        let spread = Math.min(7, 54 / Math.max(1, n));          // inclinaison par carte
        let step;
        for (let pass = 0; pass < 4; pass++) {
          const tm = (n - 1) / 2 * spread * Math.PI / 180;       // inclinaison de la carte la plus à l'extérieur
          const halfCard = (CW * Math.cos(tm) + CH * Math.sin(tm)) / 2;
          step = n > 1 ? (avail / 2 - halfCard) / ((n - 1) / 2) : 0;
          if (step >= 16 || spread <= 2) break;
          spread -= 1.5;                                          // trop serré : on couche moins les cartes
        }
        step = Math.max(13, Math.min(44, step));
        els.forEach((e, i) => {
          const k = i - (n - 1) / 2;
          // une carte jouable sort de l'éventail : on voit d'un coup d'œil
          // ce qu'on peut poser, sans lire les sept cartes
          const lift = e.classList.contains('play') ? -15 : 0;
          const to = { x: k * step, rotation: k * spread, y: k * k * 1.5 + lift,
            zIndex: i, transformOrigin: '50% 50%' };
          if (J.g) { if (anim) J.g.to(e, { ...to, duration: 0.35, ease: 'back.out(1.4)' }); else J.g.set(e, to); }
        });
      }

      /* ---------------- bandeaux ---------------- */
      function drawTop() {
        $('bots').innerHTML = [1, 2, 3].map((p) => `<div class="bot-chip${turn === p ? ' turn' : ''}" id="bc${p}" style="--pc:${PCOL[p]}">
          <span class="n">${NAMES[p]}</span>
          <span class="mini">${Array.from({ length: Math.min(hands[p].length, 7) }, () => '<i></i>').join('')}</span>
          <span class="c">${hands[p].length}</span></div>`).join('');
        api.setStatus(`<span class="who"><span class="pip" style="background:${PCOL[turn]}"></span>${NAMES[turn]}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${dir > 0 ? '▶ sens normal' : '◀ demi-tour'}</span>
          <span class="sc">${hands[0].length}</span>`);
      }
      function drawFoot() {
        const can = hands[0].some(playable);
        api.setFoot(turn === 0 && !busy
          ? `<div class="row" style="width:100%;gap:7px">
              ${can ? '<p class="hint" style="flex:1;margin:0">Pose une carte de la même famille ou du même chiffre.</p>'
                    : '<button class="btn3d sky" id="pio" style="flex:1">PIOCHER</button>'}
              ${hands[0].length === 1 && kpeNeeded ? '<button class="btn3d kpe" id="kpe" style="flex:1">KPÊ !</button>' : ''}
            </div>`
          : `<p class="hint" style="margin:0">${busy ? '…' : NAMES[turn] + ' joue'}</p>`);
        const pio = $('pio'); if (pio) pio.onclick = () => drawCard(0, 1, true);
        const kp = $('kpe'); if (kp) kp.onclick = sayKpe;
        const hb = $('helpb'); if (hb) hb.onclick = legend;
      }
      function draw() { drawTop(); drawPile(); drawHand(); drawFoot(); }

      // À quoi servent les cartes spéciales : on peut les revoir à tout moment.
      function legend() {
        J.s.tap();
        const demo = [{ f: 0, v: 'skip' }, { f: 1, v: 'rev' }, { f: 2, v: 'd2' },
          { f: -1, v: 'wild' }, { f: -1, v: 'd4' }];
        const TX = {
          skip: 'Le joueur suivant <b>saute son tour</b>.',
          rev: 'Le sens du jeu <b>s\'inverse</b>.',
          d2: 'Le suivant <b>pioche 2 cartes</b> et saute son tour.',
          wild: 'Elle se pose sur n\'importe quoi. <b>Tu choisis la famille</b> qui suit.',
          d4: 'Elle se pose sur n\'importe quoi. Le suivant <b>pioche 4</b>.',
        };
        const d = document.createElement('div');
        d.className = 'gb-legend';
        d.innerHTML = `<div class="sheet">
          <b>Les cartes spéciales</b>
          <div class="rows">${demo.map((c) => `<div class="lrow">
            <span class="cd mini">${cardSvg(c)}</span>
            <span class="t"><em>${LBL[c.v]}</em>${TX[c.v]}</span></div>`).join('')}</div>
          <div class="lrow extra"><span class="kp">KPÊ</span>
            <span class="t">Quand il ne te reste <b>qu'une carte</b>, tape KPÊ dans les 3 secondes. Sinon tu pioches 2.</span></div>
          <button class="btn3d sm" data-a="0">FERMER</button></div>`;
        (api.wrap || stage).appendChild(d);
        J.pressable(d);
        if (J.g) J.g.fromTo(d.firstChild, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, ease: 'back.out(1.6)' });
        d.querySelector('[data-a="0"]').onclick = () => {
          J.s.tap();
          if (J.g) J.g.to(d.firstChild, { y: 60, opacity: 0, duration: 0.22, onComplete: () => d.remove() });
          else d.remove();
        };
      }

      /* ---------------- la carte qui vole ----------------
         Un clone part de l'endroit réel et atterrit sur le talon.
         C'est ce vol qui dit « cette carte-là vient de là ».            */
      function fly(fromEl, card, faceUp, cb, srcW) {
        if (!J.g || !fromEl) { cb && cb(); return; }
        const w = flyEl.getBoundingClientRect();
        const a = fromEl.getBoundingClientRect();
        const b = pileEl.getBoundingClientRect();
        // La carte en main est INCLINÉE : son rectangle écran est plus large
        // qu'elle. On prend sa taille non tournée, sinon le clone s'étire.
        const CW = srcW || fromEl.offsetWidth || 70, CH = Math.round(CW * 104 / 70);
        const acx = a.left + a.width / 2 - w.left, acy = a.top + a.height / 2 - w.top;
        const bcx = b.left + b.width / 2 - w.left, bcy = b.top + b.height / 2 - w.top;
        const el = document.createElement('span');
        el.className = 'cd flying';
        el.innerHTML = faceUp ? cardSvg(card) : backSvg;
        el.style.cssText = `left:${acx - CW / 2}px;top:${acy - CH / 2}px;width:${CW}px;height:${CH}px`;
        flyEl.appendChild(el);
        J.g.timeline({ onComplete: () => { el.remove(); cb && cb(); } })
          .fromTo(el, { scale: 1, rotation: 0 },
            { x: bcx - acx, y: bcy - acy, rotation: J.rnd(-13, 13),
              scale: b.width / CW, duration: 0.34, ease: 'power2.inOut' })
          .add(() => { J.s.card(); J.punch(pileEl, 1.09); });
      }
      // une carte piochée part du talon et rejoint la main
      function flyFromDeck(toEl, cb) {
        if (!J.g || !toEl) { cb && cb(); return; }
        const w = flyEl.getBoundingClientRect();
        const dk = $('deckEl'), a = dk.getBoundingClientRect(), b = toEl.getBoundingClientRect();
        const CW = dk.offsetWidth || 72, CH = Math.round(CW * 104 / 70);
        const acx = a.left + a.width / 2 - w.left, acy = a.top + a.height / 2 - w.top;
        const bcx = b.left + b.width / 2 - w.left, bcy = b.top + b.height / 2 - w.top;
        const el = document.createElement('span');
        el.className = 'cd flying';
        el.innerHTML = backSvg;
        el.style.cssText = `left:${acx - CW / 2}px;top:${acy - CH / 2}px;width:${CW}px;height:${CH}px`;
        flyEl.appendChild(el);
        J.g.to(el, {
          x: bcx - acx, y: bcy - acy, scale: 0.62, rotation: J.rnd(-10, 10),
          duration: 0.3, ease: 'power2.out',
          onComplete: () => { el.remove(); cb && cb(); },
        });
        J.s.card();
      }

      /* ---------------- mécanique ---------------- */
      function reshuffle() {
        if (deck.length) return;
        const top = disc.pop();
        deck = api.shuffle(disc.map((c) => (c.f < 0 ? { f: -1, v: c.v } : c)));
        disc = [top];
      }
      function drawCard(p, n, thenPass) {
        reshuffle();
        const target = p === 0 ? handEl : $('bc' + p);
        for (let i = 0; i < n; i++) {
          reshuffle();
          if (deck.length) hands[p].push(deck.shift());
          api.timer(() => flyFromDeck(target), i * 130);
        }
        if (p === 0) kpeNeeded = false;
        api.timer(() => { if (!dead) draw(); }, n * 130 + 180);
        if (thenPass) { busy = true; api.timer(() => { if (dead) return; busy = false; advance(1); }, n * 130 + 420); }
      }

      function playCard(p, idx, famChoice) {
        const c = hands[p][idx];
        if (!c) return;                       // index périmé : la main a déjà changé
        hands[p].splice(idx, 1);
        const src = p === 0 ? handEl.querySelector(`[data-i="${idx}"]`) : $('bc' + p);
        fly(src, c, true, null, p === 0 ? 70 : 46);
        if (src && p === 0) src.style.visibility = 'hidden';

        cur = c; disc.push(c);
        curFam = c.f < 0 ? (famChoice != null ? famChoice : api.rnd(4)) : c.f;
        J.buzz(10);

        let skip = 0;
        if (c.v === 'rev') { dir = -dir; J.s.whoosh(); J.banner('DEMI-TOUR', '#1CB0F6'); }
        if (c.v === 'skip') { skip = 1; J.s.bad(); J.banner('BLOQUÉ', '#FF4B4B', NAMES[((p + dir) % 4 + 4) % 4] + ' saute son tour'); }
        if (c.v === 'd2') { const n = (p + dir + 4) % 4; api.timer(() => drawCard(n, 2), 340); skip = 1; J.banner('+2', '#FF4B4B', 'pour ' + NAMES[n]); }
        if (c.v === 'd4') { const n = (p + dir + 4) % 4; api.timer(() => drawCard(n, 4), 340); skip = 1; J.banner('+4 GROS BRAS', '#FF4B4B', 'pour ' + NAMES[n]); }

        if (hands[p].length === 1) {
          if (p === 0) { kpeNeeded = true; startKpe(); }
          else api.timer(() => J.banner(NAMES[p] + ' : KPÊ !', '#FFC800'), 260);
        }
        api.timer(() => { if (!dead) draw(); }, 360);
        if (!hands[p].length) return api.timer(() => finish(p), 420);
        api.timer(() => { if (!dead) offerJump(p, c, skip); }, 380);
      }

      /* ---------------- LE SAUT ---------------- */
      function offerJump(from, c, skip) {
        const myIdx = hands[0].findIndex((x) => same(x, c));
        const botJumpers = [1, 2, 3].filter((p) => p !== from && hands[p].some((x) => same(x, c)));
        const botWill = botJumpers.filter(() => Math.random() < [0.35, 0.7, 0.95][LV]);
        if (from !== 0 && myIdx >= 0) {
          busy = true;
          $('jump').innerHTML = `<button class="btn3d re jumpb" id="jb">SAUTER — tu as la même carte<i class="bar"></i></button>`;
          const bar = $('jb').querySelector('.bar');
          if (J.g) J.g.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: 2.2, ease: 'none', transformOrigin: 'left' });
          $('jb').onclick = () => {
            clearJump();
            const i = hands[0].findIndex((x) => same(x, c));
            if (i < 0) { busy = false; return advance(1 + skip, from); }
            turn = 0; playCard(0, i);
          };
          J.s.tock();
          jumpWin = api.timer(() => {
            clearJump();
            if (botWill.length) return doBotJump(botWill[0], c, skip, from);
            busy = false; advance(1 + skip, from);
          }, 2200);
          return;
        }
        if (botWill.length) { busy = true; return api.timer(() => doBotJump(botWill[0], c, skip, from), 700); }
        advance(1 + skip, from);
      }
      function doBotJump(p, c, skip, from) {
        clearJump();
        J.banner(NAMES[p] + ' SAUTE !', '#FF4B4B', 'même carte');
        J.s.zap(); J.shake(api.wrap, 0.5);
        turn = p; busy = false;
        const i = hands[p].findIndex((x) => same(x, c));
        if (i < 0) { advance(1 + skip, from); return; }
        api.timer(() => { if (!dead) playCard(p, i); }, 520);
      }
      function clearJump() { const j = $('jump'); if (j) j.innerHTML = ''; if (jumpWin) { clearTimeout(jumpWin); jumpWin = null; } }

      /* ---------------- KPÊ ---------------- */
      function startKpe() {
        if (kpeTimer) clearTimeout(kpeTimer);
        kpeTimer = api.timer(() => {
          if (dead || !kpeNeeded || hands[0].length !== 1) return;
          kpeNeeded = false;
          J.banner('Tu as oublié KPÊ !', '#FF4B4B', '+2 cartes');
          J.s.bad(); J.shake(api.wrap, 0.7); drawCard(0, 2);
        }, 3200);
      }
      function sayKpe() {
        kpeNeeded = false;
        if (kpeTimer) clearTimeout(kpeTimer);
        J.s.win(); J.banner('KPÊ !', '#FFC800');
        J.burstEl(handEl, { n: 24, spread: Math.PI * 1.4, speed: [240, 560], grav: 900 });
        draw();
      }

      function advance(n, from) {
        if (dead) return;
        const base = from != null ? from : turn;
        turn = ((base + dir * n) % 4 + 4) % 4;
        busy = false;
        draw();
        if (turn === 0) J.banner('À TOI', '#F77F00');
        else api.timer(botTurn, 700);
      }

      function botTurn() {
        if (dead || turn === 0) return;
        const p = turn;
        const can = hands[p].map((c, i) => ({ c, i })).filter((x) => playable(x.c));
        if (!can.length) {
          drawCard(p, 1);
          api.timer(() => {
            if (dead) return;
            const j = hands[p].findIndex(playable);
            if (j >= 0 && LV > 0) playCard(p, j); else advance(1);
          }, 520);
          return;
        }
        let best = can[0];
        if (LV === 0) best = api.pick(can);
        else {
          let bv = -1e9;
          const nextP = ((p + dir) % 4 + 4) % 4;
          can.forEach((x) => {
            let v = 0;
            if (typeof x.c.v !== 'number') v += 6;
            if (x.c.v === 'd4') v += 9; if (x.c.v === 'd2') v += 7;
            if (LV >= 2 && hands[nextP].length <= 2 && (x.c.v === 'd2' || x.c.v === 'd4' || x.c.v === 'skip')) v += 16;
            if (x.c.f < 0) v -= 4;
            v += hands[p].filter((y) => y.f === x.c.f).length * 1.4;
            if (v > bv) { bv = v; best = x; }
          });
        }
        let fam = null;
        if (best.c.f < 0) {
          const cnt = [0, 0, 0, 0]; hands[p].forEach((y) => { if (y.f >= 0) cnt[y.f]++; });
          fam = cnt.indexOf(Math.max(...cnt));
        }
        playCard(p, best.i, fam);
      }

      function tap(i) {
        if (turn !== 0 || busy || dead) return;
        const c = hands[0][i];
        if (!c) return;                       // la carte n'est plus en main
        const el = handEl.querySelector(`[data-i="${i}"]`);
        if (!playable(c)) {
          J.s.bad();
          if (J.g && el) J.g.fromTo(el, { rotation: J.g.getProperty(el, 'rotation') - 7 },
            { rotation: J.g.getProperty(el, 'rotation'), duration: 0.45, ease: 'shiver' });
          return;
        }
        if (c.f < 0) {   // un joker : il faut choisir la famille
          busy = true; drawFoot();
          api.setFoot(`<div class="row" style="width:100%;gap:5px">${FAM.map((f, k) =>
            `<button class="btn3d sm" data-f="${k}" style="flex:1;--c:${f.c};--cd:${f.d};font-size:12px">${f.n}</button>`).join('')}</div>`);
          J.pressable(api.foot);
          api.foot.querySelectorAll('[data-f]').forEach((b) => {
            b.onclick = () => { J.s.sel(); busy = false; playCard(0, i, +b.dataset.f); };
          });
          return;
        }
        playCard(0, i);
      }

      function finish(p) {
        if (dead) return;
        dead = true;
        api.end({
          win: p === 0, stars: p === 0 ? 3 : hands[0].length <= 2 ? 1 : 0,
          title: p === 0 ? 'Main vide !' : NAMES[p] + ' a fini',
          text: p === 0 ? 'Tu as posé ta dernière carte.' : `Il te restait ${hands[0].length} cartes.`,
          emoji: p === 0 ? '🏆' : '🃏',
        });
      }

      draw();
      if (J.g) J.g.fromTo(handEl.children, { y: 130, opacity: 0 },
        { y: (i) => Math.pow(i - (hands[0].length - 1) / 2, 2) * 2.2, opacity: 1, duration: 0.5, ease: 'back.out(1.4)', stagger: 0.05 });
      if (turn !== 0) api.timer(botTurn, 800);
      const onResize = () => fan();
      addEventListener('resize', onResize);
      return {
        destroy() { dead = true; if (kpeTimer) clearTimeout(kpeTimer); removeEventListener('resize', onResize); wrap.remove(); },
      };
    },
  });
})();
