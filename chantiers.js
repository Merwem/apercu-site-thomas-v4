/* Réalisations : la carte touchée s'ouvre en page de chantier, sans rechargement, et son image s'agrandit jusqu'à sa place.
   Sans ce fichier, sans View Transitions ou en double-clic, les liens ouvrent chantier.html normalement. */
(() => {
  const R = window.Realisations, main = document.querySelector('main'), anime = document.documentElement.classList.contains('anime');
  if (!R || !main) return;
  const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
  const idDe = u => { const x = new URL(u, location.href); return /\/chantier\.html$/.test(x.pathname) ? x.searchParams.get('id') : null; };

  // ----- apparitions, en cascade pour ce qui arrive en même temps
  const oeil = anime && 'IntersectionObserver' in window && new IntersectionObserver(l => l.filter(e => e.isIntersecting).forEach((e, i) => {
    oeil.unobserve(e.target); e.target.style.setProperty('--r', Math.min(i, 7) * .08 + 's'); e.target.classList.add('vu');
  }), { rootMargin: '0px 0px -6% 0px', threshold: .05 });
  const reveler = l => { if (oeil) l.forEach(x => { x.classList.add('ap'); oeil.observe(x); }); };

  // ----- avant / après : le curseur bouge une fois, pour montrer qu'il se déplace
  const montrer = f => {
    const g = f && $('input[type=range]', f); if (!g || !anime) return;
    let stop = false, t0; const v0 = +g.value - 50, arret = () => { stop = true; };
    f.addEventListener('pointerdown', arret, { once: true }); g.addEventListener('keydown', arret, { once: true });
    const pas = t => { if (stop || !f.isConnected) return; t0 ??= t; const p = Math.min(1, (t - t0) / 2000); g.value = p === 1 ? 50 : 50 + v0 * (1 - p) ** 3 + Math.sin(p * Math.PI * 2) * -30 * (1 - p * .3); g.dispatchEvent(new Event('input')); if (p < 1) requestAnimationFrame(pas); };
    setTimeout(() => requestAnimationFrame(pas), 750);
  };

  // ----- la page d'un chantier
  const contact = $('.contact', main), direct = $('#chantier'), titreBase = document.title;
  const place = direct || document.createElement('div'); place.id = 'chantier';
  let tout = null, vu = null, hauteur = 0;
  const charge = R.liste().then(l => { tout = l; });
  const reste = () => [...main.children].filter(x => x !== place && x !== contact);
  const remplir = r => {
    const i = tout.indexOf(r), p = R.page(r, tout.length > 1 ? tout[(i + 1) % tout.length] : null), coup = contact && $('.coup', contact);
    if (R.demo && !r.deBase) { const a = document.createElement('p'); a.className = 'essai'; a.textContent = 'Aperçu : ce chantier est visible seulement sur cet appareil.'; $('.presente', p).before(a); }
    if (coup) $$('h2', p).forEach(h => h.append(coup.cloneNode(true)));
    place.replaceChildren(p); document.title = `${r.titre} | Thomas Charbonnel`; vu = String(r.id);
    reveler($$('.presente>*, .un-chantier h2, .travaux .recit, .galerie button, .suivant', p));
  };
  const regle = f => f && $('input[type=range]', f), meme = (de, vers) => { const a = regle(de), b = regle(vers); if (a && b) { b.value = a.value; b.dispatchEvent(new Event('input')); } };
  const pret = () => Promise.race([Promise.all($$('.vedette img', place).map(i => i.decode().catch(() => {}))), new Promise(k => setTimeout(k, 500))]);
  const monter = (y = 0) => scrollTo({ top: y, behavior: 'instant' });
  const viser = e => { if (!e) return; if (!e.matches('a,button')) e.tabIndex = -1; e.focus({ preventScroll: true }); };

  // l'image de départ et l'image d'arrivée portent le même nom : le navigateur fait le mouvement entre les deux
  const passer = async (depart, changer, arrivee) => {
    if (!anime || !document.startViewTransition) { await changer(); return; }
    const de = depart && depart.getBoundingClientRect(), visible = de && de.bottom > 0 && de.top < innerHeight;
    if (visible) depart.style.viewTransitionName = 'chantier';
    let vers;
    const t = document.startViewTransition(async () => { if (depart) depart.style.viewTransitionName = ''; await changer(); vers = visible && arrivee(); if (vers) vers.style.viewTransitionName = 'chantier'; });
    await t.finished.catch(() => {}); if (vers) vers.style.viewTransitionName = '';
  };
  const carteDe = id => { const a = $$('.chantier h3 a', main).find(x => idDe(x.href) === id); return a && a.closest('.chantier'); };
  const afficher = async (r, depart) => {
    if (vu === null) hauteur = scrollY;
    await passer(depart, async () => {
      remplir(r); if (!direct) { reste().forEach(x => { x.dataset.range = ''; }); main.prepend(place); }
      meme(depart, $('.vedette .compare', place)); monter(); await pret();
    }, () => $('.vedette .compare', place));
    viser($('h1', place)); montrer($('.vedette .compare', place));
  };
  const fermer = async () => {
    const id = vu, c = carteDe(id); vu = null; meme($('.vedette .compare', place), c && $('.compare', c));
    await passer($('.vedette .compare', place), async () => {
      place.remove(); $$('[data-range]', main).forEach(x => { delete x.dataset.range; }); document.title = titreBase; monter(hauteur);
    }, () => c && $('.compare', c));
    place.replaceChildren(); history.scrollRestoration = 'auto'; if (c) viser($('h3 a', c));
  };

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !tout) return;
    const prof = (history.state && history.state.prof) || 0;
    // « Toutes les réalisations » : si on en vient, on y revient à la même hauteur
    if (a.matches('.retour') && !direct && prof && /realisations\.html$/.test(a.href) && $('.chantiers.tous', main)) { e.preventDefault(); history.go(-prof); return; }
    const id = idDe(a.href), r = id && tout.find(x => String(x.id) === id); if (!r) return;
    try { history.pushState({ prof: prof + 1 }, '', a.href); } catch { return; } // en double-clic, le navigateur refuse : lien normal
    e.preventDefault(); history.scrollRestoration = 'manual';
    const bloc = a.closest('.chantier,.suivant'); afficher(r, bloc && $('.compare', bloc));
  });
  addEventListener('popstate', () => {
    const id = idDe(location.href); if (id === vu) return;
    if (id === null) { if (direct) location.reload(); else fermer(); return; }
    const r = tout && tout.find(x => String(x.id) === id); if (r) { const c = vu === null && carteDe(id); afficher(r, c ? $('.compare', c) : null); } else location.reload();
  });

  // ----- arrivée directe sur chantier.html
  if (direct) charge.then(() => {
    const r = tout.find(x => String(x.id) === idDe(location.href)); if (!r) throw 0;
    remplir(r); montrer($('.vedette .compare', place));
  }).catch(() => { $('.absent', direct).hidden = false; });

  // ----- les cartes arrivent en cascade
  document.addEventListener('chantiers', () => reveler($$('.groupe h2, .chantiers li', main)));
})();
