/* AKWABA QUIZ : retour après une réponse et annonces.
   Réponse : le mot du kit rebondit sur la bonne réponse, puis un panneau plein (vert ou rouge vif), droit, monte du bas.
   Combo, Power mode, Niveau, Perfect run : flash de couleur, comète et texte épais du kit. */
const Feedback = (() => {
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  // mot qui rebondit puis s'envole (pop « PARFAIT » du kit)
  function pop(text, el) {
    if (!text || !el) return;
    const r = el.getBoundingClientRect();
    const p = document.createElement('div');
    p.className = 'kpop';
    p.innerHTML = text;
    document.body.appendChild(p);
    p.style.left = r.left + r.width / 2 + 'px';
    p.style.top = r.top + r.height / 2 + 'px';
    setTimeout(() => p.remove(), 1400);
  }

  // o = { ok, title, emoji, factHtml, btnLabel, word, anchor, delay }
  function show(o) {
    hide(true);
    if (o.ok) pop(o.word, o.anchor);
    // la carte de question se retourne : son dos devient la carte « Parfait » ou « Raté »
    if (o.card) {
      const back = o.card.querySelector('.qback');
      later(() => {
        if (!back.isConnected) return;
        back.className = 'qback ' + (o.ok ? 'ok' : 'ko');
        back.innerHTML = `<span class="disc">${Emoji.html(o.emoji)}</span><div class="title">${o.title}</div>
          <p class="fact">${o.factHtml}</p><button class="btn white" data-act="next">${o.btnLabel}</button>`;
        Emoji.scan(back);
        o.card.classList.add('flipped');
        setTimeout(() => back.querySelector('.btn') && back.querySelector('.btn').focus({ preventScroll: true }), 500);
      }, Math.max(o.ok ? 380 : 550, o.delay || 0));
      return;
    }
    const s = document.createElement('div');
    s.className = 'fbB ' + (o.ok ? 'ok' : 'ko');
    s.innerHTML = `<div class="in">
      <div class="row"><span class="disc">${Emoji.html(o.emoji)}</span><div class="title">${o.title}</div></div>
      <p class="fact">${o.factHtml}</p>
      <button class="btn white" data-act="next">${o.btnLabel}</button></div>`;
    later(() => {
      document.body.appendChild(s); Emoji.scan(s);
      requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
    }, Math.max(o.ok ? 380 : 550, o.delay || 0));
  }

  function hide(now) {
    timers.splice(0).forEach(clearTimeout);
    document.querySelectorAll('.fbB').forEach((s) => {
      if (now) { Emoji.cleanup(s); s.remove(); return; }
      s.classList.remove('on'); setTimeout(() => { Emoji.cleanup(s); s.remove(); }, 380);
    });
  }

  // « COMBO x3 » du kit sur la bonne réponse
  function combo(text, el) {
    const r = el.getBoundingClientRect();
    const p = document.createElement('div');
    p.className = 'kcombo';
    p.textContent = text;
    document.body.appendChild(p);
    p.style.left = r.left + r.width / 2 + 'px';
    p.style.top = r.top + 'px';
    setTimeout(() => p.remove(), 1300);
  }

  // annonces : { title, sub, color, emoji }
  function announce(o) {
    const n = document.createElement('div');
    n.className = 'kflash';
    n.style.setProperty('--bc', o.color || '#F77F00');
    n.innerHTML = `<i class="tint"></i><i class="streak-comet"></i><div class="kf-in">${o.rays ? '<i class="kf-rays"></i>' : ''}${o.emoji ? `<span class="kf-em">${Emoji.html(o.emoji)}</span>` : ''}<strong>${o.title}</strong>${o.sub ? `<span>${o.sub}</span>` : ''}</div>`;
    document.body.appendChild(n); Emoji.scan(n);
    setTimeout(() => { Emoji.cleanup(n); n.remove(); }, 2100);
  }

  return { show, hide, pop, combo, announce };
})();
