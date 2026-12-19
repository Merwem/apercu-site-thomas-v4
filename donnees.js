/* Données des réalisations : le seul fichier à changer pour passer de la démo à la vraie base.
   API = ''       démo : tout reste dans le navigateur (IndexedDB), rien n'est envoyé.
   API = 'api/'   vrai site : appels au serveur décrits dans docs/admin-backend.md. */
(() => {
  const API = '';
  const CATEGORIES = {"peinture-interieure": "Peinture intérieure", "platrerie-amenagement": "Plâtrerie et aménagement d’intérieur", "revetements-de-sol": "Revêtements de sol", "decoration-murale": "Décoration murale", "peinture-exterieure": "Peinture extérieure"};
  const erreur = (code, message) => Object.assign(new Error(message), { code });

  // ----- Chantier d'exemple (images de synthèse). Il disparaît avec la démo, dès que API est remplie.
  const EXEMPLE = {
    id: 'exemple', exemple: true, deBase: true, visible: true, accord: true, ordre: 0, categorie: 'peinture-interieure',
    titre: 'Exemple : salon repeint en terracotta', ville: 'Belleville-sur-Saône',
    texte: 'Ici, deux ou trois phrases racontent le chantier : l’état des murs au départ, la préparation, puis la peinture.\nCet exemple montre comment les photos se rangent sur la page.',
    avant: 'assets/exemple-avant.webp', apres: 'assets/exemple-apres.webp',
    photos: [{ p: 'assets/exemple-1.webp', l: 1600, h: 886 }, { p: 'assets/exemple-2.webp', l: 900, h: 1016 }, { p: 'assets/exemple-3.webp', l: 1000, h: 800 }, { p: 'assets/exemple-4.webp', l: 1000, h: 750 }, { p: 'assets/exemple-5.webp', l: 730, h: 798 }, { p: 'assets/exemple-6.webp', l: 1000, h: 800 }, { p: 'assets/exemple-7.webp', l: 800, h: 600 }],
  };

  // ----- Démo, dans le navigateur
  const bd = (mode, agir) => new Promise((ok, ko) => {
    const o = indexedDB.open('realisations-demo', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('r', { keyPath: 'id' });
    o.onerror = () => ko(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction('r', mode), q = agir(t.objectStore('r'));
      t.oncomplete = () => { o.result.close(); ok(q && q.result); };
      t.onabort = () => { o.result.close(); ko(t.error && t.error.name === 'QuotaExceededError' ? erreur('plein', 'Cet appareil n’a plus assez de place.') : t.error); };
    };
  });
  const demo = {
    session: async () => sessionStorage.getItem('demo') === 'oui',
    connexion: async mdp => { if (mdp.trim().toLowerCase() !== 'demo') throw erreur('mdp', 'Mot de passe incorrect.'); sessionStorage.setItem('demo', 'oui'); },
    deconnexion: async () => sessionStorage.removeItem('demo'),
    async liste({ toutes = false } = {}) {
      const tout = await bd('readonly', s => s.getAll()).catch(() => []);
      if (!localStorage.getItem('exemple-retire') && !tout.some(r => r.id === EXEMPLE.id)) tout.push(EXEMPLE);
      return tout.filter(r => toutes || r.visible).sort((a, b) => a.ordre - b.ordre);
    },
    async enregistrer(r) {
      const tout = await this.liste({ toutes: true }), avant = tout.find(x => x.id === r.id);
      const n = { ...avant, ...r, id: r.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ordre: avant ? avant.ordre : Math.min(1, ...tout.map(x => x.ordre)) - 1 };
      delete n.deBase;
      await bd('readwrite', s => s.put(n));
      return n;
    },
    async supprimer(id) { await bd('readwrite', s => s.delete(id)); if (id === EXEMPLE.id) localStorage.setItem('exemple-retire', 'oui'); },
    async remettreExemple() { localStorage.removeItem('exemple-retire'); },
    async ordonner(ids) {
      const tout = await this.liste({ toutes: true });
      await bd('readwrite', s => { tout.forEach(({ deBase, ...r }) => s.put({ ...r, ordre: ids.indexOf(r.id) })); });
    },
  };

  // ----- Vrai serveur
  let jeton = '';
  const envoyees = new WeakMap();
  const appel = async (chemin, options = {}) => {
    let r;
    try { r = await fetch(API + chemin, { credentials: 'same-origin', ...options, headers: { ...(jeton && { 'X-Jeton': jeton }), ...options.headers } }); } catch { throw erreur('reseau', 'Pas de connexion. Vérifiez le réseau, puis réessayez.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw erreur(r.status === 401 ? 'mdp' : String(r.status), d.message || 'Le serveur n’a pas répondu. Réessayez dans un instant.');
    return d;
  };
  const json = (method, corps) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const nomFichier = (n, b) => n + (b.type === 'image/webp' ? '.webp' : '.jpg');
  const serveur = {
    session: async () => { const d = await appel('session'); jeton = d.jeton || ''; return !!d.connecte; },
    connexion: async motDePasse => { jeton = (await appel('connexion', json('POST', { motDePasse }))).jeton; },
    deconnexion: async () => { await appel('deconnexion', { method: 'POST' }); jeton = ''; },
    liste: async ({ toutes = false } = {}) => (await appel('realisations' + (toutes ? '?toutes=1' : ''))).realisations,
    // chaque photo de la galerie part seule, puis la fiche donne leur ordre : pas de limite de nombre
    async enregistrer(r) {
      const galerie = [];
      for (const { p } of r.photos || []) {
        if (p instanceof Blob && !envoyees.has(p)) { const f = new FormData(); f.append('photo', p, nomFichier('photo', p)); envoyees.set(p, (await appel('photos', { method: 'POST', body: f })).p); }
        galerie.push(p instanceof Blob ? envoyees.get(p) : p);
      }
      const f = new FormData();
      ['categorie', 'titre', 'ville', 'texte'].forEach(k => f.append(k, r[k] || ''));
      f.append('visible', r.visible ? '1' : '0'); f.append('accord', r.accord ? '1' : '0'); f.append('photos', JSON.stringify(galerie));
      ['avant', 'apres'].forEach(k => { if (r[k] instanceof Blob) f.append(k, r[k], nomFichier(k, r[k])); else f.append('garder_' + k, r[k] || ''); });
      return appel('realisations' + (r.id ? '/' + encodeURIComponent(r.id) : ''), { method: 'POST', body: f });
    },
    supprimer: id => appel('realisations/' + encodeURIComponent(id), { method: 'DELETE' }),
    ordonner: ids => appel('realisations/ordre', json('PUT', { ids })),
  };

  // ----- Affichage, identique sur le site et dans l'aperçu de l'admin
  const adresses = new WeakMap();
  const url = p => { if (!(p instanceof Blob)) return p; if (!adresses.has(p)) adresses.set(p, URL.createObjectURL(p)); return adresses.get(p); };
  const el = (n, t, c) => { const x = document.createElement(n); if (t) x.textContent = t; if (c) x.className = c; return x; };
  const photo = (p, alt, c) => { const i = new Image(); i.decoding = 'async'; i.alt = alt; if (c) i.className = c; i.draggable = false; i.loading = 'lazy'; i.src = url(p); return i; };
  const lien = (t, href, c) => { const a = el('a', t, c); a.href = href; return a; };
  const FLECHE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const adresse = r => 'chantier.html?id=' + encodeURIComponent(r.id || '');
  const couverture = r => r.apres || (r.photos && r.photos[0] && r.photos[0].p) || '';
  const calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  // photo après seule, ou avant / après avec le curseur
  const comparateur = r => {
    const f = el('div', '', 'compare');
    f.append(photo(r.apres, `${r.titre}, après les travaux`, 'apres'));
    if (r.avant) {
      const g = el('input'); g.type = 'range'; g.min = 0; g.max = 100; g.value = 50; g.setAttribute('aria-label', `Comparer avant et après : ${r.titre}`);
      const bouger = () => { f.style.setProperty('--p', g.value + '%'); g.setAttribute('aria-valuetext', `${g.value} % de la photo avant`); };
      g.addEventListener('input', bouger); bouger();
      // au doigt : un geste horizontal ou un appui déplace le curseur, faire défiler la page ne le touche pas
      let x0 = null, suit = false;
      const placer = e => { const b = f.getBoundingClientRect(); g.value = Math.round((e.clientX - b.left) / b.width * 100); bouger(); };
      f.addEventListener('pointerdown', e => { if (e.button) return; x0 = e.clientX; suit = e.pointerType === 'mouse'; if (suit) { f.setPointerCapture(e.pointerId); placer(e); } });
      f.addEventListener('pointermove', e => { if (x0 === null) return; if (Math.abs(e.clientX - x0) > 6) suit = true; if (suit) placer(e); });
      f.addEventListener('pointerup', e => { if (x0 !== null) placer(e); x0 = null; });
      f.addEventListener('pointercancel', () => { x0 = null; });
      f.classList.add('double');
      f.append(photo(r.avant, `${r.titre}, avant les travaux`, 'avant'), el('span', 'Avant'), el('span', 'Après'), g);
    }
    return f;
  };

  // la carte, dans les listes du site
  const carte = (r, niveau = 'h3', sansCategorie = false) => {
    const a = el('article', '', 'chantier'), n = (r.photos || []).length, t = el(niveau);
    if (r.apres) a.append(comparateur(r));
    else { const c = lien('', adresse(r), 'compare'); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); c.append(photo(couverture(r), '')); a.append(c); }
    t.append(lien(r.titre, adresse(r)));
    a.append(t, el('p', [!sansCategorie && CATEGORIES[r.categorie], r.ville].filter(Boolean).join(', '), 'lieu'));
    const v = lien('', adresse(r), 'vers'), l = el('span', n ? `Voir le chantier, ${n} photo${n > 1 ? 's' : ''}` : 'Voir le chantier', 'vers-texte');
    v.setAttribute('aria-label', `${l.textContent} : ${r.titre}`); l.insertAdjacentHTML('beforeend', FLECHE);
    if (n > 1) {
      const m = el('span', '', 'mini');
      r.photos.slice(0, 4).forEach((x, i) => { const c = el('span'); c.append(photo(x.p, '')); if (i === 3 && n > 4) c.append(el('b', '+' + (n - 4))); m.append(c); });
      v.append(m);
    }
    v.append(l); a.append(v);
    return a;
  };

  // ----- Galerie : des rangées pleines, dans l'ordre choisi. On cherche le découpage en rangées le plus régulier.
  const ranger = (R, L, ecart, cible) => {
    const n = R.length, cout = [0], de = [0], rangees = [];
    for (let j = 1; j <= n; j++) {
      cout[j] = Infinity;
      for (let i = j - 1, s = 0; i >= 0; i--) {
        s += R[i];
        const h = (L - ecart * (j - 1 - i)) / s, c = cout[i] + Math.log(h / (i ? cible : cible * 1.45)) ** 2;
        if (c < cout[j]) { cout[j] = c; de[j] = i; }
        if (h < cible * .3) break;
      }
    }
    for (let j = n; j > 0; j = de[j]) rangees.unshift([de[j], j]);
    return rangees;
  };
  const galerie = r => {
    const g = el('div', '', 'galerie'), P = r.photos, n = P.length, ratio = P.map(x => Math.min(2.6, Math.max(.56, (x.l || 4) / (x.h || 3))));
    const B = P.map((x, i) => { const b = el('button'); b.type = 'button'; b.append(photo(x.p, '')); b.setAttribute('aria-label', `Agrandir la photo ${i + 1} sur ${n}`); b.addEventListener('click', () => agrandir(r, i)); return b; });
    let vu = 0;
    const poser = () => {
      const L = g.clientWidth; if (!L || L === vu) return; vu = L;
      const petit = L < 600, ecart = petit ? 8 : 14, cible = petit ? Math.max(130, L * .5) : Math.min(340, L * .27), haut = petit ? L * 1.3 : Math.min(innerHeight * .9, L * .62);
      g.style.gap = ecart + 'px';
      ranger(ratio, L, ecart, cible).forEach(([a, b]) => {
        const s = ratio.slice(a, b).reduce((x, y) => x + y, 0), h = Math.min(Math.max(haut, 260), (L - ecart * (b - a - 1)) / s);
        for (let i = a; i < b; i++) { B[i].style.width = (Math.floor(h * ratio[i] * 10) / 10 - .1).toFixed(1) + 'px'; B[i].style.height = h.toFixed(1) + 'px'; }
      });
    };
    g.append(...B); new ResizeObserver(poser).observe(g);
    return g;
  };

  // ----- Photo en grand : flèches, clavier, glissement du doigt
  const agrandir = (r, i) => {
    const P = r.photos, n = P.length, d = el('dialog', '', 'vision'), im = new Image(), c = el('p', '', 'compte');
    const b = (nom, trace, f, cl) => { const x = el('button', '', cl); x.type = 'button'; x.setAttribute('aria-label', nom); x.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trace}"/></svg>`; x.addEventListener('click', f);
      // au doigt : après un glissement très vif, le navigateur peut avaler le clic suivant. On répond au doigt levé.
      x.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (!e.cancelable || !x.contains(document.elementFromPoint(t.clientX, t.clientY))) return; e.preventDefault(); f(); });
      return x;
    };
    const aller = pas => {
      i = (i + pas + n) % n; im.src = url(P[i].p); im.alt = `${r.titre}, photo ${i + 1} sur ${n}`; c.textContent = `${i + 1} sur ${n}`;
      if (pas && !calme()) im.animate([{ opacity: 0, transform: `translateX(${pas * 2.5}rem)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.75,.2,1)' });
      if (n > 1) [1, -1].forEach(k => { new Image().src = url(P[(i + k + n) % n].p); });
    };
    d.setAttribute('aria-label', `Photos : ${r.titre}`); c.setAttribute('aria-live', 'polite'); im.draggable = false;
    d.append(b('Fermer', 'M6 6l12 12M18 6 6 18', () => d.close(), 'fermer'), im, c);
    if (n > 1) d.append(b('Photo précédente', 'M15 5l-7 7 7 7', () => aller(-1), 'prec'), b('Photo suivante', 'M9 5l7 7-7 7', () => aller(1), 'suiv'));
    d.addEventListener('keydown', e => { if (n > 1 && e.key === 'ArrowLeft') aller(-1); if (n > 1 && e.key === 'ArrowRight') aller(1); });
    let x0 = null;
    d.addEventListener('pointerdown', e => { x0 = e.target.closest('button') ? null : e.clientX; });
    d.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (n > 1 && Math.abs(dx) > 45) aller(dx < 0 ? 1 : -1); else if (e.target === d && Math.abs(dx) < 8) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d); aller(0); d.showModal();
  };

  // ----- La page d'un chantier
  const page = r => {
    const s = el('section', '', 'un-chantier'), g = el('div', '', 'large'), h = el('div', '', 'presente'), t = el('div');
    const retour = lien('', 'realisations.html', 'retour'); retour.innerHTML = FLECHE; retour.append('Toutes les réalisations');
    if (r.exemple) t.append(el('p', 'Exemple', 'exemple'));
    t.append(el('h1', r.titre), el('p', [CATEGORIES[r.categorie], r.ville].filter(Boolean).join(', '), 'lieu'));
    if (r.texte) t.append(el('p', r.texte, 'recit'));
    h.append(t); if (r.apres) h.append(comparateur(r)); else h.classList.add('seul');
    g.append(retour, h);
    if (r.photos && r.photos.length) g.append(el('h2', 'Le chantier en photos'), galerie(r));
    s.append(g); return s;
  };
  window.Realisations = Object.assign(API ? serveur : demo, { demo: !API, categories: CATEGORIES, carte, page, couverture, adresse, url });

  // chantier.html : affiche le chantier demandé
  const place = document.getElementById('chantier');
  if (place) window.Realisations.liste().then(tout => {
    const r = tout.find(x => String(x.id) === new URLSearchParams(location.search).get('id'));
    if (!r) throw 0;
    document.title = `${r.titre} | Thomas Charbonnel`; place.replaceChildren(page(r));
    if (!API && !r.deBase) place.querySelector('.presente').before(el('p', 'Aperçu : ce chantier est visible seulement sur cet appareil.', 'essai'));
  }).catch(() => { place.querySelector('.absent').hidden = false; });
})();
