/* Données des réalisations : le seul fichier à changer pour passer de la démo à la vraie base.
   API = ''       démo : tout reste dans le navigateur (IndexedDB), rien n'est envoyé.
   API = 'api/'   vrai site : appels au serveur décrits dans docs/admin-backend.md. */
(() => {
  const API = '';
  const CATEGORIES = {"peinture-interieure": "Peinture intérieure", "platrerie-amenagement": "Plâtrerie et aménagement d’intérieur", "revetements-de-sol": "Revêtements de sol", "decoration-murale": "Décoration murale", "peinture-exterieure": "Peinture extérieure"};
  const erreur = (code, message) => Object.assign(new Error(message), { code });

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
    liste: async ({ toutes = false } = {}) => (await bd('readonly', s => s.getAll())).filter(r => toutes || r.visible).sort((a, b) => a.ordre - b.ordre),
    async enregistrer(r) {
      const tout = await this.liste({ toutes: true }), avant = tout.find(x => x.id === r.id);
      const n = { ...avant, ...r, id: r.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ordre: avant ? avant.ordre : Math.min(1, ...tout.map(x => x.ordre)) - 1 };
      await bd('readwrite', s => s.put(n));
      return n;
    },
    supprimer: id => bd('readwrite', s => s.delete(id)),
    async ordonner(ids) {
      const tout = await this.liste({ toutes: true });
      await bd('readwrite', s => { tout.forEach(r => s.put({ ...r, ordre: ids.indexOf(r.id) })); });
    },
  };

  // ----- Vrai serveur
  let jeton = '';
  const appel = async (chemin, options = {}) => {
    let r;
    try { r = await fetch(API + chemin, { credentials: 'same-origin', ...options, headers: { ...(jeton && { 'X-Jeton': jeton }), ...options.headers } }); } catch { throw erreur('reseau', 'Pas de connexion. Vérifiez le réseau, puis réessayez.'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw erreur(r.status === 401 ? 'mdp' : String(r.status), d.message || 'Le serveur n’a pas répondu. Réessayez dans un instant.');
    return d;
  };
  const json = (method, corps) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const serveur = {
    session: async () => { const d = await appel('session'); jeton = d.jeton || ''; return !!d.connecte; },
    connexion: async motDePasse => { jeton = (await appel('connexion', json('POST', { motDePasse }))).jeton; },
    deconnexion: async () => { await appel('deconnexion', { method: 'POST' }); jeton = ''; },
    liste: async ({ toutes = false } = {}) => (await appel('realisations' + (toutes ? '?toutes=1' : ''))).realisations,
    enregistrer: r => {
      const f = new FormData();
      ['categorie', 'titre', 'ville', 'texte'].forEach(k => f.append(k, r[k] || ''));
      f.append('visible', r.visible ? '1' : '0'); f.append('accord', r.accord ? '1' : '0');
      ['avant', 'apres'].forEach(k => { if (r[k] instanceof Blob) f.append(k, r[k], k + (r[k].type === 'image/webp' ? '.webp' : '.jpg')); else f.append('garder_' + k, r[k] || ''); });
      return appel('realisations' + (r.id ? '/' + encodeURIComponent(r.id) : ''), { method: 'POST', body: f });
    },
    supprimer: id => appel('realisations/' + encodeURIComponent(id), { method: 'DELETE' }),
    ordonner: ids => appel('realisations/ordre', json('PUT', { ids })),
  };

  // ----- Affichage d'une réalisation, identique sur le site et dans l'aperçu de l'admin
  const adresses = new WeakMap();
  const url = p => { if (!(p instanceof Blob)) return p; if (!adresses.has(p)) adresses.set(p, URL.createObjectURL(p)); return adresses.get(p); };
  const el = (n, t, c) => { const x = document.createElement(n); if (t) x.textContent = t; if (c) x.className = c; return x; };
  const photo = (p, alt, c) => { const i = new Image(); i.decoding = 'async'; i.alt = alt; i.className = c; i.draggable = false; i.loading = 'lazy'; i.src = url(p); return i; };
  const carte = (r, niveau = 'h3', sansCategorie = false) => {
    const a = el('article', '', 'chantier'), f = el('div', '', 'compare');
    if (r.apres) f.append(photo(r.apres, `${r.titre}, après les travaux`, 'apres'));
    if (r.apres && r.avant) {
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
    a.append(f, el(niveau, r.titre), el('p', [!sansCategorie && CATEGORIES[r.categorie], r.ville].filter(Boolean).join(', '), 'lieu'));
    if (r.texte) a.append(el('p', r.texte, 'recit'));
    return a;
  };
  window.Realisations = Object.assign(API ? serveur : demo, { demo: !API, categories: CATEGORIES, carte, url });
})();
