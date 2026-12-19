(() => {
  const regles = {
    nom: v => /\p{L}/u.test(v) ? '' : 'Indiquez votre nom.',
    ville: v => /[\p{L}\d]/u.test(v) ? '' : 'Indiquez la ville ou le code postal.',
    email: v => !v.trim() || /^[^\s@,;]+@[^\s@,;.]+(\.[^\s@,;.]+)+$/.test(v.trim()) ? '' : 'Vérifiez l’adresse. Exemple : nom@exemple.fr',
    tel: v => {
      if (!v.trim()) return 'Indiquez votre numéro de téléphone.';
      const n = (v.trim().startsWith('+') ? '+' : '') + v.replace(/\D/g, ''), fr = n.replace(/^(?:\+33|0033|33)0?(?=[1-9]\d{8}$)/, '0');
      return !/\p{L}/u.test(v) && (/^0[1-9]\d{8}$/.test(fr) || /^(?:\+|00)(?!33)[1-9]\d{7,14}$/.test(n)) ? '' : 'Vérifiez le numéro : 10 chiffres, ou l’indicatif du pays avec un +.';
    },
  };
  const verifier = c => {
    const m = regles[c.dataset.regle](c.value);
    document.getElementById('e-' + c.id).textContent = m;
    c.setAttribute('aria-invalid', String(!!m));
    return !m;
  };
  document.querySelectorAll('form').forEach(f => {
    const aVerifier = [...f.querySelectorAll('[data-regle]')];
    aVerifier.forEach(c => {
      c.addEventListener('blur', () => { if (c.value.trim()) verifier(c); });
      c.addEventListener('input', () => { if (c.getAttribute('aria-invalid') === 'true') verifier(c); });
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const faux = aVerifier.filter(c => !verifier(c));
      if (faux.length) { faux[0].focus({ preventScroll: true }); faux[0].closest('.champ').scrollIntoView({ block: 'center' }); return; }
      const lignes = new Map();
      [...f.elements].forEach(c => {
        if (!c.dataset.nom || (/checkbox|radio/.test(c.type) && !c.checked) || !c.value.trim()) return;
        lignes.set(c.dataset.nom, [lignes.get(c.dataset.nom), c.value.trim()].filter(Boolean).join(', '));
      });
      const el = (n, t) => { const x = document.createElement(n); if (t) x.textContent = t; return x; };
      const fini = el('div'), titre = el('h2', 'Le formulaire fonctionne'), dl = el('dl'), b = el('button', 'Refaire un essai');
      fini.className = 'fini'; titre.tabIndex = -1; b.type = 'button'; b.className = 'btn vide';
      lignes.forEach((v, k) => { const d = el('div'); d.append(el('dt', k), el('dd', v)); dl.append(d); });
      b.addEventListener('click', () => { fini.remove(); f.hidden = false; f.reset(); aVerifier[0].focus(); });
      fini.append(titre, el('p', 'Ce site est une ébauche : rien n’a été envoyé. Voici la demande que nous recevrons.'), dl, b);
      f.hidden = true; f.after(fini); titre.focus({ preventScroll: true }); titre.scrollIntoView({ block: 'start' });
    });
    f.querySelectorAll('button').forEach(b => { b.disabled = false; });
  });
  // contact.html?travaux=... coche la bonne case
  const cle = new URLSearchParams(location.search).get('travaux');
  document.querySelectorAll('[data-cle]').forEach(c => { if (c.dataset.cle === cle) c.checked = true; });
  document.querySelectorAll('header details').forEach(d => {
    d.addEventListener('keydown', e => { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
    d.addEventListener('focusout', e => { if (e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false; });
    document.addEventListener('click', e => { if (!d.contains(e.target)) d.open = false; });
  });
  // Réalisations : rangées sous le titre de leur prestation sur la page Réalisations, trois au plus sur chaque prestation
  const zones = [...document.querySelectorAll('[data-realisations]')];
  if (zones.length && window.Realisations) Realisations.liste().then(tout => zones.forEach(z => {
    const cat = z.dataset.realisations;
    const remplir = (ul, liste) => { ul.replaceChildren(...liste.map(r => { const li = document.createElement('li'); li.append(Realisations.carte(r, 'h3', true)); return li; })); ul.hidden = false; };
    const essai = devant => { if (!Realisations.demo || tout.every(r => r.deBase)) return; const a = document.createElement('p'); a.className = 'essai'; a.textContent = 'Aperçu : les réalisations ajoutées sont visibles seulement sur cet appareil.'; devant.before(a); };
    if (cat) {
      const liste = tout.filter(r => r.categorie === cat).slice(0, 3), ul = z.querySelector('ul');
      if (!liste.length) return;
      remplir(ul, liste); essai(ul); z.hidden = false;
      if (location.hash === '#realisations') z.scrollIntoView();
      return;
    }
    const groupes = Object.entries(Realisations.categories).map(([k, n]) => [n, tout.filter(r => r.categorie === k)]).filter(([, l]) => l.length);
    if (!groupes.length) { z.querySelector('.vide-liste').hidden = false; return; }
    const vide = z.querySelector('.vide-liste'); essai(vide);
    groupes.forEach(([n, liste]) => {
      const g = document.createElement('div'), h = document.createElement('h2'), ul = document.createElement('ul');
      g.className = 'groupe'; h.textContent = n; remplir(ul, liste); g.append(h, ul); vide.before(g);
    });
    vide.hidden = true;
  })).then(() => document.dispatchEvent(new Event('chantiers'))).catch(() => { const v = document.querySelector('.vide-liste'); if (v) v.hidden = false; });
  // Questions : la place est faite d'un coup, puis tout ce qui suit glisse (déplacement seul, sans recalcul de la page à chaque image).
  // Sans script, ou si le visiteur refuse les animations, l'ouverture est simple.
  let enCours;
  document.querySelectorAll('.faq details').forEach(d => {
    const r = d.querySelector('.reponse'), p = r.firstElementChild;
    d.addEventListener('toggle', () => { if (!enCours) d.classList.toggle('ouvert', d.open); });
    d.querySelector('summary').addEventListener('click', e => {
      if (!d.animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
      e.preventDefault();
      if (enCours && enCours.d === d) { d.classList.toggle('ouvert'); enCours.anims.forEach(a => a.reverse()); return; }
      if (enCours) enCours.finir();
      const ouvrir = !d.open, suite = [];
      for (let n = d; n && n !== document.body; n = n.parentElement)
        for (let f = n.nextElementSibling; f; f = f.nextElementSibling) if (f.offsetHeight && !f.matches('.deux>*')) suite.push(f);
      const haut = () => suite.map(f => f.getBoundingClientRect().top);
      d.open = false; const ferme = haut(); d.open = true; const ouvert = haut(), h = r.offsetHeight;
      d.classList.toggle('ouvert', ouvrir);
      const t = { duration: Math.min(520, 360 + h * .6), easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'both', direction: ouvrir ? 'normal' : 'reverse' };
      if (!ouvrir) t.easing = 'cubic-bezier(.8,0,.55,.95)'; // la même courbe, lue à l'envers
      const anims = [d.animate([{ clipPath: `inset(0 0 ${h}px 0 round .9rem)` }, { clipPath: 'inset(0 0 0 0 round .9rem)' }], t),
        p.animate([{ opacity: 0, transform: 'translateY(-.6rem)' }, { opacity: 0, offset: .15 }, { opacity: 1, transform: 'none' }], t)];
      suite.forEach((f, i) => { const y = ferme[i] - ouvert[i]; if (y && Math.min(ferme[i], ouvert[i]) < innerHeight + 80) anims.push(f.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], t)); });
      const finir = () => { d.open = d.classList.contains('ouvert'); anims.forEach(a => a.cancel()); enCours = null; };
      enCours = { d, anims, finir }; anims[0].onfinish = finir;
    });
  });
  // Avis Google : la section est reliée dès que data-lieu et data-cle sont remplis (voir page.py)
  const avis = document.querySelector('.avis');
  if (avis && avis.dataset.lieu && avis.dataset.cle) {
    const { lieu, cle } = avis.dataset, el = (n, t, c) => { const x = document.createElement(n); if (t) x.textContent = t; if (c) x.className = c; return x; };
    const lien = (t, u, c) => { const a = el('a', t, c); if (/^https:/.test(u)) a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
    const etoiles = n => { const x = el('span', '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(Math.round(n)), 'etoiles'); x.setAttribute('role', 'img'); x.setAttribute('aria-label', `Note : ${n} sur 5`); return x; };
    fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(lieu)}?fields=rating,userRatingCount,googleMapsUri,reviews&languageCode=fr&key=${encodeURIComponent(cle)}`)
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => {
        if (!d.reviews || !d.reviews.length) throw 0;
        avis.querySelector('.etat').textContent = `${String(d.rating).replace('.', ',')} sur 5, d’après ${d.userRatingCount} avis. Avis classés par pertinence, source\u00a0: Google Maps.`;
        avis.querySelector('ul').replaceChildren(...d.reviews.slice(0, 3).map(v => {
          const li = el('li'), a = v.authorAttribution || {}, p = el('p', '', 'auteur');
          p.append(lien(a.displayName || 'Client Google', a.uri), lien(v.relativePublishTimeDescription || 'Voir l’avis', v.googleMapsUri));
          li.append(etoiles(v.rating), el('p', v.text ? v.text.text : ''), p); return li;
        }));
        const b = avis.querySelector('.actions'); b.hidden = false;
        b.append(lien('Voir tous les avis', d.googleMapsUri, 'btn'), lien('Laisser un avis', 'https://search.google.com/local/writereview?placeid=' + encodeURIComponent(lieu), 'btn vide'));
      }).catch(() => { avis.hidden = true; });
  }
})();
