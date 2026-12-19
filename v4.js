/* Version 4 : les mouvements. Tout le contenu existe sans ce fichier. */
(() => {
  const html = document.documentElement, anime = html.classList.contains('anime');
  const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
  const borne = (x, a, b) => Math.min(b, Math.max(a, x));

  // ----- 1. Le rouleau peint le mur
  const mur = $('.mur'), brut = $('.brut');
  const peindre = async () => {
    const finir = () => { html.classList.remove('peindre', 'encours'); brut.replaceChildren(); };
    try {
      const tel = matchMedia('(max-width:50em)').matches, im = new Image();
      im.src = `assets/mur-${tel ? 'tel-900' : '2000'}-brut.webp`;
      const attente = new Promise((_, non) => setTimeout(non, Math.max(0, 2200 - performance.now())));
      await Promise.race([Promise.all([im.decode(), $('.peint img').decode()]), attente]);
      if (scrollY > 40 || !html.classList.contains('peindre')) return finir();
      const W = mur.clientWidth, H = mur.clientHeight, k = Math.min(devicePixelRatio || 1, W > 800 ? 1 : 2);
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = W * k; c.height = H * k;
      const e = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight), w = im.naturalWidth * e, h = im.naturalHeight * e;
      x.drawImage(im, (c.width - w) / 2, c.height - h, w, h);
      brut.append(c); brut.classList.add('toile'); html.classList.add('encours');

      // la trace du rouleau : pleine au centre, sèche et striée sur les bords
      const n = W < 600 ? 3 : W < 1000 ? 5 : 7, pas = W / n, large = pas * 1.2, ep = Math.max(10, large * .12);
      const traces = Array.from({ length: 7 }, () => {
        const t = document.createElement('canvas'), y = t.getContext('2d');
        t.width = Math.ceil(large * k); t.height = Math.ceil(ep * k);
        for (let i = 0; i < t.width; i++) {
          const b = Math.min(i, t.width - i) / (t.width * .09);
          if (b > 1) { y.globalAlpha = 1; y.fillRect(i, 0, 1, t.height); continue; }
          const h = t.height * (.4 + .6 * Math.random()); // poils de longueurs inégales : pas de motif régulier
          y.globalAlpha = b * b * (.2 + .6 * Math.random()); y.fillRect(i, Math.random() * (t.height - h), 1, h);
        }
        return t;
      });
      x.globalCompositeOperation = 'destination-out';
      const r = $('.rouleau'), rl = large * 1.04, bas = H * .9;
      r.style.width = rl + 'px'; r.removeAttribute('hidden');
      const duree = W < 600 ? 1500 : 1750, long = n * bas; let fait = 0, t0 = 0, vite = 1, d0 = 0;
      const point = d => { const i = Math.min(n - 1, Math.floor(d / bas)), q = d - i * bas; return [i, i % 2 ? bas - q : q]; };
      const hate = () => { vite = 5; };
      ['wheel', 'touchmove', 'keydown', 'scroll'].forEach(v => addEventListener(v, hate, { once: true, passive: true }));
      const pasDeTemps = T => {
        if (!html.classList.contains('peindre')) return finir();
        if (t0) d0 += Math.min(T - t0, 50) * vite; t0 = T;
        const p = borne(d0 / duree, 0, 1), a = (p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2) * .45 + p * .55, but = a * long;
        for (; fait <= but; fait += ep * .55) { const [i, v] = point(fait); x.drawImage(traces[Math.random() * 7 | 0], ((i + .5) * pas - large / 2 + (Math.random() - .5) * large * .025) * k, (v - ep / 2) * k); }
        const [i, v] = point(but), q = but - i * bas, vers = i < n - 1 ? borne((q - bas * .9) / (bas * .1), 0, 1) * .5 : 0, de = i ? borne(1 - q / (bas * .1), 0, 1) * .5 : 0;
        r.style.transform = `translate3d(${(i + .5 + vers - de) * pas - rl / 2}px,${v - rl * .14}px,0)`;
        if (p < 1) return requestAnimationFrame(pasDeTemps);
        r.animate([{ opacity: 1 }, { opacity: 0, translate: '18% 12%' }], { duration: 280, fill: 'forwards' });
        c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' }).onfinish = () => { r.setAttribute('hidden', ''); finir(); };
      };
      $$('.scene h1 span, .suite-mots>p').forEach((l, i) => l.animate([{ opacity: 0, transform: 'translateY(1.1rem)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: duree * .5 + i * 170, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' }));
      requestAnimationFrame(pasDeTemps);
    } catch { finir(); }
  };
  if (mur && html.classList.contains('peindre')) matchMedia('(max-width:20em)').matches ? html.classList.remove('peindre') : peindre();

  // ----- 2. Le mur recule, la feuille passe dessus, la barre de contact arrive ensuite
  if (mur) {
    const scene = $('.scene'), voile = $('.voile'), image = $('.peint'), feuille = $('.feuille'), tete = $('.tete'), barre = $('.barre');
    let prevu = false, hauteur = 0, colle = 0, entete = 0, avant = -1;
    const mesurer = () => { hauteur = scene.offsetHeight; entete = tete.offsetHeight; colle = Math.min(entete, innerHeight - hauteur); avant = -1; scene.style.setProperty('--colle', colle + 'px'); suivre(); };
    const suivre = () => {
      prevu = false;
      const p = borne((scrollY - Math.max(0, entete - colle)) / (hauteur * .85), 0, 1);
      if (anime && p !== avant) { avant = p; mur.style.transform = p ? `scale(${1 - p * .07})` : ''; voile.style.opacity = p * .5; }
      image.style.visibility = scrollY > hauteur + innerHeight ? 'hidden' : '';
      if (anime) barre.classList.toggle('cachee', scrollY < hauteur * .25);
    };
    // au clavier, un bouton du mur n'est jamais caché sous la feuille
    scene.addEventListener('focusin', e => { if (e.target.getBoundingClientRect().bottom > feuille.getBoundingClientRect().top - 8) scrollTo({ top: 0, behavior: 'instant' }); });
    addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(suivre); } }, { passive: true });
    addEventListener('resize', mesurer); mesurer();
  }

  // ----- 3. Prestations : la carte du centre avance, les voisines pivotent
  const rail = $('.carrousel .cartes');
  if (rail) {
    const cartes = $$('li', rail), boutons = $$('.fleches button'); let prevu = false;
    const poser = () => {
      prevu = false;
      const m = rail.scrollLeft + rail.clientWidth / 2, larg = cartes[0].offsetWidth, fin = rail.scrollWidth - rail.clientWidth;
      if (anime) cartes.forEach(l => { const d = borne((l.offsetLeft - rail.offsetLeft + larg / 2 - m) / (innerWidth > 800 ? larg * 2.2 : larg), -1, 1); l.style.setProperty('--d', d.toFixed(3)); l.style.setProperty('--a', Math.abs(d).toFixed(3)); });
      rail.parentElement.style.setProperty('--part', (fin > 0 ? rail.scrollLeft / fin : 0).toFixed(3));
      boutons[0].setAttribute('aria-disabled', rail.scrollLeft < 4); boutons[1].setAttribute('aria-disabled', rail.scrollLeft > fin - 4);
    };
    boutons.forEach(b => b.addEventListener('click', () => rail.scrollBy({ left: b.dataset.sens * (cartes[1].offsetLeft - cartes[0].offsetLeft) * (innerWidth > 800 ? 2 : 1), behavior: anime ? 'smooth' : 'auto' })));
    rail.addEventListener('scroll', () => { if (!prevu) { prevu = true; requestAnimationFrame(poser); } }, { passive: true });
    addEventListener('resize', poser);
    // au retour d'une prestation, on retrouve la même carte
    addEventListener('pagehide', () => { try { sessionStorage.setItem('carte', rail.scrollLeft); } catch {} });
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'back_forward') try { rail.scrollTo({ left: +sessionStorage.getItem('carte') || 0, behavior: 'instant' }); } catch {}
    poser();
  }

  // ----- 4. La photo touchée s'agrandit jusqu'à la page suivante (si le navigateur sait le faire)
  const page = u => (new URL(u, location.href).pathname.split('/').pop() || 'index.html');
  const photoDe = u => { const a = $$('.cartes a, .petits a').find(x => page(x.href) === page(u)); return a && $('img', a.closest('li')); };
  const nommer = i => { if (!i) return; $$('.ouvre .deux>img').forEach(x => { x.style.viewTransitionName = 'none'; }); i.style.viewTransitionName = 'photo'; };
  addEventListener('pageswap', e => { if (e.viewTransition && e.activation && e.activation.entry) nommer(photoDe(e.activation.entry.url)); });
  addEventListener('pagereveal', e => {
    const de = e.viewTransition && window.navigation && navigation.activation && navigation.activation.from;
    if (de && mur) { const i = photoDe(de.url); nommer(i); e.viewTransition.finished.finally(() => { if (i) i.style.viewTransitionName = ''; }); }
  });

  // ----- 5. Détails au défilement
  $$('main h2').filter(h => h.closest('.sombre,.avis,.zone,.faq,.valeurs,.dire,.aussi,.contact:not(.complet)') && !h.closest('.carton')).forEach(h => {
    h.insertAdjacentHTML('beforeend', '<svg class="coup" viewBox="0 0 220 18" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M2 9.500C18 4.200 41 5.600 63 4.300 98 2.200 139 2.900 176 3.400c14 .2 29 .4 42 2.300-8 .9-15 .8-22 1.300 7 .5 13 .9 19 2.200-12 .7-25 .5-37 1 4 .4 8 .8 11 1.700-39-.3-79 .7-118 2.200-17 .7-36 2.900-52 1.200 5-1 10-1.300 15-1.900-11 .2-22 .6-32-.7Z"/></svg>');
  });
  if (!anime || !('IntersectionObserver' in window)) return;
  const compter = b => {
    const m = b.textContent.match(/^(\d+)(.*)$/); if (!m) return;
    const t0 = performance.now(), fin = +m[1];
    const f = t => { const p = borne((t - t0) / 900, 0, 1); b.textContent = Math.round(fin * (1 - (1 - p) ** 3)) + m[2]; if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  const oeil = new IntersectionObserver(l => l.forEach(e => {
    if (!e.isIntersecting) return;
    oeil.unobserve(e.target); e.target.classList.add('vu');
    if (e.target.matches('.reperes li')) compter($('b', e.target));
  }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  const cibles = $$('main h2, .recit-thomas>img, .promesse blockquote, .reperes li, .valeurs li, .avis li, .aussi li, .contact:not(.complet) .carton');
  cibles.forEach(c => {
    if (c.getBoundingClientRect().top < innerHeight * .9 && !mur) { c.classList.add('vu'); return; }
    const freres = [...c.parentElement.children].filter(x => cibles.includes(x));
    c.style.setProperty('--r', Math.min(freres.indexOf(c), 5) * .07 + 's'); c.classList.add('ap'); oeil.observe(c);
  });
  // un élément qui reçoit le focus est montré tout de suite
  document.addEventListener('focusin', e => { const a = e.target.closest('.ap'); if (a) a.classList.add('vu'); });
  addEventListener('beforeprint', () => cibles.forEach(c => c.classList.add('vu')));

  // avant / après : le curseur bouge une fois, pour montrer qu'il se déplace
  const montrer = f => {
    const g = $('input[type=range]', f); if (!g) return;
    let stop = false; const t0 = performance.now(), arret = () => { stop = true; };
    f.addEventListener('pointerdown', arret, { once: true }); g.addEventListener('keydown', arret, { once: true });
    const pas = t => { if (stop) return; const p = borne((t - t0) / 1900, 0, 1); g.value = 50 + Math.sin(p * Math.PI * 2) * -24 * (1 - p * .3); if (p === 1) g.value = 50; g.dispatchEvent(new Event('input')); if (p < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  };
  const oeil2 = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { oeil2.disconnect(); setTimeout(montrer, 350, e.target); } }), { threshold: .6 });
  $$('[data-realisations]').forEach(z => { const voir = () => { const f = $('.double', z); if (f) { oeil2.observe(f); return true; } }; if (!voir()) { const o = new MutationObserver(() => { if (voir()) o.disconnect(); }); o.observe(z, { childList: true, subtree: true }); } });
})();
