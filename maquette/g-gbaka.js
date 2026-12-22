/* GBAKA — on charge le car.

   Le cœur du jeu tient en une image : une galerie posée sur un pivot. Chaque
   bagage pèse d'autant plus qu'il est loin du centre. Charger à gauche oblige
   à charger à droite. Le caisson se balance au-dessus : c'est TOI qui choisis
   l'instant, donc le côté.

   Deux façons de jouer : seul, pour voir combien tu tiens — ou contre un
   apprenti qui charge une fois sur deux et n'a aucune envie de t'aider. */

(() => {
  const W = 360, H = 430;                 // repère interne, mis à l'échelle
  const GROUND = 352;                     // la route
  const WR = 17;                          // rayon d'une roue
  const WHY = GROUND - WR;                // centre de roue : la roue touche le sol
  const BODY = WHY - 5 - 74;              // haut de la caisse, pour que tout se tienne
  const PIVOT = { x: W / 2, y: BODY - 4 };// le centre de la galerie
  const RACK = 96;                        // demi-longueur de la galerie
  const MAXA = 0.46;                      // au-delà, tout tombe (~26°)
  const K = 0.00026;                      // couple → angle : la bascule doit se VOIR

  // les bagages : un sac, un carton, un bidon, un régime de bananes
  const KIND = [
    { w: 46, h: 30, m: 2.6, c: '#E0574A', d: '#A33327', t: 'sac' },
    { w: 40, h: 34, m: 2.2, c: '#C9913F', d: '#8A5E1E', t: 'carton' },
    { w: 30, h: 38, m: 2.0, c: '#2FA3D8', d: '#15688F', t: 'bidon' },
    { w: 44, h: 24, m: 1.5, c: '#4CAF50', d: '#2C7230', t: 'regime' },
    { w: 34, h: 26, m: 1.8, c: '#8E6BC4', d: '#5B3E8C', t: 'valise' },
  ];

  Hub.register({
    id: 'gbaka', name: 'GBAKA', glyph: '🚐', origin: 'Abidjan', color: '#1CB0F6',
    family: 'abidjan', players: 'Seul ou vs bot', levels: ['Facile', 'Moyen', 'Chargeur'],
    sub: 'Charge la galerie sans faire pencher le car.',
    rules: `<b>Le but :</b> empiler les bagages sur la galerie sans la faire basculer.
      <ul><li>Le caisson se balance au-dessus du car. <b>LÂCHER</b> le fait tomber à la verticale.</li>
      <li>Un bagage pèse d'autant plus qu'il est <b>loin du centre</b> : charge à gauche, et il faudra compenser à droite.</li>
      <li>La jauge en haut montre de quel côté ça penche. Au rouge, tout tombe.</li>
      <li><b>Seul :</b> combien de bagages tiens-tu ? <b>Contre un bot :</b> vous chargez chacun votre tour, celui qui fait tout tomber a perdu.</li></ul>`,
    hint: 'Lâche près du centre quand ça penche déjà : un bagage loin du milieu pèse trois fois plus.',

    start(stage, api) {
      const LV = api.level;
      let dead = false, raf = 0;
      let mode = null;                     // 'solo' ou 'bot'
      let bags = [], angle = 0, target = 0, score = 0, turn = 0, over = false;
      let swing = 0, speed = 0.9 + LV * 0.35, dropping = null, busy = false;
      let scroll = 0, roadV = 0, bob = 0;

      const wrap = document.createElement('div');
      wrap.className = 'gk-stage';
      wrap.innerHTML = `<canvas id="gkc"></canvas>`;
      stage.insertBefore(wrap, stage.firstChild);
      const cv = document.getElementById('gkc');
      const g = cv.getContext('2d');

      /* ---------------- mise à l'échelle ---------------- */
      let S = 1, OX = 0, OY = 0;
      function fit() {
        const r = wrap.getBoundingClientRect();
        if (!r.width) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
        cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
        S = Math.min(r.width / W, r.height / H) * dpr;
        OX = (cv.width - W * S) / 2; OY = (cv.height - H * S) / 2;
      }
      const ro = new ResizeObserver(fit); ro.observe(wrap); fit();

      /* ---------------- le décor, en trois plans ---------------- */
      // Chaque plan défile à sa vitesse : c'est ce qui donne la profondeur.
      const rnd = (seed) => { let x = Math.sin(seed) * 43758.5453; return x - Math.floor(x); };
      const LAYERS = [
        { sp: 0.14, n: 16, build: (i) => ({ x: i * 86, w: 44 + rnd(i) * 44, h: 52 + rnd(i + 9) * 74, c: '#B99C86' }) },
        { sp: 0.38, n: 14, build: (i) => ({ x: i * 104, w: 38 + rnd(i + 3) * 40, h: 70 + rnd(i + 21) * 86, c: '#9C7E68' }) },
        { sp: 0.78, n: 10, build: (i) => ({ x: i * 150, w: 26, h: 56 + rnd(i + 7) * 26, palm: rnd(i + 11) > 0.45 }) },
      ];
      LAYERS.forEach((L) => { L.items = Array.from({ length: L.n }, (_, i) => L.build(i)); L.span = L.n * (L.items[1].x - L.items[0].x); });

      function sky() {
        const sk = g.createLinearGradient(0, 0, 0, GROUND);
        sk.addColorStop(0, '#2E86D8'); sk.addColorStop(0.42, '#7FC0E8');
        sk.addColorStop(0.76, '#F6C98A'); sk.addColorStop(1, '#F2A861');
        g.fillStyle = sk; g.fillRect(0, 0, W, GROUND + 2);
        g.fillStyle = 'rgba(255,245,210,.85)';
        g.beginPath(); g.arc(282, 236, 46, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,250,228,.95)';
        g.beginPath(); g.arc(282, 236, 29, 0, 7); g.fill();
      }

      function layer(L, dark) {
        const off = (scroll * L.sp) % L.span;
        for (let pass = -1; pass <= 1; pass++) {
          L.items.forEach((b) => {
            const x = b.x - off + pass * L.span;
            if (x < -90 || x > W + 90) return;
            if (b.palm) {
              g.strokeStyle = dark; g.lineWidth = 4; g.lineCap = 'round';
              g.beginPath(); g.moveTo(x, GROUND); g.quadraticCurveTo(x - 5, GROUND - b.h * 0.6, x + 4, GROUND - b.h); g.stroke();
              g.lineWidth = 3.4;
              for (let a = 0; a < 5; a++) {
                const an = -Math.PI / 2 + (a - 2) * 0.55;
                g.beginPath(); g.moveTo(x + 4, GROUND - b.h);
                g.quadraticCurveTo(x + 4 + Math.cos(an) * 16, GROUND - b.h + Math.sin(an) * 14,
                  x + 4 + Math.cos(an) * 28, GROUND - b.h + Math.sin(an) * 20 + 7);
                g.stroke();
              }
            } else {
              g.fillStyle = b.c || dark;
              rr(x, GROUND - b.h, b.w, b.h, 3); g.fill();
              g.fillStyle = 'rgba(255,255,255,.14)';
              for (let wy = GROUND - b.h + 9; wy < GROUND - 10; wy += 15)
                for (let wx = x + 6; wx < x + b.w - 8; wx += 13) g.fillRect(wx, wy, 6, 7);
            }
          });
        }
      }

      function road() {
        g.fillStyle = '#4B4A52'; g.fillRect(0, GROUND, W, H - GROUND);
        g.fillStyle = '#5A5962'; g.fillRect(0, GROUND, W, 5);
        g.fillStyle = '#F0D878';
        const dash = 46, off = (roadV) % dash;
        for (let x = -dash; x < W + dash; x += dash) g.fillRect(x - off, GROUND + 26, 26, 5);
      }

      /* ---------------- le car ---------------- */
      function bus() {
        const by = BODY + bob;
        g.save();
        g.fillStyle = 'rgba(0,0,0,.22)';
        g.beginPath(); g.ellipse(W / 2, GROUND + 2, 112, 7, 0, 0, 7); g.fill();

        // caisse
        g.fillStyle = '#F6F4EF'; rr(W / 2 - 112, by, 224, 74, 13); g.fill();
        g.fillStyle = '#F77F00'; rr(W / 2 - 112, by + 44, 224, 22, 7); g.fill();
        g.fillStyle = '#1CB0F6';
        [-92, -36, 22, 72].forEach((x, i) => { rr(W / 2 + x, by + 11, i === 3 ? 36 : 48, 28, 5); g.fill(); });
        g.strokeStyle = 'rgba(0,0,0,.26)'; g.lineWidth = 2.6;
        rr(W / 2 - 112, by, 224, 74, 13); g.stroke();

        // galerie : le plateau qui bascule
        g.save();
        g.translate(PIVOT.x, by - 4);
        g.rotate(angle);
        g.fillStyle = '#8A8A95'; rr(-RACK - 6, -7, (RACK + 6) * 2, 9, 4); g.fill();
        g.fillStyle = '#6A6A74';
        [-RACK, -RACK / 2, 0, RACK / 2, RACK].forEach((x) => { rr(x - 2.5, -15, 5, 10, 2); g.fill(); });
        bags.forEach((b) => drawBag(b));
        g.restore();

        // roues
        [-66, 68].forEach((x) => {
          g.fillStyle = '#23232B'; g.beginPath(); g.arc(W / 2 + x, by + 79, WR, 0, 7); g.fill();
          g.fillStyle = '#9B9BA6'; g.beginPath(); g.arc(W / 2 + x, by + 79, 7, 0, 7); g.fill();
        });
        g.restore();
      }

      function drawBag(b) {
        const k = KIND[b.k];
        g.save(); g.translate(b.x, b.y); g.rotate(b.r || 0);
        g.fillStyle = k.d; rr(-k.w / 2, -k.h, k.w, k.h, 4); g.fill();
        g.fillStyle = k.c; rr(-k.w / 2, -k.h, k.w, k.h - 5, 4); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.8; rr(-k.w / 2, -k.h, k.w, k.h, 4); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.3)';
        if (k.t === 'regime') { for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(i * 11, -k.h / 2, 6, 9, 0.3, 0, 7); g.fill(); } }
        else if (k.t === 'bidon') { g.fillRect(-5, -k.h - 1, 10, 6); }
        else { g.fillRect(-k.w / 2 + 3, -k.h * 0.62, k.w - 6, 4); }
        if (b.by === 1) {                   // les bagages du bot portent sa marque
          g.fillStyle = '#1CB0F6'; g.beginPath(); g.arc(k.w / 2 - 7, -k.h + 7, 3.4, 0, 7); g.fill();
        }
        g.restore();
      }

      /* ---------------- le caisson qui se balance ---------------- */
      function hook() {
        if (over) return;
        const x = dropping ? dropping.x : PIVOT.x + Math.sin(swing) * (RACK + 24);
        const y = dropping ? dropping.y : 92;
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(x, 46); g.lineTo(x, y - 4); g.stroke();
        g.fillStyle = '#6A6A74'; rr(PIVOT.x - 70, 40, 140, 8, 4); g.fill();
        g.save(); g.translate(x, y); drawBag({ x: 0, y: 0, k: next, by: turn }); g.restore();
        // le repère vertical : on voit où ça va tomber
        if (!dropping) {
          g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 2; g.setLineDash([5, 7]);
          g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, PIVOT.y - 6); g.stroke(); g.setLineDash([]);
        }
      }

      function rr(x, y, w, h, r) {
        g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
        g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
      }

      /* ---------------- la boucle ---------------- */
      let last = 0, next = 0;
      function loop(ts) {
        if (dead) return;
        const dt = Math.min(50, ts - (last || ts)); last = ts;
        if (mode && !over) {
          swing += dt * 0.0016 * speed;
          scroll += dt * 0.055; roadV += dt * 0.26;
          bob = Math.sin(ts * 0.004) * 1.6;
        }
        angle += (target - angle) * Math.min(1, dt * 0.009);

        if (dropping) {
          dropping.v += dt * 0.0028;
          dropping.y += dropping.v * dt;
          const sup = support(dropping.ox);
          if (dropping.y >= sup.y) { settle(sup); }
        }

        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, cv.width, cv.height);
        g.setTransform(S, 0, 0, S, OX, OY);
        g.save();
        g.beginPath(); rr(0, 0, W, H, 18); g.clip();
        sky();
        layer(LAYERS[0], '#B99C86'); layer(LAYERS[1], '#9C7E68');
        road();
        layer(LAYERS[2], '#4A6B3A');
        bus();
        hook();
        g.restore();
        raf = requestAnimationFrame(loop);
      }

      /* ---------------- la physique du chargement ---------------- */
      // Un bagage repose sur ce qu'il y a déjà sous lui, à sa verticale.
      // Où se pose un bagage, et est-ce qu'il tient. Un bagage qui ne mord
      // que le coin de celui d'en dessous GLISSE et tombe : c'est ce qui
      // empêchait la pile de partir en escalier dans le ciel.
      function support(ox) {
        const k = KIND[next];
        let y = -7, best = 0;
        bags.forEach((b) => {
          const bk = KIND[b.k];
          const ov = Math.min(ox + k.w / 2, b.x + bk.w / 2) - Math.max(ox - k.w / 2, b.x - bk.w / 2);
          if (ov <= 0) return;
          const part = ov / Math.min(k.w, bk.w);
          if (b.y - bk.h < y) { y = b.y - bk.h; best = part; }
          else if (part > best && Math.abs(b.y - bk.h - y) < 2) best = part;
        });
        return { y, hold: bags.length === 0 || y === -7 || best >= 0.55 };
      }
      function landY(ox) { return support(ox).y; }
      function torque() { return bags.reduce((s, b) => s + KIND[b.k].m * b.x, 0); }
      function lean() { return Math.max(-1, Math.min(1, target / MAXA)); }

      function drop() {
        if (!mode || over || busy || dropping) return;
        busy = true;
        const x = PIVOT.x + Math.sin(swing) * (RACK + 24);
        dropping = { x, y: 92, v: 0, ox: x - PIVOT.x };
        J.s.whoosh();
      }

      function settle(sup) {
        const b = { k: next, x: dropping.ox, y: sup.y, r: (Math.random() - 0.5) * 0.06, by: turn };
        dropping = null;
        // à côté de la galerie, ou posé en équilibre sur un coin : ça tombe
        if (Math.abs(b.x) > RACK + 10 || !sup.hold) {
          J.s.bad(); J.shake(wrap, 0.6);
          api.setStatus(status(sup.hold ? 'Raté — à côté de la galerie.' : 'Mal posé — le bagage a glissé.'));
          busy = false; nextTurn(false); return;
        }
        bags.push(b);
        target = Math.max(-MAXA * 1.25, Math.min(MAXA * 1.25, torque() * K));
        J.s.thud(); J.buzz(12);
        J.punch(wrap, 1.012);
        if (Math.abs(target) >= MAXA) { collapse(); return; }
        score++;
        api.setStatus(status());
        busy = false;
        nextTurn(true);
      }

      function nextTurn(ok) {
        next = Math.floor(Math.random() * KIND.length);
        if (mode === 'bot') {
          turn = 1 - turn;
          api.setStatus(status());
          if (turn === 1 && !over) { busy = true; api.timer(botPlay, 620); }
        }
        drawFoot();
      }

      // Le bot vise le point qui rééquilibre. Plus il est fort, mieux il tombe
      // juste — et en « Chargeur » il te laisse volontiers la galerie penchée.
      function botPlay() {
        if (dead || over) return;
        const want = -torque() / Math.max(0.6, KIND[next].m);     // position idéale
        const aim = Math.max(-RACK + 8, Math.min(RACK - 8, want + (LV >= 2 ? Math.sign(want || 1) * 14 : 0)));
        const err = [26, 13, 6][LV] || 12;
        const goal = aim + (Math.random() - 0.5) * err * 2;
        // on attend que le caisson passe par là
        const tick = () => {
          if (dead || over) return;
          const x = Math.sin(swing) * (RACK + 24);
          if (Math.abs(x - goal) < 9 || Math.abs(x) > RACK + 20) { busy = false; drop(); return; }
          api.timer(tick, 24);
        };
        tick();
      }

      function collapse() {
        over = true; busy = true;
        J.s.boom(); J.buzz(36); J.hitstop(130); J.shake(api.wrap, 1.2);
        const dir = Math.sign(target) || 1;
        // tout glisse du côté où ça penche
        bags.forEach((b, i) => {
          const o = { t: 0 }, x0 = b.x, y0 = b.y;
          J.g && J.g.to(o, {
            t: 1, duration: 0.7 + i * 0.03, ease: 'power2.in',
            onUpdate() { b.x = x0 + dir * 190 * o.t * o.t; b.y = y0 + 220 * o.t * o.t; b.r = (b.r || 0) + dir * 0.09; },
          });
        });
        target = dir * MAXA * 1.5;
        api.setStatus(status('Tout est tombé.'));
        drawFoot();
        api.timer(() => {
          const win = mode === 'bot' ? turn === 1 : false;
          const best = api.best();
          api.end({
            win: mode === 'solo' ? score >= 10 : win,
            stars: mode === 'solo' ? (score >= 16 ? 3 : score >= 10 ? 2 : score >= 5 ? 1 : 0)
              : (win ? 3 : 0),
            score,
            title: mode === 'solo' ? (score >= 10 ? 'Beau chargement' : 'Ça a versé')
              : (win ? 'Le bot a tout fait tomber' : 'C\u2019est toi qui as versé'),
            text: `${score} bagage${score > 1 ? 's' : ''} chargé${score > 1 ? 's' : ''}.`,
            emoji: (mode === 'solo' ? score >= 10 : win) ? '🚐' : '📦',
          });
          if (score > best) api.setBest(score);
        }, 1500);
      }

      /* ---------------- l'écran de choix, le bandeau, le pied ---------------- */
      function status(msg) {
        const L = lean();
        const col = Math.abs(L) > 0.78 ? '#FF4B4B' : Math.abs(L) > 0.5 ? '#FFC800' : '#00A86B';
        const who = mode === 'bot' ? `<b style="color:${turn ? '#1CB0F6' : '#F77F00'}">${turn ? 'Le bot charge' : 'À toi'}</b>` : '<b>Seul</b>';
        return `<span class="gk-st">${who}
          <span class="gk-gauge"><i class="nd" style="left:${50 + L * 46}%;background:${col}"></i>
            <i class="mid"></i></span>
          <b>${score}</b></span>`;
      }
      function drawFoot() {
        api.setFoot(over ? '<span class="thinking">…</span>'
          : mode === 'bot' && turn === 1 ? '<span class="thinking">Le bot charge…</span>'
            : '<button class="btn3d y" id="gkdrop" style="width:100%">LÂCHER</button>');
        const b = document.getElementById('gkdrop');
        if (b) { J.pressable(b.parentNode || b); b.onclick = drop; }
      }

      function choose() {
        const d = document.createElement('div');
        d.className = 'gk-pick';
        d.innerHTML = `<div class="psheet">
          <b>COMMENT TU JOUES ?</b>
          <button class="gk-opt" data-m="solo"><em>🧍</em><span><b>SEUL</b>Charge le plus possible. Combien la galerie tient ?</span></button>
          <button class="gk-opt" data-m="bot"><em>🤖</em><span><b>CONTRE UN BOT</b>Chacun son tour. Celui qui fait tout tomber a perdu.</span></button>
        </div>`;
        (api.wrap || stage).appendChild(d);
        J.pressable(d);
        if (J.g) {
          J.g.from(d.querySelector('.psheet'), { y: 40, opacity: 0, duration: 0.4, ease: 'back.out(1.5)' });
          J.g.from(d.querySelectorAll('.gk-opt'), { y: 22, opacity: 0, duration: 0.38, stagger: 0.09, delay: 0.12, ease: 'back.out(1.7)' });
        }
        d.querySelectorAll('.gk-opt').forEach((b) => {
          b.onclick = () => {
            mode = b.dataset.m; turn = 0;
            J.s.ok();
            if (J.g) J.g.to(d, { opacity: 0, duration: 0.28, onComplete: () => d.remove() });
            else d.remove();
            api.setStatus(status());
            drawFoot();
            J.banner(mode === 'solo' ? 'EN ROUTE' : 'À TOI', '#F77F00',
              mode === 'solo' ? 'charge la galerie' : 'chacun son tour');
          };
        });
      }

      next = Math.floor(Math.random() * KIND.length);
      api.setStatus('<span class="gk-st"><b>Gbaka</b><span class="gk-gauge"><i class="mid"></i></span><b>0</b></span>');
      api.setFoot('');
      choose();
      raf = requestAnimationFrame(loop);

      return {
        destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); wrap.remove(); },
      };
    },
  });
})();
