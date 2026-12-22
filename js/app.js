/* AKWABA QUIZ : écrans, règles du jeu, sauvegarde locale, thème clair et sombre, labo secret. */
(() => {
  'use strict';

  // ---------- sauvegarde ----------
  const KEY = 'akwaba-quiz/v1';
  const DEFAULT = { bestScore: 0, totalXp: 0, badges: {}, gamesPlayed: 0, bestStreak: 0, sound: true, startLives: 3, catStars: {}, theme: null,
    dayStreak: 0, bestDayStreak: 0, lastDay: '', lang: '',
    notifs: [], newsSeen: '', sysNotif: false, installNon: 0 };
  let store = load();
  function load() {
    try { return Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { ...DEFAULT }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* stockage indisponible */ } }
  Sfx.enabled = store.sound;

  // ---------- langue ----------
  // Deux langues, pas de fichier de clés : chaque texte porte ses deux versions
  // à l'endroit où il sert. Rien ne peut manquer à la traduction sans se voir.
  const langDuTel = () => ((navigator.language || 'fr').toLowerCase().startsWith('en') ? 'en' : 'fr');
  let lang = store.lang || langDuTel();
  const L = (fr, en) => (lang === 'en' ? en : fr);
  // Pour les données : { name: 'Cuisine', en: { name: 'Food' } }
  const plur = (n, fr1, frN, en1, enN) => (lang === 'en' ? (n === 1 ? en1 : enN) : (n > 1 ? frN : fr1));
  const tr = (o, champ) => (lang === 'en' && o && o.en && o.en[champ] != null ? o.en[champ] : o[champ]);
  function applyLang() { document.documentElement.lang = lang; }
  applyLang();

  // ---------- thème ----------
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const currentTheme = () => store.theme || (darkQuery.matches ? 'dark' : 'light');
  function applyTheme() {
    const t = currentTheme();
    document.documentElement.dataset.theme = t;
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = t === 'dark' ? '#000000' : '#FFFFFF';
  }
  applyTheme();
  if (darkQuery.addEventListener) darkQuery.addEventListener('change', () => { if (!store.theme) applyTheme(); });

  // ---------- règles ----------
  const xpForLevel = (n) => 60 + 30 * (n - 1);
  function levelInfo(xp) {
    let level = 1, into = xp;
    while (into >= xpForLevel(level)) { into -= xpForLevel(level); level++; }
    return { level, into, need: xpForLevel(level) };
  }
  const multFor = (streak) => Math.min(5, Math.max(1, streak));
  const gainFor = (streak) => 10 * multFor(streak);
  const MULT_COLORS = ['#58CC02', '#A5D900', '#FFC800', '#FF9600', '#FF4B4B'];
  const QUESTION_TIME = 15;
  const starsFor = (correct) => (correct >= 10 ? 3 : correct >= 8 ? 2 : correct >= 5 ? 1 : 0);
  function rollRarity(ratio, perfect) {
    const r = Math.random();
    if (perfect) return r < 0.12 ? 'mythic' : r < 0.58 ? 'legendary' : 'epic';
    if (ratio >= 0.8) return r < 0.03 ? 'mythic' : r < 0.18 ? 'legendary' : r < 0.6 ? 'epic' : 'rare';
    if (ratio >= 0.5) return r < 0.01 ? 'mythic' : r < 0.06 ? 'legendary' : r < 0.26 ? 'epic' : r < 0.72 ? 'rare' : 'common';
    return r < 0.07 ? 'epic' : r < 0.3 ? 'rare' : r < 0.72 ? 'common' : 'base';
  }
  function pickBadge(rarity) {
    const pool = BADGES.filter((b) => b.rarity === rarity);
    const fresh = pool.filter((b) => !store.badges[b.id]);
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(Math.random() * from.length)];
  }
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
    .replace(/ ([?!:;»%])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
  const catById = (id) => CATEGORIES.find((c) => c.id === id);
  const $ = (id) => document.getElementById(id);
  const RAR = { base: '#9AA3AE', common: '#58CC02', rare: '#1CB0F6', epic: '#A560F0', legendary: '#FFC800', mythic: '#FF2E88' };
  const totalStars = () => CATEGORIES.reduce((s, c) => s + (store.catStars[c.id] || 0), 0);

  // ---------- mémoire des questions déjà posées ----------
  // Sans elle, chaque partie retirait au hasard dans les questions du thème : on revoyait
  // la moitié du thème à chaque partie, et la troisième n'apprenait plus rien. On retient
  // donc ce qui a été posé, et on ne rouvre un vivier que lorsqu'il n'a plus de quoi
  // remplir une partie complète. L'identifiant vient du TEXTE de la question, pas de sa
  // position : ajouter ou déplacer des questions dans data.js ne réinitialise rien.
  function qid(q) {
    let h = 2166136261;
    const t = q.q0 || q.q;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  const seenMap = () => (store.seen && typeof store.seen === 'object' ? store.seen : (store.seen = {}));
  function freshFrom(pool, need) {
    const seen = seenMap();
    const fresh = pool.filter((q) => !seen[qid(q)]);
    if (fresh.length >= need) return fresh;
    pool.forEach((q) => { delete seen[qid(q)]; });   // vivier épuisé : on le rouvre, lui seul
    save();
    return pool.slice();
  }
  function markSeen(qs) {
    const seen = seenMap();
    qs.forEach((q) => { seen[qid(q)] = 1; });
    save();
  }

  // ---------- types de question ----------
  // Un seul moteur : quel que soit le type, une question finit par porter `answers` et
  // `correct`. Le score, le journal et le récapitulatif n'ont donc rien à savoir du type ;
  // seul l'AFFICHAGE change (voir qcardHtml et answersHtml).
  const SHUFFLE_OK = new Set(['quiz', 'intrus', 'cloze']);
  const MODE_TAG = {
    intrus: { label: L('Trouve l’intrus', 'Spot the odd one out'), color: '#A855F7' },
    cloze: { label: L('Complète la phrase', 'Fill in the blank'), color: '#1CB0F6' },
    truefalse: { label: L('Vrai ou faux ?', 'True or false?'), color: '#58CC02' },
    plusmoins: { label: L('Plus ou moins ?', 'More or less?'), color: '#FF9F1C' },
    emoji: { label: L('Devine le mot', 'Guess the word'), color: '#E11D48' },
    anagramme: { label: L('Remets dans l’ordre', 'Unscramble it'), color: '#14B8A6' },
    estimation: { label: L('À ton avis…', 'Your best guess…'), color: '#B45309' },
  };
  // Vrai/Faux et Plus/Moins n'ont pas de réponses écrites dans data.js : les deux tuiles
  // sont toujours les mêmes, et leur ordre ne doit pas bouger (« Vrai » reste à gauche).
  const FIXED_ANSWERS = () => ({ truefalse: [L('Vrai', 'True'), L('Faux', 'False')], plusmoins: [L('Plus', 'More'), L('Moins', 'Less')] });
  // La question est traduite une seule fois, ici. Tout ce qui vient après — l'affichage,
  // le journal, le récapitulatif — ne voit plus qu'une question, dans la bonne langue.
  // q0 garde le texte français : la mémoire des questions déjà vues ne doit pas
  // repartir de zéro parce qu'on a changé de langue.
  function prepare(q0) {
    const q = lang === 'en' && q0.en ? { ...q0, ...q0.en, q0: q0.q } : { ...q0, q0: q0.q };
    const mode = q.mode || 'quiz';
    // L'anagramme et l'estimation n'ont pas de tuiles : on leur fabrique quand même la
    // réponse attendue, pour que le journal et le récapitulatif les traitent comme les autres.
    if (mode === 'anagramme') {
      let melange = [...q.mot];
      do { melange = shuffle(melange); } while (melange.join('') === q.mot && q.mot.length > 1);
      return { ...q, mode, melange, answers: [q.mot], correct: 0 };
    }
    if (mode === 'estimation') {
      const pas = q.pas || Math.max(1, Math.round((q.max - q.min) / 100));
      const depart = Math.round((q.min + q.max) / 2 / pas) * pas;
      return { ...q, mode, pas, depart, answers: [nombre(q.valeur) + (q.unite ? ' ' + q.unite : '')], correct: 0 };
    }
    const answers = FIXED_ANSWERS()[mode] || q.answers;
    if (!SHUFFLE_OK.has(mode)) return { ...q, mode, answers, correct: q.correct };
    const order = shuffle(answers.map((_, i) => i));
    return { ...q, mode, answers: order.map((i) => answers[i]), correct: order.indexOf(q.correct) };
  }

  // ---------- navigation ----------
  const app = $('app');
  let screen = '', game = null, flame = null, chestState = null, timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  function scan(root) { Emoji.scan(root); Flags.scan(root); }
  function teardown() {
    timers.forEach(clearTimeout); timers = [];
    cancelAnimationFrame(clockRaf); stopTimer();
    document.querySelectorAll('.go-count,.stamp-up').forEach((n) => n.remove());
    Emoji.cleanup(app);
    Feedback.hide(true);
    document.querySelectorAll('.modal,.banner,.kflash,.kpop,.kcombo').forEach((n) => { Emoji.cleanup(n); n.remove(); });
    document.body.classList.remove('power-mode');
  }
  // `calme` : on refait l'écran sans le rejouer. Changer de langue ne doit pas
  // ressembler à un rechargement — ni remonter en haut, ni refaire l'animation d'entrée.
  let calme = false;
  function mount(html, name) {
    teardown(); screen = name; app.innerHTML = html; scan(app);
    if (calme) app.querySelector('.screen')?.classList.add('calme');
    else app.scrollTop = 0;
    syncNav(); syncStuck(); majCloche();
  }

  // ---------- notifications ----------
  // Un seul endroit pour trois besoins : dire ce qui a changé à chaque mise à jour,
  // garder une trace des réussites, et rappeler une série en danger. Chaque entrée
  // porte ses deux langues, comme les questions : changer de langue ne la casse pas.
  const NOTIF_MAX = 40;
  const txtOf = (n) => (lang === 'en' && n.en ? n.en : n.fr);
  const nonLus = () => (store.notifs || []).filter((n) => !n.lu).length;

  function notify(n) {
    store.notifs = store.notifs || [];
    // `id` rend l'ajout idempotent : relancer l'application ne réempile pas la même notification.
    if (n.id && store.notifs.some((x) => x.id === n.id)) return false;
    store.notifs.unshift({ ...n, id: n.id || n.kind + ':' + Date.now(), at: Date.now(), lu: 0 });
    if (store.notifs.length > NOTIF_MAX) store.notifs.length = NOTIF_MAX;
    save(); majCloche();
    const t = txtOf(n);
    if (n.sys !== false) pousserSys(t.t, t.b || (t.l || []).join(' · '));
    return true;
  }

  function majCloche() {
    const k = nonLus();
    document.querySelectorAll('.bell').forEach((b) => {
      b.classList.toggle('has', k > 0);
      b.setAttribute('data-n', k > 9 ? '9+' : String(k));
    });
  }

  function ilYA(ts) {
    const sec = Math.max(0, (Date.now() - ts) / 1000);
    if (sec < 90) return L('à l’instant', 'just now');
    const mn = Math.round(sec / 60);
    if (mn < 60) return L('il y a ' + mn + ' min', mn + ' min ago');
    const h = Math.round(mn / 60);
    if (h < 24) return L('il y a ' + h + ' h', h + ' h ago');
    const j = Math.round(h / 24);
    return L('il y a ' + j + ' jour' + (j > 1 ? 's' : ''), j + ' day' + (j > 1 ? 's' : '') + ' ago');
  }

  // Notifications du système : seulement si l'utilisateur les a demandées. Sans serveur
  // de push, elles partent quand l'application tourne — c'est la limite, elle est assumée.
  const sysPret = () => 'Notification' in window && Notification.permission === 'granted';
  async function demanderSys() {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try { return (await Notification.requestPermission()) === 'granted'; } catch (e) { return false; }
  }
  function pousserSys(titre, corps) {
    if (!store.sysNotif || !sysPret() || document.visibilityState === 'visible') return;
    try {
      navigator.serviceWorker.ready.then((r) => r.showNotification(titre, {
        body: corps, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
        tag: 'akwaba', renotify: true, lang,
      })).catch(() => {});
    } catch (e) { /* notifications indisponibles sur cet appareil */ }
  }

  // Le panneau : la liste, la plus récente en haut. Tout passe en « lu » à l'ouverture,
  // après un instant, pour qu'on voie d'abord ce qui était neuf.
  function panneauNotifs() {
    const list = store.notifs || [];
    const corps = list.length ? list.map((n, i) => {
      const t = txtOf(n);
      const items = (t.l || []).map((x) => `<li>${esc(x)}</li>`).join('');
      return `<article class="nrow ${n.lu ? '' : 'neuf'}" style="--nc:${n.color || '#F77F00'};--i:${i}">
        <span class="nic">${n.emoji ? Emoji.html(n.emoji) : ''}</span>
        <span class="ntx">
          <b>${esc(t.t)}</b>
          ${t.b ? `<span>${esc(t.b)}</span>` : ''}
          ${items ? `<ul class="nlist">${items}</ul>` : ''}
          <i>${ilYA(n.at)}</i>
        </span></article>`;
    }).join('') : `<p class="nvide">${L('Rien de neuf pour l’instant. Joue, gagne des badges : ça se remplira.', 'Nothing new yet. Play, win badges, and this will fill up.')}</p>`;

    const m = document.createElement('div');
    m.className = 'modal nsheet';
    m.innerHTML = `<div class="dialog npanel" role="dialog" aria-modal="true" aria-label="${L('Notifications', 'Notifications')}">
      <span class="grab"></span>
      <div class="nhead"><h3>${L('Notifications', 'Notifications')}</h3>
        ${list.length ? `<button class="text-btn nclear" data-r="clear">${L('Tout effacer', 'Clear all')}</button>` : ''}</div>
      <div class="nlistwrap">${corps}</div>
      <div class="btns"><button class="btn ghost" data-r="close">${L('Fermer', 'Close')}</button></div>
    </div>`;
    document.body.appendChild(m); scan(m);
    const close = () => { m.classList.add('out'); Sfx.soft(); setTimeout(() => { Emoji.cleanup(m); m.remove(); }, 200); };
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b && b.dataset.r === 'clear') { store.notifs = []; save(); majCloche(); close(); return; }
      if (b || e.target === m) close();
    });
    m._close = close;
    Sfx.pop();
    later(() => { (store.notifs || []).forEach((n) => { n.lu = 1; }); save(); majCloche();
      m.querySelectorAll('.nrow.neuf').forEach((r) => r.classList.remove('neuf')); }, 1400);
  }

  const bellHtml = () => `<button class="bell ${nonLus() ? 'has' : ''}" data-n="${nonLus() > 9 ? '9+' : nonLus()}" data-act="notifs" aria-label="${L('Notifications', 'Notifications')}">${Art.icons.bell}</button>`;

  // ---------- barre de navigation flottante ----------
  const TABS = () => [['home', L('Accueil', 'Home'), 'tHome', 'home'], ['cats', L('Thèmes', 'Topics'), 'tGrid', 'play'],
    ['collection', L('Collection', 'Collection'), 'tMedal', 'collection'], ['profile', L('Profil', 'Profile'), 'tUser', 'profile']];
  const navEl = document.createElement('nav');
  navEl.className = 'tabbar'; navEl.setAttribute('aria-label', 'Navigation');
  const navHtml = () => '<i class="tab-pill"></i>' + TABS().map(([id, label, ic, act]) => `<button class="tab" data-tab="${id}" data-act="${act}" aria-label="${label}"><span class="ti">${Art.icons[ic]}</span><span class="tl">${label}</span></button>`).join('');
  navEl.innerHTML = navHtml();
  document.body.appendChild(navEl);
  // Voile flou derrière la barre : le contenu s'y dissout au lieu de passer dessous.
  const scrimEl = document.createElement('div');
  scrimEl.className = 'scrim'; scrimEl.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(scrimEl, navEl);
  const pill = navEl.querySelector('.tab-pill');
  let pillAt = null;
  function movePill(animate) {
    const t = navEl.querySelector('.tab.active');
    if (!t) return;
    const to = { l: t.offsetLeft, w: t.offsetWidth };
    const from = pillAt;
    pillAt = to;
    pill.style.left = to.l + 'px'; pill.style.width = to.w + 'px';
    if (!animate || !from || from.l === to.l || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const l = Math.min(from.l, to.l), r = Math.max(from.l + from.w, to.l + to.w);
    pill.animate([
      { left: from.l + 'px', width: from.w + 'px' },
      { left: l + 'px', width: (r - l) + 'px', offset: 0.42, easing: 'cubic-bezier(.3,1.5,.5,1)' },
      { left: to.l + 'px', width: to.w + 'px' },
    ], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)' });
  }
  function syncNav() {
    const on = TABS().some((t) => t[0] === screen);
    const wasOn = navEl.classList.contains('on');
    navEl.classList.toggle('on', on);
    scrimEl.classList.toggle('on', on);
    navEl.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === screen));
    if (on) movePill(wasOn);
  }
  addEventListener('resize', () => { pillAt = null; movePill(false); });

  // L'en-tête collé prend son ombre dès que l'écran a bougé : sans ce signal,
  // rien ne distingue à l'œil une barre qui tient d'une barre qui n'a pas encore
  // eu l'occasion de défiler.
  function syncStuck() {
    const h = app.querySelector('.screen > .head, .screen > .hud-top');
    if (h) h.classList.toggle('stuck', app.scrollTop > 2);
  }
  app.addEventListener('scroll', syncStuck, { passive: true });
  const isTab = () => TABS().some((t) => t[0] === screen);
  function tab(fn, name) {
    if (screen === name) return;
    if (isTab() && !busy) fn(); else go(fn);
  }
  let busy = false;
  function go(fn, ...args) {
    if (busy) return;
    busy = true;
    const c = document.createElement('div');
    c.className = 'curtain in'; c.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(c);
    Sfx.whoosh();
    setTimeout(() => {
      fn(...args);
      c.className = 'curtain out';
      setTimeout(() => { c.remove(); busy = false; }, 440);
    }, 380);
  }

  // ---------- fenêtre de dialogue ----------
  function dialog({ emoji, title, text, ok, cancel, center = false, body = '', row = false }) {
    return new Promise((resolve) => {
      const m = document.createElement('div');
      m.className = 'modal' + (center ? ' center' : '');
      m.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">
        ${center ? '' : '<span class="grab"></span>'}
        ${emoji ? Emoji.html(emoji) : ''}${body}
        ${title ? `<h3>${title}</h3>` : ''}${text ? `<p>${text}</p>` : ''}
        <div class="btns${row ? ' row' : ''}">
          ${cancel && cancel.btn ? `<button class="btn ${cancel.cls || ''}" data-r="cancel">${cancel.label}</button>` : ''}
          ${ok ? `<button class="btn ${ok.cls || ''}" data-r="ok">${ok.label}</button>` : ''}
          ${cancel && !cancel.btn ? `<button class="text-btn ${cancel.cls || ''}" data-r="cancel">${cancel.label}</button>` : ''}
        </div></div>`;
      document.body.appendChild(m); scan(m);
      const close = (r) => {
        m.classList.add('out'); Sfx.soft();
        setTimeout(() => { Emoji.cleanup(m); m.remove(); }, 200);
        resolve(r);
      };
      m.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]');
        if (b) close(b.dataset.r === 'ok');
        else if (e.target === m) close(null);
      });
      m._close = () => close(null);
      Sfx.pop();
    });
  }

  // ---------- barre de niveau ----------
  function levelBar(xp, id) {
    const lv = levelInfo(xp), pct = (lv.into / lv.need) * 100;
    return `<div class="lvl-card card" id="${id}" style="--i:2">
      <div class="lvl-badge" data-b><small>${L('NIV.', 'LVL')}</small><b data-bl>${lv.level}</b></div>
      <div class="lvl-main">
        <div class="lvl-head"><span class="t">${L('Niveau', 'Level')} <span data-l>${lv.level}</span></span><span class="xp">${L('encore', '')} <b data-left>${lv.need - lv.into}</b> ${L('XP', 'XP to go')}</span></div>
        <div class="lvl-track"><div class="lvl-fill" style="width:${pct}%"></div></div>
      </div></div>`;
  }
  function setLevelBar(root, xp) {
    const lv = levelInfo(xp), pct = (lv.into / lv.need) * 100;
    const fill = root.querySelector('.lvl-fill');
    fill.classList.remove('anim'); fill.style.width = pct + '%';
    root.querySelector('[data-l]').textContent = lv.level; root.querySelector('[data-bl]').textContent = lv.level;
    root.querySelector('[data-left]').textContent = lv.need - lv.into;
  }
  // remplit la barre de fromXp à toXp, niveau par niveau
  function animateLevel(root, fromXp, toXp) {
    let cur = fromXp;
    const stepTo = () => {
      if (!root.isConnected) return;
      const lv = levelInfo(cur), base = cur - lv.into, end = base + lv.need;
      const f = root.querySelector('.lvl-fill');
      void f.offsetWidth; f.classList.add('anim');
      if (toXp < end) {
        const pct = ((toXp - base) / lv.need) * 100;
        Fx.countUp(root.querySelector('[data-left]'), lv.need - (toXp - base), { from: lv.need - lv.into, dur: 900 });
        f.style.width = pct + '%';
        return;
      }
      f.style.width = '100%';
      Fx.countUp(root.querySelector('[data-left]'), 0, { from: lv.need - lv.into, dur: 900 });
      later(() => {
        cur = end;
        const track = root.querySelector('.lvl-track');
        track.classList.remove('zing'); void track.offsetWidth; track.classList.add('zing');
        setLevelBar(root, cur);
        const fl = root.querySelector('.lvl-fill'); fl.style.width = '0%';
        const b = root.querySelector('[data-b]'); b.classList.remove('bump', 'jump'); void b.offsetWidth; b.classList.add('jump');
        const bc = Fx.center(b);
        Fx.burst(bc.x, bc.y, { n: 30, colors: ['#F77F00', '#FFC800', '#FFFFFF'], speed: 420, spread: Math.PI * 2, kind: 'star', size: 8, grav: 350 });
        Sfx.levelUp(); Fx.buzz([20, 30, 40]);
        Feedback.announce({ title: L('Niveau ', 'Level ') + levelInfo(cur).level + ' !', sub: L('Tu montes en grade', 'You are moving up'), color: '#00A86B', emoji: '2b50', rays: true });
        later(stepTo, 700);
      }, 950);
    };
    stepTo();
  }

  Emoji.preload(['1f44b', '1f3c6', '26a1', '1f973', '1f62c', '1f60e', '1f389', '2b50', '1f451', '1f941', '26bd', '1f3ad', '1f3b6']);

  // ---------- accueil ----------
  const logoHtml = (cls = '') => {
    const letters = (w) => [...w].map((c, k) => `<span class="ch" style="--k:${k}">${c}</span>`).join('');
    return `<h1 class="logo ${cls}" data-act="logo"><span class="w1">${letters('AKWABA')}</span><span class="w2">${letters('QUIZ')}</span></h1>`;
  };

  const keyOf = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const dayKey = () => keyOf(new Date());
  const dayBack = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

  // ---------- la série du jour ----------
  // Elle compte les JOURS joués d'affilée, pas les bonnes réponses : revenir demain vaut
  // mieux que six parties ce soir. Elle réutilise la flamme à paliers de la partie, donc
  // 3 jours l'allument, puis 5, 7 et 10 la font changer de couleur.
  let dayFlameUp = 0;            // > 0 : la série a avancé, l'accueil doit le fêter
  function touchDay() {
    const today = dayKey();
    if (store.lastDay === today) return;
    store.dayStreak = store.lastDay === keyOf(dayBack(1)) ? (store.dayStreak || 0) + 1 : 1;
    store.lastDay = today;
    store.bestDayStreak = Math.max(store.bestDayStreak || 0, store.dayStreak);
    store.playedDays = (store.playedDays || []).concat(today).slice(-40);
    dayFlameUp = store.dayStreak;
  }
  // Jouée aujourd'hui, en danger (hier mais pas encore aujourd'hui), ou éteinte.
  function dayState() {
    const n = store.dayStreak || 0;
    if (store.lastDay === dayKey()) return { n, state: 'on' };
    if (n > 0 && store.lastDay === keyOf(dayBack(1))) return { n, state: 'risk' };
    return { n: 0, state: 'off' };
  }
  const dailyCat = () => { const d = new Date(), day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); return CATEGORIES[day % CATEGORIES.length]; };
  // ---------- les formats de partie ----------
  // Chaque format est une scène du pays : le délestage qui coupe le courant, le gbaka
  // d'où l'on descend à la première erreur, le maquis où l'on reste tant qu'on veut,
  // le farotage où l'on mise devant tout le monde. Les règles vivent toutes ici.
  //   sansFin : la partie n'a pas de nombre de questions fixé
  //   rec     : la clé du record dans la sauvegarde
  //   jauge   : ce qui s'affiche à droite du bandeau (coeurs, horloge, cagnotte, compteur)
  const MODES = {
    classic: { nom: () => L('Classique', 'Classic'), emoji: '1f3b2', color: '#58CC02', rec: 'bestScore', jauge: 'coeurs' },
    defi: { nom: () => L('Défi du jour', 'Daily challenge'), emoji: '1f381', color: '#F77F00', rec: 'bestScore', jauge: 'coeurs' },
    chrono: { nom: () => L('Le Délestage', 'The Blackout'), sub: 1, emoji: '26a1', color: '#1CB0F6',
      sansFin: true, rec: 'bestChrono', jauge: 'horloge', total: 60 },
    survie: { nom: () => L('Le Gbaka', 'The Gbaka'), sub: 1, emoji: '1f68c', fige: 0.08, color: '#FF4B4B',
      sansFin: true, rec: 'bestSurvie', jauge: 'coeurs' },
    maquis: { nom: () => L('Le Maquis', 'The Maquis'), sub: 1, emoji: '1f357', color: '#A855F7',
      sansFin: true, rec: 'bestMaquis', jauge: 'compteur' },
    farot: { nom: () => L('Le Farotage', 'The Flex'), sub: 1, emoji: '1f48e', color: '#FFB800',
      rec: 'bestFarot', jauge: 'cagnotte' },
  };
  const def = (m) => MODES[m] || MODES.classic;
  const modeEmoji = (d) => Emoji.html(d.emoji, d.fige ? { static: d.fige } : {});
  const POT_DEPART = 500;
  let lastTap = null;
  addEventListener('pointerdown', (e) => { lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);

  // carte de mode, d'après la maquette : couleur pleine (vedette) ou neutre avec icône colorée
  const modeCard = (id, emoji, color, title, sub, tag, solid) => `<button class="mode ${solid ? 'solid' : 'plain'}" data-act="mode" data-mode="${id}" style="--mc:${color}">
      <span class="m-top"><span class="m-ic">${Emoji.html(emoji, (MODES[id] || {}).fige ? { static: MODES[id].fige } : {})}</span><span class="m-tag">${tag}</span></span>
      <span class="m-txt"><b>${title}</b><span>${esc(sub)}</span></span></button>`;

  // La semaine écoulée : sept pastilles, du plus ancien à aujourd'hui.
  function weekHtml() {
    const played = new Set(store.playedDays || []);
    const JOURS = L(['D', 'L', 'M', 'M', 'J', 'V', 'S'], ['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    return [6, 5, 4, 3, 2, 1, 0].map((back) => {
      const d = dayBack(back), on = played.has(keyOf(d));
      return `<i class="${on ? 'on' : ''}${back === 0 ? ' today' : ''}" style="--k:${6 - back}"><em>${JOURS[d.getDay()]}</em><s></s></i>`;
    }).join('');
  }

  function dayFlameCard(i) {
    const { n, state } = dayState();
    const txt = state === 'on' ? (n > 1 ? n + L(' jours d’affilée', ' days in a row') : L('Série lancée !', 'Streak started!'))
      : state === 'risk' ? L('Ta série de ' + n + (n > 1 ? ' jours' : ' jour') + ' est en jeu', 'Your ' + n + '-day streak is at risk')
      : L('Aucune série en cours', 'No streak going');
    const sub = state === 'on' ? (n >= 10 ? L('Tu es intouchable. Reviens demain.', 'Untouchable. Come back tomorrow.') : L('Reviens demain pour la faire grandir', 'Come back tomorrow to grow it'))
      : state === 'risk' ? L('Joue une partie aujourd’hui pour la garder', 'Play one game today to keep it')
      : L('Joue un jour après l’autre pour l’allumer', 'Play day after day to light it up');
    return `<article class="dayflame card ${state}" style="--i:${i}" data-act="dayflame" role="button" tabindex="0">
        <div class="df-row">
          <span class="df-fire"><span class="fslot"></span></span>
          <span class="df-txt"><b>${txt}</b><span>${sub}</span></span>
          <span class="df-n">${n}</span>
        </div>
        <div class="df-week">${weekHtml()}</div>
      </article>`;
  }

  function home() {
    const lv = levelInfo(store.totalXp);
    const daily = dailyCat();
    mount(`
      <section class="screen screen-home has-nav">
        <header class="hud-top" style="--i:0">
          <button class="hchip fire ${store.bestStreak ? 'lit' : ''}" data-act="profile" aria-label="${L('Ta meilleure série', 'Your best streak')}"><span class="fslot"></span><b>${store.bestStreak}</b></button>
          <button class="hchip gem" data-act="profile" aria-label="${L('Ton XP', 'Your XP')}">${Emoji.html('1f48e')}<b>${store.totalXp}</b></button>
          <span class="grow"></span>
          ${bellHtml()}
          <button class="hchip lvl" data-act="profile" aria-label="${L('Ton niveau', 'Your level')}"><b>${L('Niv.', 'Lvl')} ${lv.level}</b></button>
        </header>
        <article class="hcard card" style="--i:1">
          <div class="hc-row">
            <div class="hc-txt">
              <span class="hc-kick">${Art.icons.medal || ''}${L('Niveau', 'Level')} ${lv.level} · ${lv.need - lv.into} ${L('XP restants', 'XP to go')}</span>
              <h1 class="hc-title" data-act="logo">AKWABA <span>QUIZ</span></h1>
              <span class="hc-sub">${nombre(QUESTIONS.length)} questions · ${CATEGORIES.length} ${L('thèmes', 'topics')}</span>
            </div>
            <span class="hc-art">${Emoji.html('1f3c6')}</span>
          </div>
          <button class="btn big ok hc-play" data-act="play"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>${L('Jouer !', 'Play!')}</button>
        </article>
        ${dayFlameCard(2)}
        <h2 class="sec-t" style="--i:3">${L('Modes de jeu', 'Game modes')}</h2>
        <div class="modes" style="--i:4">
          ${modeCard('defi', '1f381', '#F77F00', L('Défi du jour', 'Daily challenge'), tr(daily, 'name'), store.daily === dayKey() ? L('Relevé', 'Done') : 'XP x2', true)}
          ${modeCard('chrono', '26a1', '#1CB0F6', L('Le Délestage', 'The Blackout'), L('60 s avant la coupure', '60 s before the cut'), store.bestChrono ? L('Record ', 'Best ') + store.bestChrono : '60 s', true)}
          ${modeCard('survie', '1f68c', '#FF4B4B', L('Le Gbaka', 'The Gbaka'), L('Erreur = terminus', 'One slip, last stop'), store.bestSurvie ? 'Max ' + store.bestSurvie : L('1 vie', '1 life'))}
          ${modeCard('maquis', '1f357', '#A855F7', L('Le Maquis', 'The Maquis'), L('Jusqu’à la fermeture', 'Until closing time'), store.bestMaquis ? L('Record ', 'Best ') + store.bestMaquis : L('Sans fin', 'Endless'))}
          ${modeCard('farot', '1f48e', '#FFB800', L('Le Farotage', 'The Flex'), L('Mise tes points', 'Bet your points'), store.bestFarot ? L('Record ', 'Best ') + nombre(store.bestFarot) : '500 pts')}
          ${modeCard('mix', '1f3b2', '#58CC02', L('Mélange', 'Mixed'), L('Tous les thèmes', 'Every topic'), '10 Q')}
        </div>
      </section>`, 'home');
    const hf = Flame.create(document.querySelector('.hchip.fire .fslot'), { h: 22 });
    if (store.bestStreak >= Flame.FIRST_TIER) later(() => hf.setStreak(store.bestStreak), 550);
    // La flamme des jours : même objet que celle de la partie, donc mêmes paliers de couleur.
    const { n, state } = dayState();
    const df = Flame.create(document.querySelector('.dayflame .fslot'), { h: 34 });
    if (state !== 'off' && n > 0) later(() => df.setStreak(n), 650);
    // le chiffre et la semaine prennent la couleur du palier atteint, comme la flamme
    const tn = Flame.tierFor(n);
    if (tn >= 0) document.querySelector('.dayflame').style.setProperty('--flame-c', Flame.TIERS[tn].ink);
    if (dayFlameUp) {
      const up = dayFlameUp; dayFlameUp = 0;
      const tier = Flame.tierFor(up);
      later(() => {
        Sfx.streak(Math.min(5, up));
        const card = document.querySelector('.dayflame');
        if (card) { const c = Fx.center(card.querySelector('.df-fire')); Fx.burst(c.x, c.y, { n: 26, colors: ['#FF8A00', '#FFC800', '#FFFFFF'], speed: 330, spread: Math.PI * 2, kind: 'star', size: 7, grav: 320 }); }
        Feedback.announce({ title: up > 1 ? up + L(' jours d’affilée !', ' days in a row!') : L('Série lancée !', 'Streak started!'),
          sub: tier >= 0 ? L('Flamme ' + Flame.TIERS[tier].name, 'Flame: ' + Flame.TIERS[tier].en) : L('Reviens demain pour la garder', 'Come back tomorrow to keep it'),
          color: tier >= 0 ? Flame.TIERS[tier].ink : '#F77F00', emoji: '1f525', rays: true });
      }, 900);
    }
  }

  // ---------- profil ----------
  // La tuile « meilleure série » : flamme vivante, teinte du palier atteint.
  function flameTile(n, i) {
    const t = Flame.tierFor(n);
    const c = t >= 0 ? Flame.TIERS[t].ink : '#FF7A1A';
    const pal = t >= 0 ? `<span class="pal">${L(Flame.TIERS[t].name, Flame.TIERS[t].en)}</span>` : '';
    return `<button class="pstat fire" data-act="dayflame" style="--i:${i};--pc:${c}">
      <span class="ic"><span class="fslot"></span></span><b>${n}</b>
      <span class="lb">${L('Meilleure série', 'Best streak')}</span>${pal}</button>`;
  }

  function profile() {
    const owned = BADGES.filter((b) => store.badges[b.id]).length;
    const lv = levelInfo(store.totalXp);
    const dark = currentTheme() === 'dark';
    const { n: jours } = dayState();
    const vues = Object.keys(store.seen || {}).length;
    const tile = (act, emoji, n, label, i, c) =>
      `<button class="pstat" data-act="${act}" style="--i:${i};--pc:${c}"><span class="ic">${Emoji.html(emoji)}</span><b>${n}</b><span class="lb">${label}</span></button>`;
    // Un record par format : c'est là que se lit vraiment la progression.
    const records = [
      ['classic', store.bestScore, L('points', 'points')],
      ['chrono', store.bestChrono || 0, L('réponses', 'answers')],
      ['survie', store.bestSurvie || 0, L('arrêts', 'stops')],
      ['maquis', store.bestMaquis || 0, L('réponses', 'answers')],
      ['farot', store.bestFarot || 0, L('points', 'points')],
    ].map(([m, v, u], i) => {
      const d = def(m);
      return `<div class="prow" style="--pc:${d.color};--i:${i}">
        <span class="pr-ic">${modeEmoji(d)}</span>
        <span class="grow">${esc(d.nom())}</span>
        <b>${v ? nombre(v) : '—'}</b><small>${v ? u : ''}</small></div>`;
    }).join('');
    const parfaits = CATEGORIES.filter((c) => (store.catStars[c.id] || 0) === 3).length;
    const pctVues = Math.round((vues / QUESTIONS.length) * 100);
    mount(`
      <section class="screen screen-profile has-nav">
        <div class="head" style="--i:0"><h2 class="h2">${L('Mon profil', 'My profile')}</h2>
          <button class="icon-btn" data-act="langToggle" aria-label="${L('Changer de langue', 'Change language')}"><span class="lang-sw">${lang.toUpperCase()}</span></button></div>
        ${levelBar(store.totalXp, 'profLvl')}
        <div class="pgrid">
          ${flameTile(store.bestStreak, 2)}
          ${tile('stat" data-k="record', '1f3c6', nombre(store.bestScore), L('Record', 'Best score'), 3, '#FFB800')}
          ${tile('stat" data-k="stars', '2b50', totalStars(), plur(totalStars(), 'Étoile', 'Étoiles', 'Star', 'Stars'), 4, '#FFD60A')}
          ${tile('collection', '1f947', owned, plur(owned, 'Badge', 'Badges', 'Badge', 'Badges'), 5, '#1CB0F6')}
          ${tile('dayflame', '1f4c8', jours, plur(jours, 'Jour d’affilée', 'Jours d’affilée', 'Day in a row', 'Days in a row'), 6, '#58CC02')}
          ${tile('play', '1f3b2', store.gamesPlayed, plur(store.gamesPlayed, 'Partie', 'Parties', 'Game', 'Games'), 7, '#A855F7')}
        </div>

        <div class="pcard card" style="--i:8">
          <h3 class="ph">${L('Tes records', 'Your records')}</h3>
          ${records}
        </div>

        <div class="pcard card" style="--i:9">
          <h3 class="ph">${L('Ta progression', 'Your progress')}</h3>
          <div class="pprog">
            <div class="pp-line"><span class="grow">${L('Questions déjà vues', 'Questions already seen')}</span><b>${nombre(vues)} / ${nombre(QUESTIONS.length)}</b></div>
            <div class="pp-track"><i style="width:${Math.min(100, pctVues)}%;--pc:#1CB0F6"><span></span></i></div>
            <div class="pp-line"><span class="grow">${L('Thèmes à 3 étoiles', 'Topics at 3 stars')}</span><b>${parfaits} / ${CATEGORIES.length}</b></div>
            <div class="pp-track"><i style="width:${Math.round((parfaits / CATEGORIES.length) * 100)}%;--pc:#FFD60A"><span></span></i></div>
            <div class="pp-line"><span class="grow">${L('Badges collectionnés', 'Badges collected')}</span><b>${owned} / ${BADGES.length}</b></div>
            <div class="pp-track"><i style="width:${Math.round((owned / BADGES.length) * 100)}%;--pc:#A855F7"><span></span></i></div>
          </div>
        </div>

        <div class="settings card" style="--i:10">
          <h3 class="ph">${L('Réglages', 'Settings')}</h3>
          <div class="srow lang"><span class="si">${Art.icons.globe}</span><span class="grow">${L('Langue', 'Language')}</span>
            <span class="segm">
              <button class="sg ${lang === 'fr' ? 'on' : ''}" data-act="setLang" data-v="fr">FR</button>
              <button class="sg ${lang === 'en' ? 'on' : ''}" data-act="setLang" data-v="en">EN</button>
            </span></div>
          <button class="srow" data-act="theme"><span class="si">${Art.icons.moon}</span><span class="grow">${L('Mode sombre', 'Dark mode')}</span><span class="tog ${dark ? 'on' : ''}"><i></i></span></button>
          <button class="srow" data-act="sound"><span class="si">${Art.icons.soundOn}</span><span class="grow">${L('Effets sonores', 'Sound effects')}</span><span class="tog ${store.sound ? 'on' : ''}"><i></i></span></button>
          <button class="srow" data-act="sysNotif"><span class="si">${Art.icons.bell}</span><span class="grow">${L('Notifications', 'Notifications')}</span><span class="tog ${store.sysNotif && sysPret() ? 'on' : ''}"><i></i></span></button>
        </div>

        <div class="settings card" style="--i:11">
          <h3 class="ph">${L('Mes données', 'My data')}</h3>
          <p class="mut pnote">${L('Tout est gardé sur cet appareil, rien ne part ailleurs.', 'Everything stays on this device; nothing leaves it.')}</p>
          <button class="srow danger" data-act="labReset"><span class="si">${Art.icons.trash}</span><span class="grow">${L('Tout effacer', 'Erase everything')}</span><span class="chev">${Art.icons.next}</span></button>
        </div>

        <p class="mut pfoot" style="--i:12"><span id="build" class="build">—</span></p>
      </section>`, 'profile');
    montrerBuild();
    // La tuile de série porte une vraie flamme, à la couleur de son palier :
    // une image fixe dirait toujours « orange », quelle que soit la série atteinte.
    const fslot = app.querySelector('.pstat.fire .fslot');
    if (fslot) {
      const pf = Flame.create(fslot, { h: 42 });
      if (store.bestStreak >= Flame.FIRST_TIER) later(() => pf.setStreak(store.bestStreak), 420);
    }
  }

  // ---------- thèmes ----------
  function categories() {
    const daily = dailyCat();
    const parTheme = {};
    QUESTIONS.forEach((q) => { parTheme[q.cat] = (parTheme[q.cat] || 0) + 1; });
    const hex = daily.color.slice(1).match(/../g).map((h) => parseInt(h, 16) / 255);
    const pale = 0.2126 * hex[0] + 0.7152 * hex[1] + 0.0722 * hex[2] > 0.55;
    const cards = CATEGORIES.map((c, i) => `
      <button class="cat" data-act="start" data-cat="${c.id}" style="--cc:${c.color};--i:${i + 1}">
        <span class="art">${Art.render(c.art)}</span>
        <span class="name">${esc(tr(c, 'name'))}</span>
        <span class="blurb">${esc(tr(c, 'blurb'))}</span>
        <span class="cq">${nombre(parTheme[c.id] || 0)} questions</span>
        ${Art.stars(store.catStars[c.id] || 0)}
      </button>`).join('');
    mount(`
      <section class="screen screen-cats has-nav">
        <div class="head"><h2 class="h2">${L('Choisis ton thème', 'Pick your topic')}</h2></div>
        <button class="daily${pale ? ' pale' : ''}" data-act="mode" data-mode="defi" style="--cc:${daily.color}">
          <span class="d-art">${Art.render(daily.art)}</span>
          <span class="d-txt"><small>${L('Thème du jour', 'Topic of the day')}</small><b>${esc(tr(daily, 'name'))}</b><span>${esc(tr(daily, 'blurb'))}</span></span>
          <span class="d-go">${Art.icons.next}</span>
        </button>
        <div class="cat-grid">
          <button class="cat all" data-act="start" data-cat="all" style="--i:0">
            <span class="art">${Emoji.html('1f3b2')}</span>
            <span><span class="name">${L('Tout mélanger', 'Mix it all')}</span><br><span class="blurb">${L('10 au hasard parmi ', '10 at random from ')}${nombre(QUESTIONS.length)} questions</span></span>
          </button>
          ${cards}
        </div>
      </section>`, 'cats');
  }

  // ---------- partie ----------
  function newGame(cat, mode = 'classic') {
    const pool = cat === 'all' ? QUESTIONS : QUESTIONS.filter((q) => q.cat === cat);
    const d = def(mode), endless = !!d.sansFin;
    // Les questions encore jamais posées passent devant ; les autres suivent, pour qu'une
    // partie sans fin ne s'arrête pas net quand le vivier frais est consommé.
    const fresh = freshFrom(pool, endless ? Math.min(pool.length, 25) : QUESTIONS_PER_GAME);
    const isFresh = new Set(fresh);
    const ordered = shuffle(fresh).concat(shuffle(pool.filter((q) => !isFresh.has(q))));
    const qs = ordered.slice(0, endless ? pool.length : QUESTIONS_PER_GAME).map(prepare);
    // Au maquis et au farotage, ce ne sont pas des cœurs qui tiennent la partie :
    // c'est l'envie de rester, ou la cagnotte. On met les vies hors d'atteinte.
    const lives = mode === 'survie' ? 1 : mode === 'chrono' || mode === 'maquis' || mode === 'farot' ? 99 : store.startLives || 3;
    const qtime = mode === 'chrono' ? 0 : mode === 'survie' ? 10 : mode === 'maquis' ? 20 : QUESTION_TIME;
    const xpMul = mode === 'defi' && store.daily !== dayKey() ? 2 : 1;
    return { cat, mode, qs, i: 0, lives, maxLives: lives, qtime, xpMul, left: 60000, xp: 0, streak: 0,
      bestStreak: 0, correct: 0, locked: false, chest: null, done: 0, log: [], pot: POT_DEPART, bet: 0 };
  }

  function quiz(cat, mode = 'classic') {
    game = newGame(cat, mode);
    const d = def(mode), c = cat === 'all' ? null : catById(cat);
    const pill = d.sub || mode === 'farot'
      ? `<span class="cat-pill" style="--cc:${d.color}"><span class="mini">${modeEmoji(d)}</span><span class="nm">${esc(d.nom())}</span></span>`
      : c ? `<span class="cat-pill" style="--cc:${c.color}"><span class="mini">${Art.render(c.art)}</span><span class="nm">${esc(tr(c, 'name'))}</span>${game.xpMul > 1 ? '<span class="x2">XP x2</span>' : ''}</span>`
      : `<span class="cat-pill" style="--cc:#F77F00"><span class="mini">${Emoji.html('1f3b2')}</span><span class="nm">${L('Tout mélangé', 'All mixed')}</span></span>`;
    const jauge = d.jauge === 'horloge' ? '<span class="gclock" id="gclock">60</span>'
      : d.jauge === 'cagnotte' ? `<span class="gpot" id="gpot">${nombre(POT_DEPART)}</span>`
      : d.jauge === 'compteur' ? '<span class="gcount" id="gcount">0</span>'
      : `<div class="hearts" id="hearts">${Array.from({ length: game.maxLives }, (_, i) => Art.heart(i)).join('')}</div>`;
    mount(`
      <section class="screen screen-quiz">
        <div class="hud">
          <button class="icon-btn quit" data-act="quit" aria-label="Quitter">${Art.icons.close}</button>
          <div class="prog" id="prog"><div class="fill"></div></div>
          ${jauge}
        </div>
        <div class="subhud">
          ${pill}<span class="grow"></span>
          <span class="streak" id="streak" title="Série de bonnes réponses"><span class="fslot"></span><span class="odo" data-v="0"><span class="col"><b>0</b></span></span></span>
          <span class="mult" id="mult" style="--mc:${MULT_COLORS[0]}">x1</span>
          <span class="chip xp" id="xpChip">${Emoji.html('1f48e')}<span id="xpN">0</span></span>
        </div>
        <div id="qwrap"></div>
      </section>`, 'quiz');
    flame = Flame.create($('streak').querySelector('.fslot'), { h: 28 });
    if (mode === 'farot') renderMise(); else renderQuestion();
    if (mode === 'chrono') countdownIntro(() => startClock());
  }

  // ---------- Le Farotage : on mise avant de voir la question ----------
  // Faroter, c'est sortir son argent devant tout le monde. La cagnotte part de 500 :
  // une bonne réponse double la mise, une mauvaise l'emporte. À zéro, la soirée est finie.
  function misesFor(pot) {
    const crans = [[L('Un quart', 'A quarter'), 0.25], [L('La moitié', 'Half of it'), 0.5], [L('Tout faroter', 'Everything'), 1]];
    const out = [];
    crans.forEach(([label, part]) => {
      const v = Math.max(25, Math.min(pot, Math.round(pot * part / 25) * 25));
      if (!out.some((m) => m.v === v)) out.push({ label, v });
    });
    return out;
  }
  function renderMise() {
    const g = game;
    g.locked = true;
    stopTimer();
    const mises = misesFor(g.pot);
    $('qwrap').innerHTML = `
      <div class="qcard card mise-card">
        <span class="qtag" style="--qc:#FFB800">Question ${g.i + 1}</span>
        <div class="art">${Emoji.html('1f48e')}</div>
        <p class="q">${L('Combien tu farotes ?', 'How much do you flex?')}</p>
        <p class="qind">${L('Tu as <b>' + nombre(g.pot) + '</b> points en poche', 'You hold <b>' + nombre(g.pot) + '</b> points')}</p>
      </div>
      <div class="answers" id="mises">
        ${mises.map((m, i) => `<button class="ans mise" data-act="mise" data-v="${m.v}" style="--d:${150 + i * 80}ms">
          <span class="k">${Emoji.html('1f48e')}</span><span>${m.label}</span><b>${nombre(m.v)}</b></button>`).join('')}
      </div>`;
    scan($('qwrap'));
    updateHud();
  }
  function mise(t) {
    const g = game;
    if (!g || g.mode !== 'farot') return;
    g.bet = +t.dataset.v;
    Sfx.coin();
    renderQuestion();
  }
  // La cagnotte après la réponse. Appelé une seule fois par question, des deux côtés.
  function farotApres(ok) {
    const g = game;
    if (g.mode !== 'farot') return;
    const avant = g.pot;
    g.pot = Math.max(0, g.pot + (ok ? g.bet : -g.bet));
    g.lives = g.pot > 0 ? 99 : 0;
    const el = $('gpot');
    if (el) {
      Fx.countUp(el, g.pot, { from: avant, dur: 600, fmt: nombre });
      el.classList.remove('up', 'down'); void el.offsetWidth;
      el.classList.add(ok ? 'up' : 'down');
    }
  }

  // 3, 2, 1… Partez ! puis 60 secondes au total
  function countdownIntro(done) {
    const g = game;
    g.paused = true;
    const o = document.createElement('div'); o.className = 'go-count';
    document.body.appendChild(o);
    const steps = ['3', '2', '1', 'Partez !'];
    steps.forEach((s, k) => later(() => {
      o.innerHTML = `<span class="${k === 3 ? 'go' : ''}">${s}</span>`;
      if (k === 3) { Sfx.zap(); Fx.burst(innerWidth / 2, innerHeight * 0.45, { n: 40, speed: 520, spread: Math.PI * 2 }); } else Sfx.tock();
    }, k * 650));
    later(() => { o.remove(); if (game === g) { g.paused = false; done(); } }, steps.length * 650 + 150);
  }
  let clockRaf = 0;
  function startClock() {
    const g = game;
    const clock = $('gclock'), fill = $('prog').querySelector('.fill');
    let last = performance.now(), shown = 60;
    const frame = (now) => {
      const dt = now - last; last = now;
      if (game !== g || g.over) return;
      if (!g.paused && !document.hidden) g.left -= dt;
      fill.style.width = Math.max(0, g.left / 600) + '%';
      const s = Math.max(0, Math.ceil(g.left / 1000));
      if (s !== shown) {
        shown = s; clock.textContent = s;
        if (s <= 5 && s > 0) {
          clock.classList.add('low'); clock.classList.remove('beat'); void clock.offsetWidth; clock.classList.add('beat');
          const v = document.createElement('div'); v.className = 'vign'; document.body.appendChild(v); setTimeout(() => v.remove(), 750);
          Sfx.tock(); Fx.buzz(25);
        }
      }
      if (g.left <= 0) {
        g.over = true; g.locked = true;
        const a = $('answers'); if (a) a.classList.add('locked');
        // le délestage : le courant saute pour de bon, puis on fait les comptes
        const noir = document.createElement('div'); noir.className = 'coupure';
        document.body.appendChild(noir); setTimeout(() => noir.remove(), 1200);
        const st = document.createElement('div'); st.className = 'stamp-up'; st.textContent = L('Le courant a sauté', 'The power went out');
        document.body.appendChild(st); setTimeout(() => st.remove(), 1300);
        Sfx.slam(); Fx.shake(app, 8); Feedback.hide(true);
        later(() => go(results), 1400);
        return;
      }
      clockRaf = requestAnimationFrame(frame);
    };
    clockRaf = requestAnimationFrame(frame);
  }

  // compteur qui roule comme un compteur kilométrique
  function odo(el, to) {
    const col = el.querySelector('.col'), from = +el.dataset.v || 0;
    if (from === to) return;
    el.dataset.v = to;
    col.style.transition = 'none'; col.style.transform = '';
    col.innerHTML = to > from ? `<b>${from}</b><b>${to}</b>` : `<b>${to}</b><b>${from}</b>`;
    if (to < from) col.style.transform = 'translateY(-50%)';
    void col.offsetWidth; col.style.transition = '';
    col.style.transform = to > from ? 'translateY(-50%)' : 'translateY(0)';
  }

  function updateHud() {
    const g = game;
    const prog = $('prog');
    if (g.mode === 'survie') prog.querySelector('.fill').style.width = Math.min(100, (g.done / Math.max(10, (store.bestSurvie || 0) + 1)) * 100) + '%';
    else if (g.mode === 'maquis') prog.querySelector('.fill').style.width = Math.min(100, (g.correct / Math.max(10, (store.bestMaquis || 0) + 1)) * 100) + '%';
    else if (g.mode !== 'chrono') prog.querySelector('.fill').style.width = (g.done / g.qs.length) * 100 + '%';
    prog.classList.toggle('hot', g.streak >= 3 && g.streak < 5);
    prog.classList.toggle('power', g.streak >= 5);
    const st = $('streak');
    const tier = Flame.tierFor(g.streak), before = +(st.dataset.tier ?? -1);
    st.classList.toggle('lit', tier >= 0);
    st.classList.toggle('warm', g.streak > 0 && tier < 0);
    st.dataset.tier = tier;
    st.style.setProperty('--flame-c', tier >= 0 ? Flame.TIERS[tier].ink : '');
    if (tier > before) { st.classList.remove('tierup'); void st.offsetWidth; st.classList.add('tierup'); }
    else if (tier < before) st.classList.remove('tierup');
    odo(st.querySelector('.odo'), g.streak);
    const cpt = $('gcount');
    if (cpt && +cpt.textContent !== g.correct) { cpt.textContent = g.correct; cpt.classList.remove('bump'); void cpt.offsetWidth; cpt.classList.add('bump'); }
    document.body.classList.toggle('power-mode', g.streak >= 5);
    setMult(multFor(g.streak));
    updateHearts();
  }
  function updateHearts() {
    const g = game;
    document.querySelectorAll('#hearts .heart').forEach((h, i) => {
      h.classList.toggle('lost', i >= g.lives);
      h.classList.toggle('last', g.lives === 1 && i === 0);
    });
  }

  function setMult(m) {
    const el = $('mult');
    if (!el) return;
    const prev = +el.dataset.m || 1;
    el.dataset.m = m;
    el.innerHTML = 'x' + m;
    el.style.setProperty('--mc', MULT_COLORS[m - 1]);
    if (m === prev) return;
    if (m > prev) {
      const k = m - 1;
      el.animate([
        { transform: `scale(${1.25 + k * 0.14}) rotate(${k % 2 ? 8 : -8}deg)` },
        { transform: `scale(1) translateX(${-(2 + k * 2)}px)`, offset: 0.45 },
        { transform: `translateX(${2 + k * 1.5}px)`, offset: 0.6 },
        { transform: `translateX(${-(1 + k)}px)`, offset: 0.75 },
        { transform: 'none' },
      ], { duration: 520, easing: 'cubic-bezier(.3,1.6,.5,1)' });
      if (m === 5) { const c = Fx.center(el); Fx.burst(c.x, c.y, { n: 22, colors: ['#FF4B4B', '#FF9600', '#FFC800'], speed: 320, spread: Math.PI * 2, kind: 'sq', size: 6, grav: 300 }); }
    } else {
      el.animate([{ transform: 'scale(1.2)' }, { transform: 'scale(.7)', offset: 0.4 }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
    }
  }

  // ---------- chrono : barre qui fond + dernières secondes ----------
  let timerRaf = 0;
  function stopTimer() {
    cancelAnimationFrame(timerRaf); timerRaf = 0;
    document.body.classList.remove('low-time');
  }
  function startTimer() {
    const g = game;
    stopTimer();
    const bar = $('tbar'), sec = $('tsec');
    if (!bar) return;
    const fill = bar.querySelector('i');
    if (!g.qtime) return;
    let left = g.qtime * 1000, last = performance.now(), shown = g.qtime;
    const frame = (now) => {
      const dt = now - last; last = now;
      if (!game || game !== g || g.locked) { stopTimer(); return; }
      if (!g.paused && !document.hidden) left -= dt;
      const k = Math.max(0, left / (g.qtime * 1000));
      fill.style.transform = `scaleX(${k})`;
      bar.dataset.lvl = k > 0.45 ? 'ok' : k > 0.22 ? 'mid' : 'low';
      const s = Math.ceil(left / 1000);
      if (s !== shown && s >= 0) {
        shown = s; sec.textContent = s;
        if (s <= 3 && s > 0) {
          document.body.classList.add('low-time');
          sec.classList.remove('beat'); void sec.offsetWidth; sec.classList.add('beat');
          const v = document.createElement('div'); v.className = 'vign'; document.body.appendChild(v); setTimeout(() => v.remove(), 750);
          Sfx.tock(); Fx.buzz(25);
        } else if (s <= 6 && s > 0) Sfx.tick();
      }
      if (left <= 0) { stopTimer(); timeUp(); return; }
      timerRaf = requestAnimationFrame(frame);
    };
    timerRaf = requestAnimationFrame(frame);
  }

  // les deux pictogrammes des tuiles Vrai/Faux et Plus/Moins, dessinés comme le reste du kit
  const DUO_ICON = [
    { truefalse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      plusmoins: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6m0 0-6 6m6-6 6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
    { truefalse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11m0-11-11 11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>',
      plusmoins: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13m0 0 6-6m-6 6-6-6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  ];

  // Le texte de la question, mot à mot (chaque mot monte à son tour). Pour un texte à
  // trous, le ___ de data.js devient la case vide qui se remplira à la révélation.
  function wordsHtml(text) {
    const BLANK = '\u0000';
    let w = 0;
    const html = esc(text).replace(/_{2,}/, BLANK).split(' ')
      .map((x) => `<span class="w" style="--w:${w++}">${x.split(BLANK).join('<i class="blank" id="blank">?</i>')}</span>`).join(' ');
    return { html, count: w };
  }

  const nombre = (n) => Number(n).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR');
  const valeurTxt = (q) => nombre(q.valeur) + (q.unite ? ' ' + q.unite : '');
  const LIBRE = new Set(['anagramme', 'estimation']);   // pas de tuiles : le joueur compose

  // Le corps de la carte, selon le type. Le reste de la carte (minuteur, étiquette,
  // texte de la question) est commun : un type n'a que son illustration à fournir.
  function corpsHtml(q, c) {
    if (q.mode === 'plusmoins') return `
      <div class="cmp">
        <div class="cmp-row"><span class="e">${Art.render(q.ref.art)}</span><span class="l">${esc(q.ref.label)}</span><span class="v">${esc(q.ref.value)}</span></div>
        <span class="cmp-vs">contre</span>
        <div class="cmp-row tgt"><span class="e">${Art.render(q.target.art)}</span><span class="l">${esc(q.target.label)}</span><span class="v" id="tgtVal">?</span></div>
      </div>`;
    // Devine le mot : une suite de dessins à lire comme une devinette. On passe par
    // Art.render, donc une suite peut mêler émojis animés, attiéké, cacao et drapeau.
    if (q.mode === 'emoji') return `
      <div class="suite">${q.suite.map((e, k) => `<span class="se" style="--k:${k}">${Art.render(e)}</span>`).join('<span class="sp">+</span>')}</div>`;
    return `<div class="art">${Art.render(q.art || c.art)}</div>`;
  }

  // Ce qui sert à répondre : des tuiles, des lettres à remettre dans l'ordre, un curseur.
  function reponsesHtml(q, d) {
    if (q.mode === 'anagramme') return `
      <div class="libre anag" id="libre">
        <div class="ana-slots" id="anaSlots">${[...q.mot].map((_, k) => `<i data-s="${k}"></i>`).join('')}</div>
        <div class="ana-pool" id="anaPool">${q.melange.map((l, k) =>
          `<button class="ana-l" data-act="anaLetter" data-k="${k}" style="--d:${d + k * 45}ms">${esc(l)}</button>`).join('')}</div>
        <div class="ana-act">
          <button class="btn ghost sm" data-act="anaUndo">Effacer</button>
          <button class="btn ok sm" data-act="anaOk" id="anaOk" disabled>Valider</button>
        </div>
      </div>`;
    if (q.mode === 'estimation') return `
      <div class="libre esti" id="libre">
        <div class="esti-val"><b id="estiN">${nombre(q.depart)}</b><span>${esc(q.unite || '')}</span></div>
        <input class="esti-range" id="estiRange" type="range" aria-label="Ton estimation"
          min="${q.min}" max="${q.max}" step="${q.pas}" value="${q.depart}">
        <div class="esti-ends"><span>${nombre(q.min)}</span><span>${nombre(q.max)}</span></div>
        <button class="btn ok" data-act="estiOk">${L('Je réponds', 'Lock it in')}</button>
      </div>`;
    return `
      <div class="answers${DUO_ICON[0][q.mode] ? ' duo' : ''}" id="answers">
        ${q.answers.map((a, i) => {
          const ic = DUO_ICON[i] && DUO_ICON[i][q.mode];
          return `<button class="ans${ic ? ' big' : ''}" data-act="answer" data-i="${i}" style="--d:${d + i * 70}ms">
            <span class="k">${ic || 'ABCD'[i]}</span><span>${esc(a)}</span></button>`;
        }).join('')}
      </div>`;
  }

  function renderQuestion() {
    const g = game, q = g.qs[g.i], c = catById(q.cat);
    g.locked = false;
    anaPris = [];
    const { html: words, count } = wordsHtml(q.q);
    const tag = MODE_TAG[q.mode];
    const ansDelay = Math.max(150, count * 55 - 120);
    const corps = corpsHtml(q, c);
    const avant = q.mode === 'plusmoins';          // l'illustration passe sous la question
    $('qwrap').innerHTML = `
      <div class="qflip" id="qflip"><div class="qturn">
        <div class="qcard card${avant ? ' no-art' : ''}">
          ${g.qtime ? `<span class="tsec" id="tsec">${g.qtime}</span>` : ''}
          ${tag ? `<span class="qtag" style="--qc:${tag.color}">${esc(tag.label)}</span>` : ''}
          ${avant ? '' : corps}
          <p class="q">${words}</p>
          ${q.indice ? `<p class="qind">${esc(q.indice)}</p>` : ''}
          ${avant ? corps : ''}
          ${g.qtime ? '<div class="tbar" id="tbar" data-lvl="ok"><i></i></div>' : ''}
        </div>
        <div class="qback" aria-live="polite"></div>
      </div></div>
      ${reponsesHtml(q, ansDelay)}`;
    scan($('qwrap'));
    if (q.mode === 'estimation') {
      const r = $('estiRange'), n = $('estiN');
      r.addEventListener('input', () => { n.textContent = nombre(+r.value); });
    }
    updateHud();
    later(startTimer, ansDelay + (LIBRE.has(q.mode) ? q.mot ? q.mot.length * 45 : 0 : q.answers.length * 70) + 250);
  }

  // ---------- anagramme : on compose le mot lettre par lettre ----------
  let anaPris = [];
  function anaMaj() {
    const q = game.qs[game.i];
    const slots = [...document.querySelectorAll('#anaSlots i')];
    slots.forEach((s, k) => { s.textContent = anaPris[k] != null ? q.melange[anaPris[k]] : ''; s.classList.toggle('on', anaPris[k] != null); });
    document.querySelectorAll('#anaPool .ana-l').forEach((b, k) => b.classList.toggle('used', anaPris.includes(k)));
    const plein = anaPris.length === q.mot.length;
    $('anaOk').disabled = !plein;
    $('anaOk').classList.toggle('ready', plein);
  }
  function anaLetter(t) {
    const g = game; if (!g || g.locked) return;
    const k = +t.dataset.k, q = g.qs[g.i];
    if (anaPris.includes(k) || anaPris.length >= q.mot.length) return;
    anaPris.push(k); Sfx.tap(); anaMaj();
    if (anaPris.length === q.mot.length) Sfx.pop();
  }
  function anaUndo() {
    const g = game; if (!g || g.locked || !anaPris.length) return;
    anaPris.pop(); Sfx.soft(); anaMaj();
  }
  function anaOk() {
    const g = game; if (!g || g.locked) return;
    const q = g.qs[g.i];
    if (anaPris.length !== q.mot.length) return;
    const saisie = anaPris.map((k) => q.melange[k]).join('');
    const ok = saisie === q.mot;
    const slots = $('anaSlots');
    slots.classList.add(ok ? 'ok' : 'ko');
    $('libre').classList.add('locked');
    if (!ok) later(() => { slots.classList.remove('ko'); slots.classList.add('ok'); [...slots.children].forEach((s, k) => { s.textContent = q.mot[k]; s.classList.add('on'); }); }, 450);
    answerLibre(ok, slots, saisie);
  }

  // ---------- estimation : un curseur, et une marge de tolérance ----------
  function estiOk() {
    const g = game; if (!g || g.locked) return;
    const q = g.qs[g.i], v = +$('estiRange').value;
    const ok = Math.abs(v - q.valeur) <= q.tol;
    const bloc = $('libre');
    bloc.classList.add('locked', ok ? 'ok' : 'ko');
    bloc.insertAdjacentHTML('beforeend',
      `<p class="esti-vrai">C’était <b>${esc(valeurTxt(q))}</b></p>`);
    answerLibre(ok, bloc, nombre(v) + (q.unite ? ' ' + q.unite : ''));
  }

  // Ce que la question gardait pour elle : le mot du texte à trous, la valeur cachée du
  // Plus ou moins. On le montre au moment de la révélation, pas avant.
  function revealExtras(q) {
    const b = document.getElementById('blank');
    if (b && q.mode === 'cloze') { b.textContent = q.answers[q.correct]; b.classList.add('filled'); }
    const v = document.getElementById('tgtVal');
    if (v && q.mode === 'plusmoins') { v.textContent = q.target.value; v.classList.add('filled'); }
  }

  // le temps est écoulé : compte comme une erreur
  function timeUp() {
    const g = game;
    if (!g || g.locked) return;
    g.locked = true;
    const q = g.qs[g.i];
    const wrap = $('answers');                     // absent en anagramme et en estimation
    if (wrap) wrap.classList.add('locked');
    const libre = $('libre');
    if (libre) libre.classList.add('locked');
    g.done++;
    g.log.push({ q, pick: -1, ok: false, late: true, libre: !wrap });
    const st = document.createElement('div'); st.className = 'stamp-up'; st.textContent = L('Temps écoulé', 'Time’s up');
    document.body.appendChild(st); setTimeout(() => st.remove(), 1300);
    Sfx.slam(); Fx.shake(app, 8);
    miss(null, q, wrap ? [...wrap.children] : null, libre);
  }

  const OK_TITLES = () => L(['Bravo !', 'Parfait !', 'Excellent !', 'Tu gères !', 'Bien vu !'],
    ['Nice!', 'Perfect!', 'Excellent!', 'You got it!', 'Well spotted!']);
  const OK_EMOJI = ['1f973', '1f60e', '1f389'];

  function answer(btn) {
    const g = game;
    if (!g || g.locked) return;
    g.locked = true;
    const i = +btn.dataset.i, q = g.qs[g.i], ok = i === q.correct;
    const wrap = $('answers'); wrap.classList.add('locked');
    const btns = [...wrap.children];
    g.done++;
    g.log.push({ q, pick: i, ok });
    stopTimer();
    if (ok) {
      btn.classList.add('right'); Fx.shine(btn); Fx.sparkles(btn, { n: 8, colors: ['#58CC02', '#FFFFFF', '#FFC800'] });
      btns.forEach((b) => b !== btn && b.classList.add('dim'));
      bonneReponse(btn, q);
    } else {
      miss(btn, q, btns);
    }
  }

  // Réponse sans tuile à cocher : anagramme composée, curseur d'estimation.
  // Le journal garde la saisie du joueur pour le récapitulatif de fin de partie.
  function answerLibre(ok, ancre, saisie) {
    const g = game;
    if (!g || g.locked) return;
    g.locked = true;
    const q = g.qs[g.i];
    g.done++;
    g.log.push({ q, pick: ok ? q.correct : -1, ok, libre: true, saisie });
    stopTimer();
    if (ok) bonneReponse(ancre, q);
    else miss(null, q, null, ancre);
  }

  // Tout ce qui récompense une bonne réponse : série, XP, flamme, combos, panneau.
  function bonneReponse(ancre, q) {
    const g = game;
    g.streak++; g.correct++; g.bestStreak = Math.max(g.bestStreak, g.streak);
    farotApres(true);
    const gain = gainFor(g.streak) * g.xpMul, before = g.xp; g.xp += gain;
    if (flame) flame.setStreak(g.streak);
    Sfx.correct(); Sfx.streak(g.streak); Fx.buzz(20);
    const r = ancre.getBoundingClientRect();
    const tap = lastTap && performance.now() - lastTap.t < 1500 && lastTap.x >= r.left && lastTap.x <= r.right && lastTap.y >= r.top && lastTap.y <= r.bottom ? lastTap : { x: r.left + r.width * 0.7, y: r.top + r.height / 2 };
    Fx.floatText(tap.x, tap.y - 10, '+' + gain, { color: MULT_COLORS[multFor(g.streak) - 1], size: 26 + multFor(g.streak) * 3 });
    Fx.flyTo('+' + gain + ' XP', ancre, $('xpChip'), () => {
      const chip = $('xpChip'); if (!chip) return;
      Fx.countUp($('xpN'), g.xp, { from: before, dur: 500, every: 4, onTick: () => Sfx.tick(),
        onDone: () => { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); } });
      Sfx.coin();
    });
    if (!g.streakRecord && store.bestStreak >= 2 && g.streak === store.bestStreak + 1) {
      g.streakRecord = true;
      later(() => Fx.achieve({ art: Emoji.html('1f525'), label: L('Nouveau record', 'New record'), title: L('Série de ', 'Streak of ') + g.streak + ' !', color: '#FF7A1A' }), 400);
    }
    updateHud();
    let wait = 500;
    if (g.streak === 5) { later(powerUp, 300); wait = 1700; }
    else if (g.streak === 10) { later(() => { Feedback.announce({ title: L('Sans-faute', 'Flawless'), sub: L('10 sur 10, légendaire !', '10 out of 10, legendary!'), color: '#A560F0', emoji: '1f451', rays: true }); Sfx.slam(); Fx.burst(innerWidth / 2, innerHeight * 0.35, { n: 70, speed: 700 }); }, 300); wait = 1700; }
    else if (g.streak >= 3) { later(() => Feedback.combo('COMBO x' + g.streak, ancre), 150); wait = 900; }
    showSheet(true, q, ancre, wait, g.streak < 3);
  }

  // erreur (ou temps écoulé) : la case fait « non », puis la bonne réponse clignote
  function miss(btn, q, btns, ancre) {
    const g = game;
    stopTimer();
    const lost = g.streak;
    g.streak = 0;
    if (g.mode === 'farot') farotApres(false); else g.lives--;
    if (flame) flame.setStreak(0);
    if (btn) btn.classList.add('wrong');
    if (btns) {
      const good = btns[q.correct];
      later(() => { good.classList.add('right', 'reveal'); }, btn ? 380 : 150);
      btns.forEach((b) => b !== btn && b !== good && b.classList.add('dim'));
    }
    if (btn) Sfx.wrong(); Fx.buzz([40, 40, 40]); if (lost >= 3) Sfx.brk();
    const h = document.querySelectorAll('#hearts .heart')[g.lives];
    if (h) {
      Art.breakHeart(h);
      const c = Fx.center(h);
      Fx.burst(c.x, c.y, { n: 14, colors: ['#FF4B4B', '#D93A3A', '#FFB3B3'], speed: 260, spread: Math.PI * 2, kind: 'sq', size: 6, grav: 600 });
    }
    updateHud();
    showSheet(false, q, btn || ancre || document.querySelector('.qcard'), btn ? 0 : 700, !!btn);
  }

  function powerUp() {
    const chip = $('streak');
    if (!chip) return;
    Fx.bolt(chip, {
      onHit: () => {
        Fx.flash(); Fx.shake(app, 11); Sfx.zap(); Fx.buzz([30, 20, 60]);
        const c = Fx.center(chip);
        Fx.burst(c.x, c.y, { n: 24, colors: ['#FFC800', '#FFF7B0', '#F77F00'], speed: 380, spread: Math.PI * 2, kind: 'sq', size: 7, grav: 500 });
        later(() => Feedback.announce({ title: 'Power mode', sub: L('Multiplicateur x5 !', 'x5 multiplier!'), color: '#F77F00', emoji: '26a1', rays: true }), 250);
      },
    });
  }

  const OK_WORDS = () => L(['PARFAIT !', 'EXCELLENT !', 'BIEN VU !', 'BRAVO !'], ['PERFECT!', 'EXCELLENT!', 'WELL SPOTTED!', 'NICE ONE!']);
  function showSheet(ok, q, btn, delay = 0, word = true) {
    const g = game;
    revealExtras(q);
    if (g.mode === 'chrono') {
      later(() => { if (game === g && !g.over) next(); }, Math.max(ok ? 450 : 1000, delay));
      return;
    }
    const last = g.lives <= 0 || g.i >= g.qs.length - 1;
    // La carte se retourne : le joueur ne verrait jamais le trou rempli ni la valeur
    // cachée du Plus ou moins. On les reporte donc sur la carte de réponse.
    const revele = q.mode === 'cloze'
      ? `«&nbsp;${esc(q.q).replace(/_{2,}/, `<b>${esc(q.answers[q.correct])}</b>`)}&nbsp;» `
      : q.mode === 'plusmoins'
        ? `${esc(q.ref.label)} : ${esc(q.ref.value)} · ${esc(q.target.label)} : <b>${esc(q.target.value)}</b>. `
      : q.mode === 'anagramme' ? `${L('Le mot', 'The word')} : <b>${esc(q.mot)}</b>. `
      : q.mode === 'estimation' ? `${L('La vraie valeur', 'The real figure')} : <b>${esc(valeurTxt(q))}</b>. ` : '';
    Feedback.show({
      ok,
      title: ok ? (($t) => $t[Math.floor(Math.random() * $t.length)])(OK_TITLES()) : g.lives <= 0 ? L('Plus de vies !', 'Out of lives!') : L('Pas tout à fait…', 'Not quite…'),
      emoji: ok ? OK_EMOJI[Math.floor(Math.random() * OK_EMOJI.length)] : '1f62c',
      factHtml: revele + (ok || revele ? '' : `${L('Bonne réponse', 'Right answer')} : <b>${esc(q.answers[q.correct])}</b>. `) + esc(q.fact),
      btnLabel: last ? L('Voir mon résultat', 'See my result') : L('Continuer', 'Continue'),
      word: !word ? '' : ok ? OK_WORDS()[Math.floor(Math.random() * OK_WORDS().length)] : L('RATÉ…', 'MISSED…'),
      delay,
      anchor: btn,
      card: $('qflip'),
    });
  }

  function next() {
    const g = game;
    Feedback.hide();
    if (g.over) return;
    if (g.lives <= 0 || g.i >= g.qs.length - 1) { g.over = true; go(results); return; }
    g.i++;
    if (g.mode === 'farot') renderMise(); else renderQuestion();
  }

  // ---------- résultats ----------
  function results() {
    const g = game;
    const d = def(g.mode), endless = !!d.sansFin, farot = g.mode === 'farot';
    const failed = farot ? g.pot <= 0 : !endless && g.lives <= 0;
    const perfect = !endless && !farot && g.correct === g.qs.length;
    // Au farotage, le score EST la cagnotte : c'est elle qu'on a fait grossir toute la partie.
    const score = farot ? g.pot : endless ? g.correct : g.xp + Math.max(0, g.lives) * 15;
    const recKey = d.rec;
    const record = score > (store[recKey] || 0) && score > 0;
    const xpBefore = store.totalXp;
    store.totalXp += g.xp; store.gamesPlayed++;
    if (record) store[recKey] = score;
    store.bestStreak = Math.max(store.bestStreak, g.bestStreak);
    if (!endless && !farot && g.cat !== 'all') store.catStars[g.cat] = Math.max(store.catStars[g.cat] || 0, starsFor(g.correct));
    if (g.mode === 'defi') store.daily = dayKey();
    markSeen(g.log.map((l) => l.q));
    touchDay();
    g.chest = rollRarity(endless || farot ? Math.min(1, g.correct / 15) : g.correct / g.qs.length, perfect);
    save();
    const lvlE = endless ? (g.correct >= 15 ? 3 : g.correct >= 10 ? 2 : g.correct >= 5 ? 1 : 0) : -1;
    // Chaque format a sa façon de dire bravo, dans sa propre langue.
    const TITRES = {
      chrono: L(['Le courant a sauté', 'Sauvé avant la coupure', 'Rapide comme l’éclair', 'Tu n’as pas vu le noir'],
        ['The power went out', 'Saved before the cut', 'Quick as lightning', 'You never saw the dark']),
      survie: L(['Tu descends !', 'Bon passager', 'Habitué de la ligne', 'Chauffeur du gbaka'],
        ['Off you get!', 'Decent passenger', 'Regular on this line', 'Gbaka driver']),
      maquis: L(['On ferme le maquis', 'Bonne soirée', 'Le maquis t’adore', 'Patron du maquis'],
        ['The maquis is closing', 'Good evening out', 'The maquis loves you', 'Owner of the maquis']),
    };
    const title = TITRES[g.mode] ? TITRES[g.mode][lvlE]
      : farot ? (failed ? L('Poches vides…', 'Empty pockets…') : g.pot > POT_DEPART * 4 ? L('Grand farotage !', 'Big flex!') : g.pot > POT_DEPART ? L('Tu es sorti gagnant', 'You came out ahead') : L('Soirée difficile', 'Rough night'))
      : failed ? L('Plus de vies…', 'Out of lives…') : perfect ? L('Sans-faute !', 'Flawless!') : g.correct >= 7 ? L('Bravo !', 'Nice work!') : g.correct >= 4 ? L('Pas mal !', 'Not bad!') : L('Courage !', 'Keep going!');
    const pl = g.correct > 1 ? 's' : '';
    const sub = g.mode === 'chrono' ? L(`${g.correct} bonne${pl} réponse${pl} avant la coupure`, `${g.correct} right answer${pl} before the cut`)
      : g.mode === 'survie' ? L(`Tu as tenu ${g.correct} arrêt${pl}`, `You lasted ${g.correct} stop${pl}`)
      : g.mode === 'maquis' ? L(`${g.correct} bonne${pl} réponse${pl} avant de rentrer`, `${g.correct} right answer${pl} before heading home`)
      : farot ? (failed ? L('Tu as tout faroté, et tout perdu.', 'You flexed it all, and lost it all.')
        : L(`Tu repars avec ${nombre(g.pot)} points, partis de ${nombre(POT_DEPART)}.`, `You leave with ${nombre(g.pot)} points, from ${nombre(POT_DEPART)}.`))
      : failed ? L('Tu feras mieux la prochaine fois.', 'You will do better next time.')
      : perfect ? L('Tu connais la Côte d’Ivoire par cœur.', 'You know Côte d’Ivoire by heart.')
      : g.correct >= 7 ? L('Belle partie, champion !', 'Great game, champion!') : L('Chaque partie t’apprend quelque chose.', 'Every game teaches you something.');
    const em = endless ? ['1f62c', '1f60e', '1f973', '1f3c6'][lvlE] : farot ? (failed ? '1f62c' : '1f48e') : failed ? '1f62c' : perfect ? '1f3c6' : g.correct >= 7 ? '1f973' : g.correct >= 4 ? '1f60e' : '1f4a1';
    const tone = endless ? ['#F77F00', '#1CB0F6', '#58CC02', '#A560F0'][lvlE] : failed ? '#FF4B4B' : perfect ? '#A560F0' : g.correct >= 7 ? '#58CC02' : g.correct >= 4 ? '#1CB0F6' : '#F77F00';
    const pct = Math.round((g.correct / Math.max(1, g.done)) * 100);
    const nStars = endless ? lvlE : farot ? (g.pot >= POT_DEPART * 4 ? 3 : g.pot >= POT_DEPART * 2 ? 2 : g.pot > POT_DEPART ? 1 : 0) : starsFor(g.correct);
    const starSvg = (on, k) => `<i class="${on ? 'on' : ''}" style="--k:${k}">${Art.icons.star}</i>`;
    const dots = (endless ? g.log.map((l) => l.q) : g.qs).map((q, k) => {
      const l = g.log[k];
      return l ? `<button class="rz-dot ${l.ok ? 'ok' : 'ko'}" data-act="recap" data-k="${k}" style="--k:${k}">${k + 1}</button>`
        : `<span class="rz-dot skip" style="--k:${k}">${k + 1}</span>`;
    }).join('');
    const rr = RARITY[g.chest];
    mount(`
      <section class="screen screen-results" style="--tone:${tone}">
        <div class="rz-hero" style="--i:0"><span class="rz-rays"></span>
          <div class="em">${Emoji.html(em)}</div><h2>${title}</h2><p>${sub}</p></div>
        <div class="rz-score card" style="--i:1">
          ${record ? `<span class="record">${L('Nouveau record !', 'New record!')}</span>` : ''}
          <div class="rz-stars">${[0, 1, 2].map((k) => starSvg(k < nStars, k)).join('')}</div>
          <div class="rz-val"><span id="scoreN">0</span><small>${endless ? plur(score, 'bonne réponse', 'bonnes réponses', 'right answer', 'right answers') : 'points'}</small></div>
          <div class="rz-chips">
            <span style="--c:#FFB800"><b data-v="${g.xp}" data-f="+">+0</b> XP</span>
            <span style="--c:#1CB0F6"><b data-v="${pct}" data-f="%">0%</b> ${L('justes', 'right')}</span>
            <span style="--c:#FF7A1A"><b data-v="${g.bestStreak}" data-f="x">x0</b> ${L('série', 'streak')}</span>
          </div>
        </div>
        <div class="rz-recap card" style="--i:2">
          <div class="rz-h"><b>${L('Tes réponses', 'Your answers')}</b><span>${g.correct} ${L('bonne' + (g.correct > 1 ? 's' : '') + ' · touche pour revoir', 'right · tap to review')}</span></div>
          <div class="rz-dots">${dots}</div>
        </div>
        ${levelBar(xpBefore, 'resLvl')}
        <div class="res-cta" style="--i:4">
          <button class="rz-chest" data-act="chest" style="--rc:${RAR[g.chest]}">
            <span class="rc-art">${Art.chest}</span>
            <span class="rc-txt"><small>${L('Récompense', 'Reward')}</small><b>${L('Coffre ', '')}${tr(rr, 'label').toLowerCase()}${L('', ' chest')}</b><span>${L('Touche pour l’ouvrir', 'Tap to open it')}</span></span>
            <span class="rc-go">${Art.icons.next}</span>
          </button>
          <div class="row"><button class="btn ghost" data-act="replay">${L('Rejouer', 'Play again')}</button><button class="btn ghost" data-act="home">${L('Accueil', 'Home')}</button></div>
        </div>
      </section>`, 'results');
    if (perfect) { Fx.flash('cyan-flash', 950); Fx.comet(); }
    const sc = $('scoreN');
    Fx.countUp(sc, score, { dur: 1600, every: Math.max(1, Math.round(score / 14)), onTick: () => Sfx.tick(),
      onDone: () => { if (!sc.isConnected) return; sc.classList.remove('land'); void sc.offsetWidth; sc.classList.add('land'); Sfx.coin(); } });
    document.querySelectorAll('.rz-stars i.on').forEach((st, k) => later(() => {
      st.classList.add('pop'); Sfx.note(k * 2); Fx.buzz(15);
      const r = Fx.center(st); Fx.burst(r.x, r.y, { n: 14, speed: 300, size: 9, spread: Math.PI * 2, grav: 250, kind: 'star', colors: ['#FFC800', '#FFFFFF'] });
    }, 900 + k * 350));
    if (record) later(() => Fx.achieve({ art: Emoji.html('1f3c6'), label: L('Nouveau record', 'New record'),
      title: nombre(score) + (endless ? (g.mode === 'chrono' ? L(' avant la coupure', ' before the cut') : L(' bonnes réponses', ' right answers')) : ' points'), color: '#FFC800' }), 1900);
    document.querySelectorAll('.rz-chips b').forEach((b, k) => later(() => {
      const f = b.dataset.f;
      Fx.countUp(b, +b.dataset.v, { dur: 700, fmt: (n) => (f === '%' ? n + '%' : f + n) });
    }, 500 + k * 150));
    later(() => animateLevel($('resLvl'), xpBefore, store.totalXp), 1500);
    if (failed) Sfx.lose(); else { Sfx.fanfare(); if (g.correct >= 5) later(() => Fx.rain(perfect ? 200 : 100), 250); }
    if (record) later(() => Sfx.stamp(), 1000);
  }

  // ---------- coffre ----------
  function chest(rarity, fromLab) {
    const badge = pickBadge(rarity);
    chestState = { rarity, badge, taps: 0, opened: false };
    if (game && !fromLab) game.chest = null;
    mount(`
      <section class="screen screen-chest">
        <div class="head"><button class="icon-btn" data-act="home" aria-label="${L('Fermer', 'Close')}">${Art.icons.close}</button><h2 class="h2">${L('Ton coffre', 'Your chest')}</h2></div>
        <div class="chest-stage">
          <div id="revealSlot"></div>
          <div class="chest-box" id="chestBox" style="--rc:${RAR[rarity]}">
            <div class="rays" id="rays"></div>
            <button class="chest idle" id="chest" data-act="chestTap" aria-label="Ouvrir le coffre">${Art.chest}</button>
          </div>
          <div class="pips" id="pips"><i></i><i></i><i></i></div>
          <p class="tap-hint" id="hint">${L('Tape 3 fois pour l’ouvrir !', 'Tap 3 times to open it!')}</p>
        </div>
        <div class="res-cta" id="chestActions" style="visibility:hidden">
          <div class="row"><button class="btn ghost" data-act="collection">Collection</button>
            <button class="btn" data-act="${fromLab ? 'lab' : 'replay'}">${fromLab ? 'Labo' : 'Rejouer'}</button></div>
        </div>
      </section>`, 'chest');
  }

  function chestTap() {
    const s = chestState;
    if (!s || s.opened) return;
    const el = $('chest');
    s.taps++;
    el.classList.remove('idle', 'tap'); void el.offsetWidth; el.classList.add('tap');
    document.querySelectorAll('#pips i').forEach((p, i) => p.classList.toggle('on', i < s.taps));
    Sfx.chestTap(s.taps); Fx.buzz(15 + s.taps * 10);
    Fx.sparkles(el, { n: 3 + s.taps * 2 });
    if (s.taps < 3) return;
    s.opened = true;
    later(() => {
      el.classList.add('open'); $('rays').classList.add('on');
      Sfx.card(); Sfx.shimmer(); Fx.buzz([30, 30, 60]);
      if (s.rarity === 'epic' || s.rarity === 'legendary') Sfx.fanfare();
      const c = Fx.center(el), col = RAR[s.rarity];
      Fx.burst(c.x, c.y - 20, { n: 26, colors: [col, '#FFFFFF', col], speed: 640, kind: 'gem', size: 10 });
      Fx.burst(c.x, c.y - 20, { n: s.rarity === 'legendary' ? 90 : 50, speed: 560 });
      $('hint').remove(); $('pips').remove();
      later(reveal, 650);
    }, 220);
  }

  function badgeCard(b, { isNew, count } = {}) {
    const r = RARITY[b.rarity];
    return `<div class="reveal card" style="--rc:${RAR[b.rarity]}">
      ${isNew ? `<span class="newtag">${L('Nouveau !', 'New!')}</span>` : ''}
      <div class="medal">${Art.render(b.art)}</div>
      <div><span class="rtag ${b.rarity === 'legendary' ? 'dark' : ''}">${tr(r, 'label')}</span><h3>${esc(tr(b, 'name'))}</h3><p>${esc(tr(b, 'desc'))}</p>
      ${count > 1 ? `<p style="margin-top:4px">Tu l’as ${count} fois</p>` : ''}</div>
    </div>`;
  }

  function badgeDetail(b) {
    const n = store.badges[b.id] || 0, r = RARITY[b.rarity];
    const rank = ['common', 'rare', 'epic', 'legendary'].indexOf(b.rarity) + 1;
    const stars = [1, 2, 3, 4].map((i) => `<i class="${i <= rank ? 'on' : ''}">${Art.icons.star || '★'}</i>`).join('');
    return `<div class="bdetail r-${b.rarity}">
      <div class="bd-hero">
        <span class="bd-rays"></span>
        ${n > 1 ? `<span class="bd-cnt">x${n}</span>` : ''}
        <div class="bd-medal">${Art.render(b.art)}</div>
      </div>
      <span class="rtag ${b.rarity === 'legendary' || b.rarity === 'common' ? 'dark' : ''}">${r.label}</span>
      <h3 class="bd-name">${esc(tr(b, 'name'))}</h3>
      <p class="bd-desc">${esc(tr(b, 'desc'))}</p>
      <div class="bd-stats">
        <div><b>${n}</b><span>${n > 1 ? 'exemplaires' : 'exemplaire'}</span></div>
        <div><span class="bd-stars">${stars}</span><span>coffre ${r.label.toLowerCase()}</span></div>
      </div>
    </div>`;
  }

  function reveal() {
    const s = chestState;
    const isNew = !store.badges[s.badge.id];
    store.badges[s.badge.id] = (store.badges[s.badge.id] || 0) + 1;
    save();
    const slot = $('revealSlot');
    slot.innerHTML = badgeCard(s.badge, { isNew, count: store.badges[s.badge.id] });
    scan(slot);
    $('chestBox').classList.add('small');
    later(() => { Fx.sparkles(slot.firstElementChild, { n: 14, colors: [RAR[s.rarity], '#FFFFFF', '#FFC800'] }); Sfx.pop(); if (isNew) Sfx.stamp(); }, 450);
    if (isNew) later(() => Fx.achieve({ art: Art.render(s.badge.art), label: L('Succès débloqué', 'Achievement unlocked'), title: tr(s.badge, 'name'), color: RAR[s.rarity] }), 900);
    $('chestActions').style.visibility = 'visible';
  }

  // ---------- collection ----------
  function collection() {
    const owned = BADGES.filter((b) => store.badges[b.id]).length, total = BADGES.length;
    const order = ['mythic', 'legendary', 'epic', 'rare', 'common', 'base'];
    const C = 2 * Math.PI * 34;
    const dots = (r) => BADGES.filter((b) => b.rarity === r).map((b) => `<i class="${store.badges[b.id] ? 'on' : ''}"></i>`).join('');
    const sections = order.map((r, si) => {
      const list = BADGES.filter((b) => b.rarity === r);
      const cells = list.map((b, i) => {
        const n = store.badges[b.id] || 0, k = si * 6 + i;
        if (!n) return `<button class="badge locked" data-act="mystery" data-id="${b.id}" style="--rc:${RAR[r]};--i:${k}">
          <div class="art myst">${Art.mystery}</div><div class="nm">???</div></button>`;
        return `<button class="badge got ${r}" data-act="badge" data-id="${b.id}" style="--rc:${RAR[r]};--i:${k}">
          ${n > 1 ? `<span class="cnt">x${n}</span>` : ''}<div class="art">${Art.render(b.art)}</div><div class="nm">${esc(tr(b, 'name'))}</div></button>`;
      }).join('');
      return `<div class="coll-sec" style="--rc:${RAR[r]};--i:${si + 2}">
        <div class="sec-head"><span class="rpill">${tr(RARITY[r], 'label')}</span><span class="rdots">${dots(r)}</span></div>
        <div class="coll-grid">${cells}</div></div>`;
    }).join('');
    mount(`
      <section class="screen screen-coll has-nav">
        <div class="head"><h2 class="h2">${L('Ma collection', 'My collection')}</h2></div>
        <div class="coll-head card" style="--i:1">
          <div class="cring"><svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="34"/><circle class="fg" cx="40" cy="40" r="34" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="--off:${C * (1 - owned / total)}"/></svg>
            <div class="cnum"><b>${owned}</b><span>${plur(owned, 'badge', 'badges', 'badge', 'badges')}</span></div></div>
          <div class="grow">
            <strong>${owned === total ? L('Collection complète !', 'Collection complete!') : owned ? L('Ta vitrine prend forme', 'Your shelf is filling up') : L('Ta vitrine est vide', 'Your shelf is empty')}</strong>
            <span class="mut">${owned === total ? L('Tu es une légende.', 'You are a legend.') : L('Encore ' + (total - owned) + ' à découvrir dans les coffres', (total - owned) + ' more to find in the chests')}</span>
            <div class="rsum">${order.map((r) => {
              const l = BADGES.filter((b) => b.rarity === r);
              return `<span style="--rc:${RAR[r]}"><em></em><b>${tr(RARITY[r], 'label').toLowerCase()}</b><i>${l.filter((b) => store.badges[b.id]).length}/${l.length}</i></span>`;
            }).join('')}</div>
          </div>
        </div>
        ${sections}
        <button class="btn big" data-act="play" style="margin-top:6px">${L('Gagner des badges', 'Win badges')}</button>
      </section>`, 'collection');
  }


  // ---------- labo secret ----------
  let labLives = 3;
  function lab() {
    labLives = 3;
    const lv = levelInfo(store.totalXp);
    mount(`
      <section class="screen screen-lab">
        <div class="head"><button class="icon-btn" data-act="home" aria-label="${L('Retour', 'Back')}">${Art.icons.back}</button><h2 class="h2">${L('Labo secret', 'Secret lab')}</h2></div>
        <div class="lab">
          <div class="lab-card card"><h3>${L('Apparence', 'Appearance')}</h3>
            <div class="lab-row"><button class="btn small ghost" data-act="setTheme" data-v="light">${L('Clair', 'Light')}</button>
              <button class="btn small ghost" data-act="setTheme" data-v="dark">${L('Sombre', 'Dark')}</button><button class="btn small ghost" data-act="setTheme" data-v="">${L('Système', 'System')}</button></div></div>
          <div class="lab-card card"><h3>${L('XP et niveau', 'XP and level')}</h3><p class="mut" id="labXp">${store.totalXp} XP · ${L('niveau', 'level')} ${lv.level}</p>
            <div class="lab-row"><button class="btn small ghost" data-act="labXp" data-v="50">+50</button><button class="btn small ghost" data-act="labXp" data-v="500">+500</button>
              <button class="btn small ghost" data-act="labXp" data-v="0">${L('Remettre à 0', 'Reset to 0')}</button></div></div>
          <div class="lab-card card"><h3>${L('Vies au départ', 'Starting lives')}</h3>
            <div class="lab-row"><input type="range" min="1" max="5" value="${store.startLives}" id="labLives"><output id="labLivesOut">${store.startLives}</output></div></div>
          <div class="lab-card card"><h3>${L('Cœurs', 'Hearts')}</h3><div class="hearts" id="labHearts">${Art.heart(0)}${Art.heart(1)}${Art.heart(2)}</div>
            <div class="lab-row"><button class="btn small red" data-act="labHurt">${L('Perdre', 'Lose one')}</button><button class="btn small ok" data-act="labHeal">${L('Regagner', 'Get one back')}</button></div></div>
          <div class="lab-card card"><h3>Combos</h3>
            <div class="lab-row"><button class="btn small y" data-act="labCombo" data-v="3">x3</button><button class="btn small" data-act="labCombo" data-v="5">${L('x5 éclair', 'x5 bolt')}</button>
              <button class="btn small violet" data-act="labCombo" data-v="10">x10</button></div></div>
          <div class="lab-card card"><h3>${L('Coffre', 'Chest')}</h3>
            <div class="lab-row">${Object.keys(RARITY).map((r) => `<button class="btn small" style="--c:${RAR[r]};--cd:color-mix(in srgb,${RAR[r]} 70%,#000)" data-act="labChest" data-v="${r}">${tr(RARITY[r], 'label')}</button>`).join('')}</div></div>
          <div class="lab-card card"><h3>${L('Effets', 'Effects')}</h3>
            <div class="lab-row"><button class="btn small ghost" data-act="labCurtain">${L('Rideau', 'Curtain')}</button><button class="btn small ghost" data-act="labConfetti">${L('Confettis', 'Confetti')}</button>
              <button class="btn small ghost" data-act="labPerfect">${L('Flash sans-faute', 'Flawless flash')}</button></div></div>
          <div class="lab-card card"><h3>${L('Tout effacer', 'Erase everything')}</h3><p class="mut">${L('Supprime le score, l’XP, les étoiles et les badges de cet appareil.', 'Removes the score, XP, stars and badges from this device.')}</p>
            <button class="btn small red" data-act="labReset">${L('Réinitialiser', 'Reset')}</button></div>
        </div>
      </section>`, 'lab');
    const lives = $('labLives');
    lives.oninput = () => { store.startLives = +lives.value; $('labLivesOut').textContent = lives.value; save(); };
  }
  function labHeartsState() {
    document.querySelectorAll('#labHearts .heart').forEach((x, i) => { x.classList.toggle('lost', i >= labLives); x.classList.toggle('last', labLives === 1 && i === 0); });
  }

  // ---------- actions ----------
  // Quelle version tourne réellement sur cet appareil ? Le nom du cache du service
  // worker est la seule réponse sûre : il change à chaque déploiement. Sans ça,
  // impossible de distinguer « le correctif manque » de « l'app sert encore l'ancien ».
  function montrerBuild() {
    const el = document.getElementById('build');
    if (!el) return;
    if (!('caches' in window)) { el.textContent = L('version : hors ligne indisponible', 'build: offline cache unavailable'); return; }
    caches.keys().then((noms) => {
      const n = noms.find((x) => x.startsWith('akwaba-'));
      el.textContent = (L('version ', 'build ')) + (n ? n.replace('akwaba-', '') : L('non installée', 'not installed'));
    }).catch(() => { el.textContent = L('version inconnue', 'build unknown'); });
  }

  function changeLang(v) {
    if (v === lang) return;
    const y = app.scrollTop;
    lang = v; store.lang = v; save(); applyLang();
    navEl.innerHTML = navHtml(); pillAt = null; scan(navEl);
    const ecran = screen;
    const refaire = { home, cats: categories, collection, profile, lab }[ecran];
    calme = true;
    try { if (refaire) refaire(); else home(); } finally { calme = false; }
    app.scrollTop = y; syncStuck();
    Sfx.pop();
  }

  let logoTaps = 0, logoTimer = 0;
  const actions = {
    play: () => tab(categories, 'cats'),
    stat: (t) => {
      const k = t.dataset.k;
      if (k === 'stars') {
        const rows = CATEGORIES.map((c) => `<button class="srow2" data-r="ok" data-cat="${c.id}" style="--cc:${c.color}"><span class="sa">${Art.render(c.art)}</span><span class="grow">${esc(tr(c, 'name'))}</span>${Art.stars(store.catStars[c.id] || 0)}</button>`).join('');
        const m = dialog({ body: `<div class="sl-head">${Emoji.html('2b50')}<div><h3>${totalStars()} ${plur(totalStars(), 'étoile', 'étoiles', 'star', 'stars')}</h3><p>${L('Jusqu’à 3 par thème. Touche un thème pour jouer.', 'Up to 3 per topic. Tap a topic to play.')}</p></div></div><div class="starlist">${rows}</div>`, cancel: { label: L('Fermer', 'Close'), cls: 'mut' } });
        document.querySelectorAll('.starlist [data-cat]').forEach((b) => b.addEventListener('click', () => setTimeout(() => go(quiz, b.dataset.cat), 220)));
        return m;
      }
      const streak = k === 'streak';
      dialog({
        center: true,
        emoji: streak ? '1f525' : '1f3c6',
        title: streak ? L(`${store.bestStreak} d’affilée`, `${store.bestStreak} in a row`) : `${nombre(store.bestScore)} points`,
        text: streak ? L('Ta meilleure série de bonnes réponses sans te tromper.', 'Your longest run of right answers without a slip.') : L('Ton meilleur score sur une partie.', 'Your best score in a single game.'),
        ok: { label: streak ? L('Battre ma série', 'Beat my streak') : L('Battre mon record', 'Beat my record') }, cancel: { label: L('Plus tard', 'Later'), cls: 'mut' },
      }).then((go2) => { if (go2) go(categories); });
    },
    home: () => tab(home, 'home'),
    collection: () => tab(collection, 'collection'),
    profile: () => tab(profile, 'profile'),
    lab: () => go(lab),
    start: (t) => go(quiz, t.dataset.cat),
    replay: () => go(quiz, game ? game.cat : 'all', game ? game.mode : 'classic'),
    mode: (t) => {
      const m = t.dataset.mode;
      if (m === 'defi') go(quiz, dailyCat().id, 'defi');
      else if (m === 'mix') go(quiz, 'all', 'classic');
      else go(quiz, 'all', m);
    },
    recap: (t) => {
      const l = game && game.log[+t.dataset.k];
      if (!l) return;
      const q = l.q;
      // Pour une réponse composée ou estimée, il n'y a pas de tuiles à relire :
      // on montre ce que le joueur a donné, puis ce qu'il fallait.
      const rows = l.libre
        ? `${l.saisie ? `<div class="rc-ans ${l.ok ? 'ok' : 'ko'}"><span class="lt">${L('Toi', 'You')}</span>${esc(l.saisie)}</div>` : ''}
           <div class="rc-ans ok"><span class="lt">Vrai</span>${esc(q.mode === 'estimation' ? valeurTxt(q) : q.answers[q.correct])}</div>`
        : q.answers.map((a, k) => `<div class="rc-ans ${k === q.correct ? 'ok' : k === l.pick ? 'ko' : ''}"><span class="lt">${'ABCD'[k]}</span>${esc(a)}</div>`).join('');
      const tag = MODE_TAG[q.mode];
      dialog({ center: true, body: `<div class="recap"><span class="rtag" style="--rc:${l.ok ? 'var(--ok)' : 'var(--red)'}">Question ${+t.dataset.k + 1} · ${l.ok ? L('Bien joué', 'Well played') : l.late ? L('Temps écoulé', 'Time’s up') : L('Raté', 'Missed')}</span>
        <h3>${esc(q.q.replace(/_{2,}/, '…'))}</h3>${tag ? `<span class="rc-mode" style="--qc:${tag.color}">${esc(tag.label)}</span>` : ''}
        <div class="rc-list">${rows}</div><p>${esc(q.fact)}</p></div>`, ok: { label: 'Compris' } });
    },
    quit: async () => {
      if (game) game.paused = true;
      // Au maquis, personne ne t'oblige à rester : on sort, et la soirée est comptée.
      const maquis = game && game.mode === 'maquis' && game.done > 0;
      const stay = await dialog({ emoji: maquis ? '1f357' : '1f97a',
        title: maquis ? L('Tu rentres ?', 'Heading home?') : L('Tu pars déjà ?', 'Leaving already?'),
        text: maquis ? L('Ta soirée est comptée : tu gardes tes points.', 'Your night counts: you keep your points.') : L('Ta progression sera perdue.', 'Your progress will be lost.'), row: true,
        ok: { label: maquis ? L('Rester encore', 'Stay a bit') : L('Continuer', 'Continue'), cls: 'ok' },
        cancel: { label: maquis ? L('Rentrer', 'Head home') : L('Quitter', 'Quit'), cls: 'red', btn: true } });
      if (stay === false) {
        if (maquis) { game.over = true; stopTimer(); go(results); }
        else go(home);
      } else if (game) game.paused = false;
    },
    answer,
    mise,
    anaLetter,
    anaUndo,
    anaOk,
    estiOk,
    next,
    dayflame: () => {
      const { n, state } = dayState();
      const paliers = Flame.TIERS.map((t) => `<div class="df-tier ${n >= t.at ? 'got' : ''}" style="--tc:${t.ink}"><b>${t.at} ${L('jours', 'days')}</b><span>${L(t.name, t.en)}</span></div>`).join('');
      const best = store.bestDayStreak || 0;
      dialog({ center: true, emoji: '1f525',
        title: state === 'on' ? (n > 1 ? n + L(' jours d’affilée', ' days in a row') : L('Série lancée', 'Streak started')) : state === 'risk' ? L('Série en danger', 'Streak at risk') : L('Pas encore de série', 'No streak yet'),
        text: (state === 'risk' ? L('Tu as joué hier. Une partie aujourd’hui et elle repart.', 'You played yesterday. One game today and it carries on.')
          : L('Une partie par jour, et la flamme change de couleur à chaque palier.', 'One game a day, and the flame changes colour at every tier.'))
          + L(' Ton record : ' + best + ' jour' + (best > 1 ? 's' : '') + '.', ' Your best: ' + best + ' day' + (best > 1 ? 's' : '') + '.'),
        body: `<div class="df-tiers">${paliers}</div>`,
        ok: { label: state === 'on' ? L('Rejouer', 'Play again') : L('Jouer maintenant', 'Play now') }, cancel: { label: L('Plus tard', 'Later'), cls: 'mut' } }).then((yes) => { if (yes) go(categories); });
    },
    chest: () => { if (game && game.chest) go(chest, game.chest); else go(categories); },
    chestTap,
    mystery: (t) => {
      const b = BADGES.find((x) => x.id === t.dataset.id), r = RARITY[b.rarity];
      Sfx.soft();
      dialog({ center: true, body: `<div class="mystery" style="--rc:${RAR[b.rarity]}"><div class="art myst">${Art.mystery}</div><span class="rtag" style="--rc:${RAR[b.rarity]}">${r.label}</span></div>`,
        title: L('Badge mystère', 'Mystery badge'),
        text: b.rarity === 'base' || b.rarity === 'common' ? L('Il se cache dans n’importe quel coffre.', 'It hides in any chest at all.')
          : L('Il se cache dans un coffre ' + tr(r, 'label').toLowerCase() + '. Vise un sans-faute !', 'It hides in a ' + tr(r, 'label').toLowerCase() + ' chest. Go for a flawless run!'),
        ok: { label: L('Jouer pour le gagner', 'Play to win it'), cls: '' }, cancel: { label: L('Plus tard', 'Later'), cls: 'mut' } }).then((go2) => { if (go2) go(categories); });
    },
    badge: (t) => {
      const b = BADGES.find((x) => x.id === t.dataset.id);
      dialog({ center: true, body: badgeDetail(b), ok: { label: 'Fermer', cls: 'rcbtn r-' + b.rarity } });
    },
    sound: (t) => { store.sound = !store.sound; Sfx.enabled = store.sound; save(); const g = t.querySelector('.tog'); if (g) g.classList.toggle('on', store.sound); else t.innerHTML = store.sound ? Art.icons.soundOn : Art.icons.soundOff; },
    theme: (t) => { store.theme = currentTheme() === 'dark' ? 'light' : 'dark'; save(); applyTheme(); const g = t.querySelector('.tog'); if (g) g.classList.toggle('on', currentTheme() === 'dark'); else t.innerHTML = currentTheme() === 'dark' ? Art.icons.sun : Art.icons.moon; },
    setTheme: (t) => { store.theme = t.dataset.v || null; save(); applyTheme(); },
    // Changer de langue retrace l'écran courant et la barre du bas : tout est en mémoire,
    // rien à recharger. La langue choisie est gardée, elle ne suit plus le téléphone.
    notifs: () => { panneauNotifs(); },
    installer: async () => {
      if (!invite) { fermerInstall(); return; }
      fermerInstall();
      try { invite.prompt(); const { outcome } = await invite.userChoice;
        if (outcome !== 'accepted') { store.installNon = Date.now(); save(); } } catch (e) { /* invite expirée */ }
      invite = null;
    },
    installNon: () => { store.installNon = Date.now(); save(); fermerInstall(); Sfx.soft(); },
    recharger: () => { location.reload(); },
    sysNotif: async (t) => {
      if (store.sysNotif) { store.sysNotif = false; save(); t.querySelector('.tog').classList.remove('on'); Sfx.soft(); return; }
      const ok = await demanderSys();
      store.sysNotif = ok; save();
      t.querySelector('.tog').classList.toggle('on', ok);
      if (ok) { Sfx.pop(); pousserSys(L('Notifications activées', 'Notifications on'), L('Akwaba Quiz te préviendra.', 'Akwaba Quiz will keep you posted.')); }
      else {
        Sfx.soft();
        dialog({ center: true, emoji: '1f514', title: L('Notifications refusées', 'Notifications blocked'),
          text: L('Ton navigateur les bloque pour ce site. Autorise-les dans ses réglages, puis réessaie.',
                  'Your browser blocks them for this site. Allow them in its settings, then try again.'),
          ok: { label: L('Compris', 'Got it'), cls: 'ok' } });
      }
    },
    setLang: (t) => { changeLang(t.dataset.v); },
    langToggle: () => { changeLang(lang === 'fr' ? 'en' : 'fr'); },
    logo: () => {
      logoTaps++; clearTimeout(logoTimer);
      logoTimer = setTimeout(() => { logoTaps = 0; }, 1500);
      Sfx.soft();
      if (logoTaps >= 5) { logoTaps = 0; Sfx.levelUp(); go(lab); }
    },
    labXp: (t) => {
      const v = +t.dataset.v; store.totalXp = v ? store.totalXp + v : 0; save();
      $('labXp').textContent = `${store.totalXp} XP · niveau ${levelInfo(store.totalXp).level}`; Sfx.coin();
    },
    labHurt: () => {
      if (labLives <= 0) return;
      labLives--;
      const h = document.querySelectorAll('#labHearts .heart')[labLives];
      Art.breakHeart(h); const c = Fx.center(h);
      Fx.burst(c.x, c.y, { n: 14, colors: ['#FF4B4B', '#D93A3A', '#FFB3B3'], speed: 260, spread: Math.PI * 2, kind: 'sq', size: 6, grav: 600 });
      Sfx.wrong(); Fx.buzz([40, 40, 40]); labHeartsState();
    },
    labHeal: () => {
      if (labLives >= 3) return;
      const h = document.querySelectorAll('#labHearts .heart')[labLives];
      labLives++;
      h.classList.remove('gain'); void h.offsetWidth; h.classList.add('gain'); Sfx.pop(); Fx.sparkles(h, { n: 6, colors: ['#FF4B4B', '#FFFFFF'] });
      labHeartsState();
    },
    labCombo: (t) => {
      const n = +t.dataset.v;
      Sfx.streak(n);
      if (n === 3) Feedback.combo('COMBO x3', t);
      else if (n === 5) Fx.bolt(t, { onHit: () => { Fx.flash(); Fx.shake(app, 11); Sfx.zap(); Fx.buzz([30, 20, 60]); Feedback.announce({ title: 'Power mode', sub: L('Multiplicateur x5 !', 'x5 multiplier!'), color: '#F77F00', emoji: '26a1', rays: true }); } });
      else { Feedback.announce({ title: 'Perfect run', sub: L('10 sur 10, légendaire !', '10 out of 10, legendary!'), color: '#A560F0', emoji: '1f451' }); Sfx.slam(); Fx.burst(innerWidth / 2, innerHeight * 0.35, { n: 70, speed: 700 }); }
    },
    labChest: (t) => go(chest, t.dataset.v, true),
    labCurtain: () => go(lab),
    labConfetti: () => { Fx.burst(innerWidth / 2, innerHeight * 0.6, { n: 90, speed: 800 }); Sfx.fanfare(); },
    labPerfect: () => { Fx.flash('cyan-flash', 950); Fx.comet(); Sfx.fanfare(); },
    labReset: async () => {
      const okReset = await dialog({ emoji: '1f62c', title: L('Tout effacer ?', 'Erase everything?'),
        text: L('Ton score, ton XP, tes étoiles et tes badges seront supprimés de cet appareil.', 'Your score, XP, stars and badges will be removed from this device.'),
        ok: { label: L('Tout effacer', 'Erase everything'), cls: 'red' }, cancel: { label: L('Annuler', 'Cancel'), cls: 'mut' } });
      if (!okReset) return;
      store = { ...DEFAULT, sound: store.sound, theme: store.theme, badges: {}, catStars: {}, seen: {}, playedDays: [] }; save(); Sfx.lose(); go(home);
    },
  };
  const QUIET = new Set(['stat', 'answer', 'mise', 'anaLetter', 'anaUndo', 'anaOk', 'estiOk', 'chestTap', 'logo', 'sound', 'labCombo', 'labHurt', 'labHeal', 'labConfetti', 'labPerfect', 'labXp', 'badge', 'quit', 'labReset']);

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || t.closest('.modal')) return;
    const a = t.dataset.act;
    if (!actions[a]) return;
    if (!QUIET.has(a)) Sfx.tap();
    actions[a](t);
  });
  document.addEventListener('keydown', (e) => {
    const m = document.querySelector('.modal');
    if (m) { if (e.key === 'Escape') m._close(); return; }
    if (screen === 'quiz' && game) {
      const k = '1234abcd'.indexOf(e.key.toLowerCase());
      const tuiles = document.querySelectorAll('#answers .ans');
      if (k >= 0 && !game.locked && tuiles.length) { const b = tuiles[k % tuiles.length]; if (b) answer(b); }
      else if ((e.key === 'Enter' || e.key === ' ') && document.querySelector('[data-act=next]')) { e.preventDefault(); next(); }
    }
  });

  // ---------- démarrage ----------
  function splash() {
    const sp = document.createElement('div');
    sp.className = 'splash';
    sp.innerHTML = `${logoHtml('on-o')}<div class="sp-dots"><i></i><i></i><i></i></div>`;
    Emoji.scan(sp);
    document.body.appendChild(sp);
    let done = false;
    const end = () => {
      if (done) return; done = true;
      sp.classList.add('out'); applyTheme(); home();
      setTimeout(() => sp.remove(), 450);
    };
    sp.addEventListener('click', end);
    setTimeout(end, 1700);
  }
  // ---------- ce qui déclenche une notification au lancement ----------
  function notifsDuLancement() {
    // Quoi de neuf : la seule façon de savoir qu'une mise à jour est bien arrivée.
    const n0 = typeof NEWS !== 'undefined' && NEWS[0];
    if (n0) {
      if (!store.newsSeen) store.newsSeen = n0.v; // première installation : pas de journal à rattraper
      else if (store.newsSeen !== n0.v) {
        notify({ id: 'news:' + n0.v, kind: 'news', emoji: '2728', color: '#A855F7',
          fr: { t: n0.fr.t, l: n0.fr.l }, en: { t: n0.en.t, l: n0.en.l } });
        store.newsSeen = n0.v;
      }
      save();
    }
    // Défi du jour disponible.
    if (store.daily !== dayKey()) {
      const c = dailyCat();
      notify({ id: 'defi:' + dayKey(), kind: 'defi', emoji: '1f381', color: '#F77F00', act: 'defi',
        fr: { t: 'Le défi du jour t’attend', b: 'Thème du jour : ' + c.name + ' · XP doublés.' },
        en: { t: 'Today’s challenge is waiting', b: 'Today’s topic: ' + (c.en ? c.en.name : c.name) + ' · double XP.' } });
    }
    // Série en danger : jouée hier, pas encore aujourd'hui.
    const d = dayState();
    if (d.state === 'risk' && d.n >= 2) {
      notify({ id: 'risk:' + dayKey(), kind: 'risk', emoji: '1f525', color: '#FF4B4B', act: 'play',
        fr: { t: 'Ta série de ' + d.n + ' jours est en danger', b: 'Une partie aujourd’hui et elle tient.' },
        en: { t: 'Your ' + d.n + '-day streak is at risk', b: 'One game today keeps it alive.' } });
    }
    majCloche();
  }

  // Une mise à jour installée pendant qu'on joue ne doit pas passer inaperçue :
  // sans ce bandeau, l'application semble ne pas avoir changé jusqu'au prochain rechargement.
  function banniereMaj() {
    if (document.querySelector('.maj')) return;
    const el = document.createElement('div');
    el.className = 'maj';
    el.innerHTML = `<span class="maj-ic">${Emoji.html('2728')}</span>
      <span class="maj-tx"><b>${L('Nouvelle version prête', 'New version ready')}</b>
        <span>${L('Recharge pour la voir.', 'Reload to see it.')}</span></span>
      <button class="btn small ok" data-act="recharger">${L('Recharger', 'Reload')}</button>`;
    document.body.appendChild(el); scan(el);
    requestAnimationFrame(() => el.classList.add('on'));
  }

  // ---------- proposer l'installation ----------
  // Ouvert depuis un lien, rien ne dit que c'est une application à installer.
  // Android donne l'événement `beforeinstallprompt` et la vraie fenêtre système ;
  // iOS n'en a aucun, alors on explique le geste à la main. Dans les deux cas le
  // bandeau ne revient pas avant une semaine si on l'a écarté, ni une fois installé.
  let invite = null;
  const ECART = 7 * 864e5;
  const installe = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const iOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

  function bandeauInstall(mode) {
    if (document.querySelector('.inst') || installe()) return;
    if (store.installNon && Date.now() - store.installNon < ECART) return;
    const el = document.createElement('div');
    el.className = 'inst';
    el.innerHTML = `<img class="inst-ic" src="icons/icon-192.png" alt="" width="46" height="46">
      <span class="inst-tx"><b>${L('Installe Akwaba Quiz', 'Install Akwaba Quiz')}</b>
        <span>${mode === 'ios'
          ? L('Partager, puis « Sur l’écran d’accueil ».', 'Share, then “Add to Home Screen”.')
          : L('Hors ligne, plein écran.', 'Offline, full screen.')}</span></span>
      ${mode === 'ios' ? '' : `<button class="btn small ok" data-act="installer">${L('Installer', 'Install')}</button>`}
      <button class="inst-x" data-act="installNon" aria-label="${L('Plus tard', 'Not now')}">${Art.icons.close || '×'}</button>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
  }
  const fermerInstall = () => {
    const el = document.querySelector('.inst');
    if (!el) return;
    el.classList.remove('on');
    setTimeout(() => el.remove(), 450);
  };

  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); invite = e;
    // setTimeout nu, pas `later` : `later` s'enregistre dans les minuteurs d'écran,
    // que teardown() purge au premier changement d'écran — le splash le tuait.
    setTimeout(() => bandeauInstall('auto'), 2600);
  });
  addEventListener('appinstalled', () => { fermerInstall(); invite = null;
    notify({ kind: 'install', emoji: '2728', color: '#58CC02', sys: false,
      fr: { t: 'Akwaba Quiz est installé', b: 'Tu peux le lancer depuis ton écran d’accueil, même sans réseau.' },
      en: { t: 'Akwaba Quiz is installed', b: 'Launch it from your home screen, even with no network.' } });
  });
  // iOS ne donne aucun événement : si l'application n'est pas installée, on explique le geste.
  if (iOS() && !installe()) setTimeout(() => bandeauInstall('ios'), 3200);

  splash();
  notifsDuLancement();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
        r.update();
        r.addEventListener('updatefound', () => {
          const sw = r.installing;
          if (!sw || !navigator.serviceWorker.controller) return; // première installation : rien à annoncer
          sw.addEventListener('statechange', () => { if (sw.state === 'installed') banniereMaj(); });
        });
      }).catch(() => {});
      // L'onglet revient au premier plan : on vérifie s'il existe une version plus récente.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
      });
    });
  }
})();
