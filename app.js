/* APZ Autopflegezentrum – Entwurf v2 (Scroll-Film, komplett in Echtzeit gerendert) */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Daten (Beispielpreise) ---------- */
  const PACKAGES = [
    { id: 'innen', name: 'Innen', desc: 'Innenraum wie am ersten Tag.', price: 99,
      feat: ['Sitze & Teppiche tiefengereinigt', 'Cockpit & Kunststoffe gepflegt', 'Scheiben innen streifenfrei'] },
    { id: 'aussen', name: 'Außen', desc: 'Sauberer Glanz für den Lack.', price: 79,
      feat: ['Schonende Handwäsche', 'Felgen & Reifen gereinigt', 'Wachs-Schutz'] },
    { id: 'komplett', name: 'Komplett', desc: 'Innen + außen. Das volle Programm.', price: 229, hot: true,
      feat: ['Alles aus Innen & Außen', 'Lack dekontaminiert', 'Lederpflege inklusive', 'Duft nach Wahl'] },
    { id: 'politur', name: 'Lackpolitur', desc: 'Kratzer und Hologramme raus.', price: 449,
      feat: ['Mehrstufige Maschinenpolitur', 'Lackschichtmessung', 'Versiegelung 6 Monate'] },
    { id: 'keramik', name: 'Keramik', desc: 'Tiefenglanz und Schutz für Jahre.', price: 899,
      feat: ['Politur als Vorbereitung', 'Keramikversiegelung Lack', 'Felgen & Scheiben versiegelt', 'Pflegeanleitung'] },
    { id: 'leder', name: 'Leder-Spezial', desc: 'Reinigen, nähren, schützen.', price: 149,
      feat: ['Tiefenreinigung aller Lederflächen', 'Pflege gegen Risse', 'Schutz gegen Abfärben'] },
  ];
  const EXTRAS = [
    { id: 'tierhaare', name: 'Tierhaare', price: 39 },
    { id: 'ozon', name: 'Geruch / Ozon', price: 49 },
    { id: 'motor', name: 'Motorraum', price: 39 },
    { id: 'scheiben', name: 'Scheibenversiegelung', price: 59 },
    { id: 'scheinwerfer', name: 'Scheinwerfer', price: 79 },
    { id: 'felgen', name: 'Felgenversiegelung', price: 69 },
  ];
  const SIZE_NAMES = { '1': 'Kleinwagen', '1.2': 'Limousine', '1.4': 'SUV / Van' };
  const scale = (p, m) => (m === 1 ? p : Math.ceil((p * m) / 10) * 10 - 1);
  const eur = (n) => n.toLocaleString('de-DE');
  const pkgById = (id) => PACKAGES.find((p) => p.id === id);

  /* Anfragen lokal speichern (Demo – später an Server/E-Mail) */
  function saveLead(lead) {
    const all = JSON.parse(localStorage.getItem('apzLeads') || '[]');
    all.unshift({ id: Date.now(), at: new Date().toISOString(), status: 'neu', ...lead });
    localStorage.setItem('apzLeads', JSON.stringify(all));
  }

  /* ---------- Scroll-Film: Fortschritt für film3d.js ---------- */
  const filmEl = $('#film');
  const lines = $$('.film__line'), stepsLi = $$('.film__steps li');
  const bar = $('#filmBar'), hint = $('#filmHint'), quick = $('#quick');

  function film() {
    const total = filmEl.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, -filmEl.getBoundingClientRect().top / total));
    window.__apzP = p;
    bar.style.width = `${p * 100}%`;
    lines.forEach((l) => l.classList.toggle('is-active', p >= +l.dataset.from && p < +l.dataset.to));
    const stage = p < .36 ? 0 : p < .54 ? 1 : p < .82 ? 2 : 3;
    stepsLi.forEach((li, i) => li.classList.toggle('is-on', i === stage));
    hint.classList.toggle('is-off', p > .03);
    quick.classList.toggle('is-in', p > .86);
  }

  /* ---------- Reveal ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------- Nav + Mobile-Leiste ---------- */
  const nav = $('#nav'), mbar = $('.mbar');
  const onScroll = () => {
    const end = filmEl.offsetHeight - innerHeight;
    nav.classList.toggle('is-solid', scrollY > end - 10);
    mbar.classList.toggle('is-on', scrollY > end + 40);
    film();
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  /* ---------- Schnell-Buchung im Film ---------- */
  const qprice = $('#qprice');
  quick.addEventListener('change', () => { qprice.textContent = eur(pkgById(quick.qpkg.value).price); });
  quick.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameOk = quick.qname.value.trim().length > 1;
    const phoneOk = quick.qphone.value.replace(/[^\d+]/g, '').length >= 6;
    quick.qname.classList.toggle('is-bad', !nameOk);
    quick.qphone.classList.toggle('is-bad', !phoneOk);
    if (!nameOk || !phoneOk) { (nameOk ? quick.qphone : quick.qname).focus({ preventScroll: true }); return; }
    saveLead({ pkg: quick.qpkg.value, name: quick.qname.value.trim(), phone: quick.qphone.value.trim(), price: qprice.textContent, quelle: 'Film' });
    $('.quick__form', quick).hidden = true; $('.quick__done', quick).hidden = false;
  });

  /* ---------- Leistungen ---------- */
  const cardsEl = $('#cards');
  let sizeM = 1;
  cardsEl.innerHTML = PACKAGES.map((p) => `
    <article class="card reveal${p.hot ? ' card--hot' : ''}">
      ${p.hot ? '<span class="card__badge">Beliebt</span>' : ''}
      <h3>${p.name}</h3>
      <p class="card__desc">${p.desc}</p>
      <div class="card__price"><small>ab</small><b data-base="${p.price}">${eur(p.price)}</b><small>€</small></div>
      <ul>${p.feat.map((f) => `<li>${f}</li>`).join('')}</ul>
      <button class="btn ${p.hot ? 'btn--primary' : 'btn--ghost'}" data-open-booking data-pkg="${p.id}">${p.name} wählen</button>
    </article>`).join('');
  $$('.card', cardsEl).forEach((c) => {
    io.observe(c);
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  const sw = $('.size-switch'), pill = $('.size-switch__pill', sw);
  const placePill = () => { const b = $('[aria-checked="true"]', sw); pill.style.width = `${b.offsetWidth}px`; pill.style.transform = `translateX(${b.offsetLeft - 5}px)`; };
  $$('button', sw).forEach((b) => b.addEventListener('click', () => {
    $$('button', sw).forEach((x) => x.setAttribute('aria-checked', x === b));
    sizeM = parseFloat(b.dataset.size); placePill();
    $$('[data-base]', cardsEl).forEach((el) => { el.textContent = eur(scale(+el.dataset.base, sizeM)); });
  }));
  addEventListener('resize', placePill); placePill();

  /* ---------- Buchung (ausführlich) ---------- */
  const dlg = $('#booking'), form = $('#bookingForm'), done = $('#bookingDone');
  $('#pkgOpts').innerHTML = PACKAGES.map((p) => `
    <label><input type="radio" name="pkg" value="${p.id}"${p.id === 'komplett' ? ' checked' : ''}>
      <span class="opt"><b>${p.name}</b><small>ab <span data-pbase="${p.price}">${eur(p.price)}</span> €</small></span></label>`).join('');
  $('#extraOpts').innerHTML = EXTRAS.map((x) => `
    <label><input type="checkbox" name="extra" value="${x.id}">
      <span class="opt"><b>${x.name}</b><small>+${x.price} €</small></span></label>`).join('');

  const dateIn = $('#dateInput');
  dateIn.min = new Date(Date.now() + 864e5).toISOString().slice(0, 10);

  const sumPrice = $('#sumPrice'), sumLine = $('#sumLine');
  function calc() {
    const fd = new FormData(form);
    const m = parseFloat(fd.get('size'));
    const pkg = pkgById(fd.get('pkg'));
    const ex = fd.getAll('extra').map((id) => EXTRAS.find((x) => x.id === id));
    const total = scale(pkg.price, m) + ex.reduce((s, x) => s + x.price, 0);
    $$('[data-pbase]', form).forEach((el) => { el.textContent = eur(scale(+el.dataset.pbase, m)); });
    if (sumPrice.textContent !== eur(total)) {
      sumPrice.textContent = eur(total);
      sumPrice.classList.add('bump'); setTimeout(() => sumPrice.classList.remove('bump'), 220);
    }
    sumLine.textContent = [pkg.name, SIZE_NAMES[String(m)], ex.length ? `+${ex.length} Extra${ex.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  }
  form.addEventListener('change', calc);

  function openBooking(pkgId) {
    form.hidden = false; done.hidden = true;
    if (!pkgId && quick.qpkg) pkgId = quick.qpkg.value;
    const r = form.querySelector(`input[name="pkg"][value="${pkgId || 'komplett'}"]`); if (r) r.checked = true;
    const sizeR = form.querySelector(`input[name="size"][value="${sizeM}"]`); if (sizeR) sizeR.checked = true;
    if (!form.name.value && quick.qname.value) form.name.value = quick.qname.value;
    if (!form.phone.value && quick.qphone.value) form.phone.value = quick.qphone.value;
    calc();
    dlg.showModal(); document.body.classList.add('is-locked');
    $('.booking__body', form).scrollTop = 0;
  }
  const closeBooking = () => dlg.close();
  dlg.addEventListener('close', () => document.body.classList.remove('is-locked'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeBooking(); });
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open-booking]');
    if (o) { e.preventDefault(); openBooking(o.dataset.pkg); return; }
    if (e.target.closest('[data-close]')) closeBooking();
  });

  const err = $('#bookingErr');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = [];
    $$('.field, .check', form).forEach((f) => f.classList.remove('is-bad'));
    $$('[required]', form).forEach((el) => {
      const ok = el.type === 'checkbox' ? el.checked : el.value.trim() !== '' && (el.type !== 'date' || el.value >= el.min);
      if (!ok) { bad.push(el); el.closest('.field, .check').classList.add('is-bad'); }
    });
    if (form.phone.value && form.phone.value.replace(/[^\d+]/g, '').length < 6) { bad.push(form.phone); form.phone.closest('.field').classList.add('is-bad'); }
    if (bad.length) {
      err.textContent = 'Bitte die markierten Felder ausfüllen.';
      bad[0].focus({ preventScroll: true }); bad[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    err.textContent = '';
    const fd = new FormData(form);
    saveLead({ pkg: fd.get('pkg'), size: SIZE_NAMES[fd.get('size')], extras: fd.getAll('extra').join(', '), date: fd.get('date'),
      time: fd.get('time'), pickup: !!fd.get('pickup'), name: fd.get('name'), phone: fd.get('phone'), note: fd.get('car'),
      price: sumPrice.textContent, quelle: 'Formular' });
    form.hidden = true; done.hidden = false;
    form.reset(); calc();
  });

  $('#year').textContent = new Date().getFullYear();
  onScroll();
})();
