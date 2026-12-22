/* LE VILLAGE — loup-garou contre des bots.
   La vraie question posée : est-ce qu'un bot peut mentir, accuser et se défendre de façon crédible ?
   Chaque bot tient un tableau de soupçons qu'il met à jour sur les votes, les morts et les accusations.
   Les sorciers connaissent leurs complices et poussent un bouc émissaire. */

(() => {
  const NAMES = ['Aya', 'Kouassi', 'Zié', 'Awa', 'Drissa', 'Mariam', 'Konan'];
  const AV = ['👩🏾', '🧑🏾', '👨🏿', '👩🏿‍🦱', '🧔🏾', '👩🏾‍🦰', '👴🏾'];
  const ROLE = {
    sorcier: { n: 'Sorcier', e: '🜸', c: '#FF4B4B',
      m: 'La nuit, tu désignes qui meurt. Le jour, tu joues au villageois innocent.' },
    feticheur: { n: 'Féticheur', e: '👁', c: '#A560F0',
      m: 'Chaque nuit, tu vois le vrai visage d\'une personne. À toi de t\'en servir sans te griller.' },
    guerisseuse: { n: 'Guérisseuse', e: '🧪', c: '#00A86B',
      m: 'Deux potions : une pour sauver, une pour tuer. Une seule fois chacune.' },
    villageois: { n: 'Villageois', e: '🏠', c: '#1CB0F6',
      m: 'Tu n\'as que ta tête et ta voix. Écoute, recoupe, et fais chasser les sorciers.' },
  };

  Hub.register({
    id: 'village', name: 'LE VILLAGE', glyph: '🌙', origin: 'Loup-garou, version village', color: '#4A3A8C',
    family: 'cartes', players: '1 vs 6 bots', levels: ['Naïfs', 'Normaux', 'Retors'],
    sub: 'Des bots qui mentent, accusent et se défendent.',
    rules: `<b>Le but :</b> si tu es villageois, démasquer les 2 sorciers. Si tu es sorcier, survivre.
      <ul><li>7 habitants : <b>2 sorciers</b>, 1 féticheur, 1 guérisseuse, 3 villageois. Ton rôle est tiré au sort.</li>
      <li><b>La nuit</b>, les sorciers tuent, le féticheur regarde une carte, la guérisseuse peut sauver.</li>
      <li><b>Le jour</b>, tout le monde parle, puis on vote. Le plus désigné est chassé, et son rôle est révélé.</li></ul>
      <p style="margin-top:8px;color:var(--mut);font-size:12.5px">C'est le plus risqué du lot : tout repose sur la crédibilité des bots. Teste-le et dis-moi s'ils tiennent la route.</p>`,
    start(stage, api) {
      const LV = api.level, N = 7;
      const me = 0;
      let roles = [], alive = [], day = 0, dead = false, phase = '';
      let susp = [], seen = [], healUsed = false, poisonUsed = false, scapegoat = null;
      let votes = [], selecting = null, onPick = null;

      // --- distribution ---
      const bag = api.shuffle(['sorcier', 'sorcier', 'feticheur', 'guerisseuse', 'villageois', 'villageois', 'villageois']);
      roles = bag.slice();
      alive = new Array(N).fill(true);
      susp = Array.from({ length: N }, () => new Array(N).fill(0));
      seen = Array.from({ length: N }, () => ({}));
      const sorciers = () => roles.map((r, i) => (r === 'sorcier' ? i : -1)).filter((i) => i >= 0);
      const aliveList = () => roles.map((_, i) => i).filter((i) => alive[i]);
      const aliveSorciers = () => sorciers().filter((i) => alive[i]);
      let myRole = roles[me];       // fixé pour de bon au tirage

      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:100%;display:flex;flex-direction:column;gap:9px;flex:1;min-height:0';
      wrap.className = 'vl-stage isnight';
      wrap.innerHTML = `<div class="vl-sky night" id="sky">
          <i class="moon"></i>${Array.from({ length: 14 }, (_, k) =>
            `<i class="st" style="--x:${(k * 37) % 97}%;--y:${(k * 53) % 62}%;--d:${(k % 5) * .4}s"></i>`).join('')}
        </div>
        <div class="row" style="justify-content:center"><span class="vl-phase" id="phase">NUIT 1</span></div>
        <div class="vl-grid" id="grid"></div>
        <div class="vl-log scroll" id="log"></div>`;
      stage.insertBefore(wrap, stage.firstChild);
      const $ = (i) => document.getElementById(i);

      // Une réplique s'affiche comme une bulle, avec le visage de celui qui parle :
      // on suit la conversation sans lire les noms.
      function say(txt, cls, who) {
        const d = document.createElement('div');
        d.className = 'vl-msg ' + (cls || '');
        d.innerHTML = (who != null ? `<i class="face">${AV[who]}</i>` : '') + `<span class="tx">${txt}</span>`;
        $('log').appendChild(d);
        $('log').scrollTop = $('log').scrollHeight;
        if (J.g) J.g.fromTo(d, { y: 14, opacity: 0, scale: .94 },
          { y: 0, opacity: 1, scale: 1, duration: .32, ease: 'back.out(1.8)' });
        if (cls !== 'sys') J.s.pop();
      }
      // le bandeau de phase, et le ciel qui bascule avec lui
      function setPhase(label, kind) {
        const el2 = $('phase'), sky = $('sky');
        el2.textContent = label;
        el2.classList.toggle('day', kind === 'day');
        if (sky) { sky.classList.toggle('night', kind !== 'day'); sky.classList.toggle('dawn', kind === 'day'); }
        wrap.classList.toggle('isnight', kind !== 'day');   // les cartes suivent l'heure
        if (J.g) J.g.fromTo(el2, { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .45, ease: 'back.out(2.4)' });
      }
      function drawGrid() {
        $('grid').innerHTML = roles.map((r, i) => {
          const v = votes.filter((x) => x === i).length;
          return `<button class="vl-p${alive[i] ? '' : ' dead'}${i === me ? ' me' : ''}${selecting === i ? ' sel' : ''}"
            data-i="${i}" style="--rc:${ROLE[r].c}">
            <span class="av">${AV[i]}${alive[i] ? '' : '<b class="x"></b>'}</span>
            <span class="n">${i === me ? 'TOI' : NAMES[i]}</span>
            <span class="v">${!alive[i] ? ROLE[r].n : v ? `<i class="vd"></i>`.repeat(Math.min(v, 4)) : ''}</span></button>`;
        }).join('');
        $('grid').querySelectorAll('.vl-p').forEach((b) => { b.onclick = () => pick(+b.dataset.i); });
      }
      function status() {
        api.setStatus(`<span class="who"><span class="pip" style="background:${ROLE[myRole].c}"></span>${ROLE[myRole].n}</span>
          <span class="grow" style="text-align:center;font-size:12px;color:var(--mut)">${aliveSorciers().length} sorcier(s) · ${aliveList().length} vivants</span>
          <span class="sc">J${day}</span>`);
      }
      function pick(i) {
        if (!onPick) return;
        if (!alive[i]) { J.s.bad(); return; }
        selecting = i; drawGrid(); J.s.sel();
        const f = onPick; onPick = null; selecting = null;
        api.timer(() => f(i), 220);
      }
      function ask(txt, filter, cb) {
        api.setFoot(`<p class="hint" style="font-size:13.5px"><b>${txt}</b></p>`);
        onPick = (i) => { if (filter(i)) cb(i); else { J.s.bad(); ask(txt, filter, cb); } };
      }

      // ---------- modèle de soupçon des bots ----------
      function initSusp() {
        for (let b = 1; b < N; b++) for (let j = 0; j < N; j++) susp[b][j] = Math.random() * 0.25;
      }
      function trust(b, other) { return roles[b] === 'sorcier' && roles[other] === 'sorcier' ? 0 : 1; }
      function target(b) {
        // qui ce bot désigne-t-il ?
        const cand = aliveList().filter((i) => i !== b);
        if (roles[b] === 'sorcier') {
          const outside = cand.filter((i) => roles[i] !== 'sorcier');
          if (!outside.length) return api.pick(cand);
          if (scapegoat != null && alive[scapegoat] && roles[scapegoat] !== 'sorcier') return scapegoat;
          // le sorcier vise d'abord celui qui le soupçonne le plus
          let best = outside[0], bv = -1e9;
          outside.forEach((i) => { const v = (susp[i] ? susp[i][b] : 0) + Math.random() * 0.4; if (v > bv) { bv = v; best = i; } });
          return best;
        }
        if (roles[b] === 'feticheur') {
          const known = cand.filter((i) => seen[b][i] === 'sorcier');
          if (known.length) return known[0];
        }
        let best = cand[0], bv = -1e9;
        cand.forEach((i) => { const v = susp[b][i] + Math.random() * (LV === 0 ? 0.9 : 0.3); if (v > bv) { bv = v; best = i; } });
        return best;
      }
      function accuse(b, t) {
        for (let o = 1; o < N; o++) {
          if (o === b || !alive[o]) continue;
          if (roles[o] === 'sorcier' && roles[t] === 'sorcier') continue;
          susp[o][t] += 0.22 * trust(o, b);
          susp[o][b] += 0.05;
        }
      }

      // ---------- phrases ----------
      const ACC = [
        (t) => `Moi je sens pas <b>${NAMES[t]}</b>. Depuis hier il parle trop.`,
        (t) => `<b>${NAMES[t]}</b>, hier tu as voté n'importe comment. Explique.`,
        (t) => `Regardez bien <b>${NAMES[t]}</b>. Il est trop tranquille pour quelqu'un d'innocent.`,
        (t) => `Pour moi c'est <b>${NAMES[t]}</b>. Je ne peux pas expliquer, mais c'est lui.`,
        (t) => `<b>${NAMES[t]}</b> accuse tout le monde pour qu'on ne le regarde pas, lui.`,
      ];
      const DEF = [
        (s) => `Pourquoi moi ? Je suis villageois depuis le début. Regardez plutôt <b>${NAMES[s]}</b>.`,
        (s) => `Vous perdez du temps sur moi. <b>${NAMES[s]}</b> est beaucoup plus louche.`,
        (s) => `Si vous me chassez aujourd'hui, demain vous allez pleurer. Je le dis.`,
      ];
      const LIE = [
        (t) => `Moi je dis que c'est <b>${NAMES[t]}</b>. On l'a assez vu tourner.`,
        (t) => `Franchement <b>${NAMES[t]}</b> se cache derrière les autres. Il faut le sortir.`,
      ];

      // ---------- NUIT ----------
      async function night() {
        if (dead) return;
        day++; phase = 'nuit';
        setPhase('NUIT ' + day, 'night'); J.banner('LA NUIT TOMBE', '#A560F0', 'nuit ' + day);
        drawGrid(); status();
        say(`La nuit tombe sur le village.`, 'sys');
        await api.sleep(700); if (dead) return;

        // --- les sorciers choisissent ---
        let victim = null;
        if (myRole === 'sorcier' && alive[me]) {
          const partner = sorciers().find((i) => i !== me && alive[i]);
          say(`<b>Toi et ${partner != null ? NAMES[partner] : 'personne'}</b> — choisis qui tuer cette nuit.`, 'night');
          victim = await new Promise((res) => ask('Qui tuez-vous cette nuit ?', (i) => alive[i] && roles[i] !== 'sorcier', res));
        } else {
          const ss = aliveSorciers();
          if (ss.length) {
            const cands = aliveList().filter((i) => roles[i] !== 'sorcier');
            let best = cands[0], bv = -1e9;
            cands.forEach((i) => {
              let v = Math.random() * 0.5;
              if (roles[i] === 'feticheur' && ss.some((s) => seen[s][i])) v += 3;
              if (LV >= 1) ss.forEach((s) => { v += susp[s] ? susp[s][i] * 0.2 : 0; });
              if (LV >= 2 && i === me) v += 0.6;     // les retors visent le joueur
              if (v > bv) { bv = v; best = i; }
            });
            victim = best;
          }
        }
        await api.sleep(600); if (dead) return;

        // --- féticheur ---
        if (myRole === 'feticheur' && alive[me]) {
          const who = await new Promise((res) => ask('Quelle carte veux-tu regarder ?', (i) => alive[i] && i !== me, res));
          seen[me][who] = roles[who];
          say(`👁 Tu regardes la carte de <b>${NAMES[who]}</b> : <b style="color:${ROLE[roles[who]].c}">${ROLE[roles[who]].n}</b>.`, 'night');
          J.s.level();
          await api.sleep(1400);
        } else {
          const f = roles.findIndex((r, i) => r === 'feticheur' && alive[i]);
          if (f >= 0) {
            const cands = aliveList().filter((i) => i !== f && !seen[f][i]);
            if (cands.length) { const w = api.pick(cands); seen[f][w] = roles[w];
              if (roles[w] === 'sorcier') susp[f][w] = 10; else susp[f][w] = -10; }
          }
        }
        if (dead) return;

        // --- guérisseuse ---
        if (myRole === 'guerisseuse' && alive[me] && victim != null) {
          say(`🧪 Cette nuit, <b>${victim === me ? 'TOI' : NAMES[victim]}</b> est visé.`, 'night');
          if (!healUsed) {
            const save = await new Promise((res) => {
              api.setFoot(`<div class="row" style="width:100%"><button class="btn ok" id="sv" style="flex:1">SAUVER</button>
                <button class="btn ghost" id="no" style="flex:1">LAISSER</button></div>`);
              $('sv').onclick = () => res(true); $('no').onclick = () => res(false);
            });
            if (save) { healUsed = true; victim = null; say('Tu as versé la potion. Personne ne meurt.', 'night'); }
          }
        } else if (victim != null) {
          const gi = roles.findIndex((r, i) => r === 'guerisseuse' && alive[i]);
          if (gi >= 0 && !healUsed) {
            const willSave = victim === gi ? Math.random() < 0.85 : Math.random() < (day === 1 ? 0.25 : 0.45);
            if (willSave) { healUsed = true; victim = null; }
          }
        }
        if (dead) return;
        await api.sleep(500);
        dayPhase(victim);
      }

      // ---------- JOUR ----------
      async function dayPhase(victim) {
        if (dead) return;
        phase = 'jour';
        setPhase('JOUR ' + day, 'day'); J.banner('LE JOUR SE LÈVE', '#FFC800', 'jour ' + day);
        votes = []; drawGrid();
        if (victim != null) {
          alive[victim] = false;
          J.s.lose(); J.buzz(40); J.shake(api.wrap, .7);
          say(`Le jour se lève. <b>${victim === me ? 'TOI, tu' : NAMES[victim]}</b> ${victim === me ? 'es' : 'est'} mort cette nuit. C'était un <b style="color:${ROLE[roles[victim]].c}">${ROLE[roles[victim]].n}</b>.`);
          for (let b = 1; b < N; b++) if (alive[b] && roles[b] !== 'sorcier') susp[b][victim] = -99;
        } else {
          say(`Le jour se lève. <b>Personne n'est mort</b> cette nuit. La guérisseuse a travaillé.`);
        }
        drawGrid(); status();
        if (checkEnd()) return;
        await api.sleep(900); if (dead) return;

        // --- la palabre ---
        scapegoat = (() => {
          const out = aliveList().filter((i) => roles[i] !== 'sorcier');
          return out.length ? api.pick(out) : null;
        })();
        const speakers = api.shuffle(aliveList().filter((i) => i !== me)).slice(0, Math.min(3, N - 1));
        for (const b of speakers) {
          if (dead) return;
          const t = target(b);
          let line;
          if (roles[b] === 'feticheur' && seen[b][t] === 'sorcier' && (LV >= 1 || day >= 2)) {
            line = `Je suis le <b>féticheur</b>. J'ai regardé <b>${NAMES[t]}</b> : c'est un <b>sorcier</b>.`;
            for (let o = 1; o < N; o++) if (alive[o] && roles[o] !== 'sorcier') susp[o][t] += 1.6;
          } else if (roles[b] === 'sorcier') {
            line = api.pick(LIE)(t === me ? me : t).replace(NAMES[me] || 'x', 'TOI');
            if (t === me) line = `Moi je dis que c'est <b>TOI</b>. Tu es trop silencieux.`;
          } else {
            line = t === me ? `Moi je regarde <b>TOI</b>. Tu te caches depuis ce matin.` : api.pick(ACC)(t);
          }
          say(`<b style="color:${['#F77F00', '#1CB0F6', '#00A86B', '#A560F0', '#FFC800', '#FF4B91', '#1CD8E8'][b]}">${NAMES[b]}</b> ${line}`, '', b);
          accuse(b, t);
          await api.sleep(1250);
        }
        if (dead) return;
        // une défense
        const accused = aliveList().filter((i) => i !== me).sort((a, b) =>
          sumSusp(b) - sumSusp(a))[0];
        if (accused != null && Math.random() < 0.8) {
          const s = api.pick(aliveList().filter((i) => i !== accused && i !== me)) ?? accused;
          say(`<b>${NAMES[accused]}</b> ${api.pick(DEF)(s)}`, 'def', accused);
          await api.sleep(1150);
        }
        if (dead) return;
        voteTime();
      }
      function sumSusp(j) { let s = 0; for (let b = 1; b < N; b++) if (alive[b]) s += susp[b][j]; return s; }

      // ---------- VOTE ----------
      async function voteTime() {
        if (dead) return;
        phase = 'vote';
        setPhase('LE VOTE', 'vote'); J.banner('LE VOTE', '#FF4B4B');
        say('Le chef du village demande le vote.', 'sys');
        votes = [];
        if (alive[me]) {
          const v = await new Promise((res) => ask('Qui veux-tu chasser du village ?', (i) => alive[i] && i !== me, res));
          votes[me] = v;
          say(`<b>TOI</b> je vote contre <b>${NAMES[v]}</b>.`, 'vote', me);
          await api.sleep(500);
        }
        for (const b of aliveList()) {
          if (b === me || dead) continue;
          const t = target(b);
          votes[b] = t;
          say(`<b>${NAMES[b]}</b> vote contre <b>${t === me ? 'TOI' : NAMES[t]}</b>.`, 'vote', b);
          drawGrid();
          await api.sleep(430);
        }
        if (dead) return;
        const tally = {};
        votes.forEach((v) => { if (v != null) tally[v] = (tally[v] || 0) + 1; });
        let out = null, mx = -1;
        Object.keys(tally).forEach((k) => { if (tally[k] > mx) { mx = tally[k]; out = +k; } });
        await api.sleep(600); if (dead) return;
        alive[out] = false;
        J.s.boom(); J.buzz(30); J.shake(api.wrap, .8); J.hitstop(120);
        const r = roles[out];
        say(`Le village chasse <b>${out === me ? 'TOI' : NAMES[out]}</b>. C'était un <b style="color:${ROLE[r].c}">${ROLE[r].n}</b>.`);
        J.banner(ROLE[r].n.toUpperCase(), ROLE[r].c, (out === me ? 'Toi' : NAMES[out]) + ' est chassé');
        if (r === 'sorcier') J.confetti(2);
        // mise à jour des soupçons
        for (let b = 1; b < N; b++) {
          if (!alive[b]) continue;
          if (roles[b] === 'sorcier') continue;
          votes.forEach((v, voter) => {
            if (v !== out || voter === b) return;
            if (r === 'sorcier') susp[b][voter] -= 0.45; else susp[b][voter] += 0.5;
          });
          susp[b][out] = -99;
        }
        drawGrid(); status();
        if (checkEnd()) return;
        await api.sleep(1300); if (dead) return;
        night();
      }

      function checkEnd() {
        const s = aliveSorciers().length, v = aliveList().length - s;
        if (s === 0) { finish(myRole !== 'sorcier', 'Les sorciers sont tous chassés.'); return true; }
        if (s >= v) { finish(myRole === 'sorcier', 'Les sorciers sont majoritaires.'); return true; }
        if (!alive[me]) {
          // le joueur mort regarde la fin se jouer : on abrège
          finish(false, 'Tu es mort. La partie continue sans toi.'); return true;
        }
        return false;
      }
      function finish(win, txt) {
        dead = true;
        const list = roles.map((r, i) => `${i === me ? 'TOI' : NAMES[i]} : ${ROLE[r].n}`).join(' · ');
        api.timer(() => api.end({ win, stars: win ? (alive[me] ? 3 : 2) : 0,
          title: win ? 'Tu gagnes' : 'Tu perds',
          text: txt + ' — ' + list, emoji: win ? '🏆' : '🌙' }), 900);
      }

      initSusp();
      drawGrid(); status();
      say(`Tu es <b style="color:${ROLE[myRole].c}">${ROLE[myRole].n} ${ROLE[myRole].e}</b>.`, 'sys');
      if (myRole === 'sorcier') {
        const p = sorciers().find((i) => i !== me);
        say(`Ton complice est <b>${NAMES[p]}</b>. Ne le trahis pas.`, 'night');
      }
      /* ---------------- le tirage du rôle ---------------- */
      // Avant de jouer, on tire sa carte. Le rôle n'est pas déjà décidé dans
      // ton dos : celui que tu retournes devient le tien, les autres partent
      // aux villageois. C'est l'« avant » de la partie.
      function tirage() {
        return new Promise((fini) => {
          const d = document.createElement('div');
          d.className = 'vl-draw';
          d.innerHTML = `<div class="dsheet">
            <b>LE VILLAGE S'ENDORT</b>
            <p id="dhint">Tire une carte. Elle décide qui tu es cette nuit.</p>
            <div class="dcards" id="dcards">${[0, 1, 2, 3].map((k) => `
              <button class="dcard" data-k="${k}">
                <span class="f back"><i>?</i></span>
                <span class="f front"></span>
              </button>`).join('')}</div>
            <div class="drole" id="drole"></div>
            <div class="dfoot" id="dfoot"></div></div>`;
          (api.wrap || stage).appendChild(d);
          J.pressable(d);
          if (J.g) {
            J.g.from(d.querySelector('.dsheet'), { y: 40, opacity: 0, duration: 0.4, ease: 'back.out(1.5)' });
            J.g.from(d.querySelectorAll('.dcard'), { y: 26, opacity: 0, rotation: 8, duration: 0.42,
              stagger: 0.07, delay: 0.14, ease: 'back.out(1.8)' });
            J.g.to(d.querySelectorAll('.dcard'), { y: -5, duration: 1.5, yoyo: true, repeat: -1,
              stagger: 0.18, ease: 'sine.inOut', delay: 0.6 });
          }
          let pris = false;
          d.querySelectorAll('.dcard').forEach((btn) => {
            btn.onclick = () => {
              if (pris) return;
              pris = true;
              const k = +btn.dataset.k;
              // la carte tirée devient ton rôle, les autres repartent au village
              const tmp = roles[me]; roles[me] = roles[k]; roles[k] = tmp;
              myRole = roles[me];
              const R = ROLE[myRole];
              J.s.card(); J.buzz(14);
              btn.querySelector('.front').innerHTML = `<em style="background:${R.c}">${R.e}</em>`;
              btn.classList.add('pick');
              const fin = () => {
                // les cartes s'effacent, le rôle prend toute la place
                $('drole').innerHTML = `<i style="background:${R.c}">${R.e}</i><b>${R.n}</b>`;
                $('drole').classList.add('on');
                J.s.level();
                if (J.g) {
                  J.g.to(d.querySelector('.dcards'), { opacity: 0, height: 0, marginTop: -6,
                    duration: 0.34, ease: 'power2.inOut' });
                  J.g.from($('drole'), { scale: 0.5, opacity: 0, duration: 0.5, ease: 'back.out(2)', delay: 0.14 });
                  api.timer(() => J.burstEl($('drole'), { n: 22, spread: Math.PI * 2, speed: [130, 330],
                    grav: 640, size: [3, 7], life: [.3, .75], col: [R.c, '#FFC800', '#fff'] }), 220);
                }
              };
              if (J.g) {
                J.g.killTweensOf(d.querySelectorAll('.dcard'));
                J.g.to([...d.querySelectorAll('.dcard')].filter((e) => e !== btn),
                  { opacity: 0.18, scale: 0.9, duration: 0.26, ease: 'power2.in' });
                J.g.timeline()
                  .to(btn, { y: 0, rotationY: 90, duration: 0.2, ease: 'power2.in' })
                  .add(() => btn.classList.add('shown'))
                  .to(btn, { rotationY: 0, scale: 1.12, duration: 0.3, ease: 'back.out(1.8)' })
                  .add(fin, '+=0.42');
              } else { btn.classList.add('shown'); fin(); }
              $('dhint').textContent = R.m;
              api.timer(() => {
                $('dfoot').innerHTML = '<button class="btn3d" id="dgo">C\u2019EST PARTI</button>';
                J.pressable($('dfoot'));
                if (J.g) J.g.from($('dgo'), { y: 18, opacity: 0, duration: 0.3, ease: 'back.out(2)' });
                $('dgo').onclick = () => {
                  J.s.tap();
                  if (J.g) J.g.to(d, { opacity: 0, duration: 0.3, onComplete: () => { d.remove(); fini(); } });
                  else { d.remove(); fini(); }
                };
              }, 1180);
            };
          });
        });
      }

      tirage().then(() => { if (!dead) api.timer(night, 500); });
      return { destroy() { dead = true; wrap.remove(); } };
    },
  });
})();
