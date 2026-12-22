/* AKWABA HUB — coquille de la maquette.
   Un contrat unique pour tous les jeux :
     Hub.register({ id, name, sub, origin, glyph, color, family, players, wide, rules, levels, start })
   start(stage, api) reçoit le conteneur et l'API du hub.

   Tout ce qui bouge passe par J (juice.js) : un seul vocabulaire d'effets
   pour les 12 jeux, pour que l'ensemble ait l'air d'un seul produit. */

const Hub = (() => {
  const KEY = 'akwaba-maquette/v2';
  const DEFAULT = { theme: null, level: 1, best: {} };
  let store = (() => { try { return Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { ...DEFAULT }; } })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  const app = document.getElementById('app');
  const games = [];
  // Quatre familles, et un compte pair dans chacune : les cartes tombent
  // toujours deux par deux, jamais une seule orpheline sur sa ligne.
  const FAMILIES = [
    { id: 'plateaux', name: 'Plateaux et graines', note: 'Réflexion, face au bot' },
    { id: 'damier', name: 'Damier et dés', note: 'Les grands classiques' },
    { id: 'abidjan', name: 'Abidjan', note: 'La ville et le gbaka' },
    { id: 'cartes', name: 'Cartes et palabres', note: 'Avec le quiz' },
  ];

  let current = null, screen = '';

  // ---------- utilitaires partagés ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (a) => a[rnd(a.length)];
  function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  const sleep = (ms) => new Promise((r) => timer(r, ms));

  let timers = [];
  function timer(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function mount(html, name) {
    if (current && current.destroy) { try { current.destroy(); } catch (e) {} }
    current = null; clearTimers();
    if (J.g) J.g.globalTimeline.timeScale(1);
    document.querySelectorAll('.gend,.jbanner,.jwave').forEach((d) => d.remove());
    document.querySelectorAll('.banner,.achv,.spk,.combo-pop,.float-pts,.flash,.comet').forEach((d) => d.remove());
    Emoji.cleanup(app);
    screen = name; app.innerHTML = html; Emoji.scan(app); Flags.scan(app); app.scrollTop = 0;
  }
  const $ = (id) => document.getElementById(id);

  // ---------- thème ----------
  function applyTheme() {
    const t = store.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = t;
  }
  function toggleTheme() {
    store.theme = (document.documentElement.dataset.theme === 'dark') ? 'light' : 'dark';
    save(); applyTheme(); J.s.tap();
  }

  // ---------- accueil ----------
  function home() {
    const logo = 'AKWABA'.split('').map((c, k) => `<span class="ch" style="--k:${k}">${c}</span>`).join('');
    const sub = 'LE HUB'.split('').map((c, k) => `<span class="ch" style="--k:${k + 6}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    let body = '';
    const QUIZ = `<div class="gcard done" style="--mc:#00A86B">
      <span class="g-top"><span class="g-ic">🇨🇮</span><span class="g-tag">développé</span></span>
      <span class="g-txt"><b>AKWABA QUIZ</b><span>300 questions</span></span></div>`;
    FAMILIES.forEach((f) => {
      const list = games.filter((g) => g.family === f.id);
      if (!list.length) return;
      body += `<div class="fam">
        <div class="fam-head"><span class="t">${esc(f.name)}</span><small>${esc(f.note)}</small></div>
        <div class="tiles">${list.map(tileHtml).join('')}${f.id === 'cartes' ? QUIZ : ''}</div></div>`;
    });
    mount(`<section class="screen scroll">
      <div class="topbar">
        <button class="icon-btn plain" id="themeBtn" aria-label="Thème">${document.documentElement.dataset.theme === 'dark' ? Art.icons.sun : Art.icons.moon}</button>
        <span class="grow"></span>
        <button class="icon-btn plain" id="soundBtn" aria-label="Son">${Sfx.enabled ? Art.icons.soundOn : Art.icons.soundOff}</button>
      </div>
      <div class="hub-hero">
        <div class="hub-logo">${logo}</div>
        <div class="hub-logo2">${sub}</div>
        <p class="tagline">Les jeux d'Afrique, hors ligne, face à des bots</p>
      </div>
      ${body}
      <p class="hint" style="padding-bottom:12px">11 jeux + le quiz · un moteur par famille</p>
    </section>`, 'home');

    J.pressable(app);
    if (J.g) J.g.fromTo(app.querySelectorAll('.topbar,.hub-hero,.fam,.hint'),
      { y: 22, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.5)', stagger: 0.07, clearProps: 'transform,opacity' });

    $('themeBtn').onclick = () => { toggleTheme(); home(); };
    $('soundBtn').onclick = (e) => {
      Sfx.enabled = !Sfx.enabled;
      e.currentTarget.innerHTML = Sfx.enabled ? Art.icons.soundOn : Art.icons.soundOff;
      if (Sfx.enabled) J.s.tap();
    };
    app.querySelectorAll('.gcard[data-g]').forEach((t) => {
      t.onclick = () => { J.s.whoosh(); play(games.find((x) => x.id === t.dataset.g)); };
    });
  }

  // La carte d'un jeu, calquée sur les cartes de mode du quiz :
  // fond plein coloré, médaillon blanc, pastille. Aucun liseré de couleur.
  function tileHtml(g) {
    return `<button class="gcard" data-g="${g.id}" style="--mc:${g.color}">
      <span class="g-top"><span class="g-ic">${g.glyph}</span><span class="g-tag">${esc(g.players)}</span></span>
      <span class="g-txt"><b>${esc(g.name)}</b><span>${esc(g.origin)}</span></span>
    </button>`;
  }

  // ---------- fiche ----------
  // `fromMed` : la pastille de la tuile touchée. Elle devient l'illustration
  // de la fiche sans coupure — c'est la transition d'élément partagé.
  function play(g) {
    const lv = Math.min(store.level, (g.levels || ['', '', '']).length - 1);
    mount(`<section class="screen game" style="--tc:${g.color}">
      <div class="gwrap">
        <div class="gbar">
          <button class="icon-btn quit" id="quit" aria-label="Quitter">${Art.icons.close}</button>
          <span class="nm">${esc(g.name)}</span>
          <button class="lvchip" id="lvchip">${esc((g.levels || [])[lv] || '')}</button>
          <button class="icon-btn quit" id="rulesb" aria-label="Les règles">?</button>
          <button class="icon-btn quit" id="again" aria-label="Rejouer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/></svg></button>
        </div>
        <div class="gstatus" id="gstatus"></div>
        <div class="gstage" id="gstage"><div class="thinking" id="think"><i>●</i><i>●</i><i>●</i></div></div>
        <div class="gfoot" id="gfoot"></div>
      </div>
    </section>`, 'play');

    J.pressable(app);
    $('quit').onclick = () => { J.s.tap(); home(); };

    // Le niveau se change en jeu, d'un geste : plus besoin d'un écran avant.
    const LV = g.levels || ['Facile', 'Moyen', 'Difficile'];
    $('lvchip').onclick = () => {
      J.s.sel();
      store.level = (Math.min(store.level, LV.length - 1) + 1) % LV.length;
      save();
      $('lvchip').textContent = LV[store.level];
      J.pop($('lvchip'), 0.32);
      api.timer ? 0 : 0;
      setTimeout(() => play(g), 420);   // on relance avec le nouveau bot
    };
    // Les règles restent là si on les veut, mais elles ne barrent plus la route.
    $('rulesb').onclick = () => {
      J.s.tap();
      const d = document.createElement('div');
      d.className = 'gsheet';
      d.innerHTML = `<div class="sheet"><b>${esc(g.name)}</b>
        <p class="sub">${esc(g.sub)}</p>
        <div class="rules">${g.rules}</div>
        <button class="btn3d" data-x="1">JOUER</button></div>`;
      app.querySelector('.gwrap').appendChild(d);
      J.pressable(d);
      if (J.g) J.g.fromTo(d.firstChild, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.36, ease: 'back.out(1.5)' });
      const close = () => {
        J.s.tap();
        if (J.g) J.g.to(d.firstChild, { y: 60, opacity: 0, duration: 0.22, onComplete: () => d.remove() });
        else d.remove();
      };
      d.querySelector('[data-x]').onclick = close;
      d.onclick = (e) => { if (e.target === d) close(); };
    };
    $('again').onclick = () => { J.s.whoosh(); play(g); };

    const wrap = app.querySelector('.gwrap');
    const stage = $('gstage'), status = $('gstatus'), foot = $('gfoot'), think = $('think');
    if (J.g) J.g.fromTo(wrap, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out', clearProps: 'transform,opacity' });

    const api = {
      level: lv, levelName: (g.levels || [])[lv] || '',
      stage, foot, status, wrap,
      setStatus(html) { status.innerHTML = html; Emoji.scan(status); },
      setFoot(html) { foot.innerHTML = html; Emoji.scan(foot); return foot; },
      thinking(on) { think.classList.toggle('on', !!on); },
      top() { stage.classList.add('top'); },   // plateau haut : on colle en haut
      timer, sleep, shuffle, pick, rnd, esc,
      // les effets les plus courants, déjà câblés sur la scène du jeu
      shake: (f) => J.shake(wrap, f),
      punch: (sc, o) => J.punch(wrap, sc, o),
      float: (x, y, t, c, s) => J.float(stage, x, y, t, c, s),
      floatEl: (el, t, c, s) => J.floatEl(stage, el, t, c, s),
      burstEl: (el, o) => J.burstEl(el, o),
      banner: J.banner,
      end: (o) => endGame(g, o),
      quit: () => home(),
      best: store.best[g.id],
      setBest(v) { store.best[g.id] = v; save(); },
    };
    current = g.start(stage, api) || {};
  }

  // ---------- fin de partie ----------
  // Un seul écran de fin pour les 12 jeux : étoiles, score qui monte, confettis.
  function endGame(g, o) {
    o = o || {};
    const win = !!o.win;
    const d = document.createElement('div');
    d.className = 'gend' + (win ? ' win' : '');
    const nStars = o.stars != null ? o.stars : (win ? 3 : 0);
    d.innerHTML = `<div class="box" style="--tc:${g.color}">
      <div class="em">${o.emoji || (win ? '🏆' : '😅')}</div>
      <div class="t">${esc(o.title || (win ? 'Gagné !' : 'Perdu'))}</div>
      ${o.stars != null || win ? '<div class="jstars" id="endStars"></div>' : ''}
      ${o.score != null ? `<p class="endsc"><b id="endScore">0</b><small>${esc(o.scoreLabel || 'points')}</small></p>` : ''}
      <p class="endtx">${esc(o.text || '')}</p>
      <button class="btn3d ${win ? 'ok' : 'sky'}" data-a="again">REJOUER</button>
      <button class="btn3d gh sm" data-a="menu">Choisir un autre jeu</button>
    </div>`;
    document.body.appendChild(d);
    J.pressable(d);

    const box = d.querySelector('.box');
    if (J.g) {
      J.g.fromTo(d, { opacity: 0 }, { opacity: 1, duration: 0.22 });
      J.g.fromTo(box, { scale: 0.7, y: 40 }, { scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.9)' });
    }

    if (d.querySelector('#endStars')) J.stars(d.querySelector('#endStars'), nStars, o.starsOf || 3);
    if (o.score != null) setTimeout(() => J.count(d.querySelector('#endScore'), 0, o.score, 0.9), 420);

    if (win) { setTimeout(() => { J.confetti(3); J.s.win(); }, 260); } else { setTimeout(J.s.lose, 180); }

    if (o.score != null) {
      const prev = store.best[g.id] || 0;
      if (o.score > prev) {
        store.best[g.id] = o.score; save();
        setTimeout(() => { J.banner('RECORD !', '#FFC800'); J.burstEl(box, { n: 26, spread: Math.PI * 2, speed: [200, 480], grav: 600 }); }, 1250);
      }
    }

    const close = (fn) => {
      if (!J.g) { d.remove(); fn(); return; }
      J.g.to(box, { scale: 0.85, y: 24, opacity: 0, duration: 0.2, ease: 'power2.in' });
      J.g.to(d, { opacity: 0, duration: 0.22, delay: 0.06, onComplete: () => { d.remove(); fn(); } });
    };
    d.querySelector('[data-a=again]').onclick = () => { J.s.whoosh(); close(() => play(g)); };
    d.querySelector('[data-a=menu]').onclick = () => { J.s.tap(); close(home); };
  }

  return {
    register(g) { games.push(g); },
    start() { applyTheme(); home(); },
    home, esc, shuffle, pick, rnd, sleep, timer,
    get games() { return games; },
  };
})();
