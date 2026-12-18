/* ShopEngine Labs: landing page logic (vanilla JS, no build step).
   Port of the original DC `Component` class: a 60ms tick drives every demo,
   and render() writes to the DOM only where a value actually changed. */
'use strict';

/* ---------- Site settings ----------
   Fallback defaults. On a served site, content/site.json (edited in /admin/)
   is loaded and overrides these. Opened as a local file, these and the text
   already in index.html are used. */
const CONFIG = {
  brand: {
    name: 'ShopEngine',
    suffix: 'Labs',
    logo: '',            // image path; empty = the built-in hex mark
    footerLine: 'Custom Shopify apps',
    footerNote: 'Built in Bangladesh · Working worldwide',
    email: 'hello@shopenginelabs.com',
    website: 'shopenginelabs.com'
  },
  theme: {
    accent: '#2F5BFF',
    accent2: '#FFD23F',
    background: '#F6F3EC',
    panel: '#FFFFFF',
    text: '#141414',
    muted: '#3E3E3E',
    label: '#6C6A64'
  },
  fonts: { heading: 'Archivo', body: 'IBM Plex Sans', mono: 'IBM Plex Mono' },
  contentUrl: 'content/site.json'
};

(function () {
  /* ---------- Small helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  // Cached writers: touch the DOM only when the value differs from the last write.
  function setText(el, v) { v = String(v); if (el._t !== v) { el.textContent = v; el._t = v; } }
  function setStyle(el, prop, v) { const c = el._s || (el._s = {}); if (c[prop] !== v) { el.style.setProperty(prop, v); c[prop] = v; } }
  function setAttr(el, name, v) { const c = el._a || (el._a = {}); if (c[name] !== v) { el.setAttribute(name, v); c[name] = v; } }
  function show(el, on) { on = !!on; if (el._v !== on) { el.hidden = !on; el._v = on; } }

  function ease(x) { const c = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - c, 3); }
  function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function tones(t) { const c = { ac: ['#8A3B00', '#FFE2CC'], cy: ['#00527C', '#E0F0FF'], mu: ['#4A4A4A', '#EBEBEB'], ok: ['#0C5132', '#CDFEE1'], warn: ['#4F4700', '#FFEB78'] }; return c[t] || c.mu; }

  // Clone a <template> row and index its [data-f] fields.
  function fromTpl(id) {
    const el = $(id).content.firstElementChild.cloneNode(true);
    el._f = {};
    $$('[data-f]', el).forEach((n) => { el._f[n.getAttribute('data-f')] = n; });
    return el;
  }

  // Keyed list reconciliation: reuse rows by key, add/remove/reorder only as needed.
  function reconcile(container, items, keyOf, create, update) {
    const map = container._m || (container._m = new Map());
    const keys = new Set(items.map(keyOf));
    map.forEach((el, k) => { if (!keys.has(k)) { el.remove(); map.delete(k); } });
    items.forEach((it, i) => {
      const k = keyOf(it);
      let el = map.get(k);
      if (!el) { el = create(it); map.set(k, el); }
      update(el, it);
      const at = container.children[i];
      if (at !== el) container.insertBefore(el, at || null);
    });
  }

  /* ---------- Content: theme, fonts, brand, text ---------- */
  const rs = document.documentElement.style;
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  const getPath = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);
  function mk(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function applyTheme(theme) {
    const t = Object.assign({}, CONFIG.theme, theme);
    const rgb = (k) => hexRgb(t[k]) || hexRgb(CONFIG.theme[k]);
    const mix = (v, k) => v.map((x) => Math.round(x + (255 - x) * k));
    const hx = (v) => '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
    const a = rgb('accent'), c = rgb('accent2'), bg = rgb('background');
    rs.setProperty('--ac', hx(a));
    rs.setProperty('--acr', a.join(','));
    rs.setProperty('--acl', hx(mix(a, 0.35)));
    rs.setProperty('--cy', hx(c));
    rs.setProperty('--cyr', c.join(','));
    rs.setProperty('--cyl', hx(mix(c, 0.4)));
    rs.setProperty('--bg', hx(bg));
    rs.setProperty('--bgr', bg.join(','));
    rs.setProperty('--panel', hx(rgb('panel')));
    rs.setProperty('--fg', hx(rgb('text')));
    rs.setProperty('--mu', hx(rgb('muted')));
    rs.setProperty('--mu2', hx(rgb('label')));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', hx(bg));
  }

  // Weights each selectable Google font actually has (requesting a missing weight fails the whole request).
  const FONT_WEIGHTS = {
    'IBM Plex Sans': '400;500;600;700', 'Space Grotesk': '400;500;600;700', 'Fira Code': '400;500;600;700',
    'IBM Plex Mono': '400;500', 'DM Mono': '400;500', 'Space Mono': '400;700', 'JetBrains Mono': '400;500'
  };
  const PRELOADED_FONTS = ['Archivo', 'IBM Plex Sans', 'IBM Plex Mono', 'Inter'];
  function applyFonts(fonts) {
    const f = Object.assign({}, CONFIG.fonts, fonts);
    ['heading', 'body', 'mono'].forEach((k) => { if (!str(f[k])) f[k] = CONFIG.fonts[k]; });
    const need = [f.heading, f.body, f.mono].filter((n, i, all) => PRELOADED_FONTS.indexOf(n) < 0 && all.indexOf(n) === i);
    if (need.length) {
      const link = mk('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?' + need.map((n) =>
        'family=' + encodeURIComponent(n).replace(/%20/g, '+') + ':wght@' + (FONT_WEIGHTS[n] || '400;500;600;700;800')
      ).join('&') + '&display=swap';
      document.head.appendChild(link);
    }
    rs.setProperty('--f-arch', "'" + f.heading + "', system-ui, sans-serif");
    rs.setProperty('--f-sans', "'" + f.body + "', system-ui, sans-serif");
    rs.setProperty('--f-mono', "'" + f.mono + "', ui-monospace, monospace");
  }

  function applyBrand(brand) {
    const b = Object.assign({}, CONFIG.brand);
    Object.keys(brand || {}).forEach((k) => { if (str(brand[k])) b[k] = brand[k]; });
    const vals = { brand: b.name, suf: b.suffix, footerLine: b.footerLine, footerNote: b.footerNote, email: b.email, site: b.website };
    $$('[data-cfg]').forEach((el) => { el.textContent = vals[el.getAttribute('data-cfg')]; });
    $$('[data-cfg-label]').forEach((el) => { el.setAttribute('aria-label', b.name + ' logo'); });
    $$('[data-cfg-href="mailto"]').forEach((el) => { el.href = 'mailto:' + String(b.email).replace(/[\[\]]/g, '') + (el.dataset.subject ? '?subject=' + encodeURIComponent(el.dataset.subject) : ''); });
    $$('[data-cfg-href="site"]').forEach((el) => { el.href = 'https://' + String(b.website).replace(/^https?:\/\//, ''); });
    if (str(b.logo)) {
      // Swap the hex mark (header + footer) for the uploaded logo, and use it as the favicon.
      $$('[data-logo]').forEach((svg) => {
        const img = mk('img', 'logo');
        img.src = b.logo;
        img.alt = b.name + ' logo';
        img.height = +svg.getAttribute('data-logo');
        svg.replaceWith(img);
      });
      const fav = document.querySelector('link[rel="icon"]');
      if (fav) { fav.removeAttribute('type'); fav.href = b.logo; }
    }
  }

  // Heading = white part (titleA) + accent part (titleB), split into animated words.
  function buildTitle(el, a, b) {
    const isH1 = el.tagName === 'H1';
    let n = 0;
    el.textContent = '';
    const addWords = (parent, text) => {
      String(text || '').trim().split(/\s+/).filter(Boolean).forEach((w) => {
        if (parent.childNodes.length) parent.appendChild(document.createTextNode(' '));
        const m = mk('span', 'kt-m'), mi = mk('span', 'kt-mi', w);
        if (isH1) mi.style.animationDelay = (80 + 30 * n) + 'ms';
        else mi.style.transitionDelay = (30 * n) + 'ms';
        n++;
        m.appendChild(mi);
        parent.appendChild(m);
      });
    };
    addWords(el, a);
    if (str(b)) {
      if (el.childNodes.length) el.appendChild(document.createTextNode(' '));
      const acc = mk('span', 'accent');
      addWords(acc, b);
      el.appendChild(acc);
    }
  }

  const stagger = (el, i, step) => { el.style.transitionDelay = (i * step) + 'ms'; return el; };

  function renderLists(c) {
    const hero = c.hero || {}, fit = c.fit || {}, parts = c.parts || {}, steps = c.steps || {}, faq = c.faq || {};

    if (Array.isArray(hero.worksWith)) {
      const box = $('works');
      box.textContent = '';
      box.appendChild(mk('span', null, str(hero.worksWithLabel) ? hero.worksWithLabel : 'Works with'));
      hero.worksWith.forEach((w) => box.appendChild(mk('span', 'w', w)));
    }

    if (Array.isArray(fit.cards)) {
      const grid = $('fitGrid');
      const icons = $$('.fit-card svg', grid).map((s) => s.outerHTML); // reuse the four built-in icons
      grid.textContent = '';
      fit.cards.forEach((card, i) => {
        const d = stagger(mk('div', 'kt-rev fit-card'), i, 40);
        if (icons.length) d.insertAdjacentHTML('beforeend', icons[i % icons.length]);
        d.append(mk('div', 'card-title', card.title || ''), mk('div', 'card-text', card.text || ''));
        grid.appendChild(d);
      });
    }

    // Older content has a flat `items` list; newer content has packages that each hold several parts.
    const packs = Array.isArray(parts.packages) ? parts.packages : (Array.isArray(parts.items) ? parts.items : null);
    if (packs) {
      // Catalog table: one row per package; the down arrow opens the parts inside it.
      const grid = $('partsGrid');
      const ready = str(parts.readyLabel) ? parts.readyLabel : 'Ready in';
      const plus = str(parts.plusLabel) ? parts.plusLabel : 'Needs Shopify Plus*';
      const check = str(parts.checkLabel) ? parts.checkLabel : 'Depends on plan*';
      const planOf = (p) => p.plan || (p.plus ? 'plus' : 'any');
      const planLabel = (p) => { const k = planOf(p); return k === 'plus' ? plus : k === 'check' ? check : 'Any plan'; };
      const name = (title, cat) => { const n = mk('span', 'pt-name'); n.appendChild(mk('span', 'part-title', title || '')); if (str(cat)) n.appendChild(mk('span', 'pt-cat', cat)); return n; };
      grid.textContent = '';
      const head = mk('div', 'pt-row pt-head');
      head.setAttribute('aria-hidden', 'true');
      head.append(mk('span', null, 'Part no.'), mk('span', null, 'Package'), mk('span', null, 'What it does'), mk('span', null, 'Plan'), mk('span', 'pt-time', ready));
      grid.appendChild(head);
      packs.forEach((p, i) => {
        const subs = Array.isArray(p.items) ? p.items : [];
        const tone = p.color === 'accent2' ? ' tone-cy' : '';
        const plan = mk('span', 'pt-plan' + (planOf(p) !== 'any' ? ' is-plus' : ''), planLabel(p));
        const time = mk('span', 'pt-time', p.time || '');
        if (!subs.length) { // a plain part with nothing inside
          const d = stagger(mk('div', 'kt-rev kt-part pt-row' + tone), i, 40);
          d.append(mk('span', 'pt-id', p.code || ''), name(p.title, p.category || p.meta), mk('span', 'card-text', p.text || ''), plan, time);
          grid.appendChild(d);
          return;
        }
        const det = stagger(mk('details', 'kt-rev kt-part pt-pack' + tone), i, 40);
        const sum = mk('summary', 'pt-row');
        const arrow = mk('span', 'pt-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        time.appendChild(arrow);
        sum.append(mk('span', 'pt-id', p.code || ''), name(p.title, p.meta), mk('span', 'card-text', p.text || ''), plan, time);
        const list = mk('ul', 'pt-subs');
        subs.forEach((sb) => {
          const li = mk('li', 'pt-sub');
          li.append(mk('span', 'pt-sub-title', sb.title || ''), mk('span', 'card-text', sb.text || ''),
            mk('span', 'pt-cat', [planLabel(sb), sb.time].filter(str).join(' · ')));
          list.appendChild(li);
        });
        det.append(sum, list);
        grid.appendChild(det);
      });
      const ask = parts.ask;
      if (ask && (str(ask.title) || str(ask.text))) {
        const a = stagger(mk('a', 'kt-rev kt-part pt-row pt-ask'), packs.length, 40);
        a.href = '#contact';
        a.append(mk('span', 'pt-id', ask.code || ''), name(ask.title), mk('span', 'card-text', ask.text || ''),
          mk('span', null, ''), mk('span', 'pt-time', ask.cta || ''));
        grid.appendChild(a);
      }
    }

    if (Array.isArray(steps.items)) {
      const grid = $('stepsGrid');
      grid.textContent = '';
      steps.items.forEach((s, i) => {
        const d = stagger(mk('div', 'kt-rev step'), i, 50);
        const mark = mk('span', 'step-mark');
        mark.setAttribute('aria-hidden', 'true');
        d.append(mark, mk('div', 'step-num', 'Step ' + String(i + 1).padStart(2, '0')), mk('div', 'step-title', s.title || ''), mk('div', 'card-text', s.text || ''));
        grid.appendChild(d);
      });
    }

    if (Array.isArray(faq.items)) {
      const list = $('faqList');
      list.textContent = '';
      faq.items.forEach((f) => {
        const det = mk('details', 'kt-faq'), sum = mk('summary', null, f.q || ''), plusSign = mk('span', 'kt-plus', '+');
        plusSign.setAttribute('aria-hidden', 'true');
        sum.appendChild(plusSign);
        det.append(sum, mk('p', null, f.a || ''));
        list.appendChild(det);
      });
    }
  }

  function applyText(c) {
    $$('[data-c]').forEach((el) => { const v = getPath(c, el.getAttribute('data-c')); if (str(v)) el.textContent = v; });
    $$('[data-title]').forEach((el) => {
      const o = c[el.getAttribute('data-title')];
      if (o && (str(o.titleA) || str(o.titleB))) buildTitle(el, o.titleA, o.titleB);
    });
    renderLists(c);
  }

  function applyContent(c) {
    applyTheme(c.theme);
    applyFonts(c.fonts);
    applyBrand(c.brand);
    applyText(c);
  }

  /* ---------- State (mirrors the original component) ---------- */
  const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduce = !!(mq && mq.matches);
  let T0 = performance.now() - (reduce ? 20000 : 0); // reset in start() once content is in
  const nowS = () => (performance.now() - T0) / 1000;

  const st = { now: 0, feed: [], orders: [], cart: [], appsT: -1, appsMode: 0 };
  let fid = 1040, oid = 2050, kIdx = 0, last = 0, kT, userT;
  const touch = { c: -99, a: -99, i: -99, w: -99 };
  const GEARS = ['H', 'C', 'O', 'A', 'K'];
  const ang = { H: 0, C: 0, O: 0, A: 0, K: 0 };
  const bursts = { H: [], C: [], O: [], A: [], K: [] };
  let pend = [];

  const FEED_KINDS = [
    ['BUNDLE', 'ac', (n) => 'Order #' + n + ' · bundle applied, saved 10%'],
    ['WHOLESALE', 'cy', (n) => 'Order #' + n + ' · wholesale price, sent to B2B team'],
    ['FREE GIFT', 'cy', (n) => 'Order #' + n + ' · free gift added at checkout'],
    ['PREORDER', 'mu', (n) => 'Order #' + n + ' · preorder, ships when stock lands'],
    ['RESTOCK', 'ac', () => 'Back-in-stock alert sent to the waitlist']
  ];
  const ORDER_TYPES = [
    ['WHOLESALE', 'cy', 'Sent to B2B team'],
    ['PREORDER', 'mu', 'Held until stock lands'],
    ['STANDARD', 'ac', 'Sent to fulfilment'],
    ['GIFT', 'cy', 'Gift note added']
  ];
  const WHO = ['Wholesale buyer', 'Returning customer', 'New customer', 'VIP customer'];
  const PRODS = [['Classic tee', 24], ['Canvas tote', 18], ['Logo cap', 22]];

  // Stock + waitlist demo: sells down, warns, sells out, fills a waitlist,
  // restocks, emails the waitlist and turns it back into orders.
  const INV = { start: 7, low: 3, restock: 24, price: 48, waitMax: 6 };
  const WAITERS = ['Maya', 'Jordan', 'Priya', 'Sam', 'Lena', 'Omar'];
  const inv = { stock: INV.start, wait: 0, rec: 0, phase: 'sell', t: 0, log: [] };
  let invN = 1, invOid = 3120;
  function invLog(chip, tone, text) { inv.log = inv.log.concat([{ id: invN++, t0: nowS(), chip, tone, text }]).slice(-4); }
  function invSell() {
    inv.stock--; inv.t = nowS();
    invLog('SOLD', 'mu', 'Order #' + invOid++ + ' · 1 × Linen shirt');
    if (inv.stock === INV.low) invLog('LOW STOCK', 'warn', 'Only ' + INV.low + ' left · your team was alerted');
    if (inv.stock === 0) { invLog('SOLD OUT', 'ac', 'Sold out · waitlist switched on'); inv.phase = 'wait'; }
  }
  function invRestock() {
    inv.stock += INV.restock; inv.phase = 'notify'; inv.t = nowS();
    invLog('RESTOCK', 'mu', INV.restock + ' units back in stock');
  }
  function invReset() { Object.assign(inv, { stock: INV.start, wait: 0, rec: 0, phase: 'sell', t: nowS() }); }
  function invStep(now) {
    const d = now - inv.t, idle = now - touch.i > 9;
    if (inv.phase === 'sell' && d > 0.9) invSell();
    else if (inv.phase === 'wait') {
      if (inv.wait < INV.waitMax && d > 0.75) { inv.t = now; invLog('WAITLIST', 'cy', WAITERS[inv.wait++] + ' joined the waitlist'); }
      else if (inv.wait >= INV.waitMax && d > 1.4 && idle) invRestock();
    } else if (inv.phase === 'notify' && d > 0.9) {
      inv.phase = 'recover'; inv.t = now;
      invLog('EMAIL', 'cy', 'Back-in-stock email sent to ' + inv.wait + (inv.wait === 1 ? ' person' : ' people'));
    } else if (inv.phase === 'recover' && d > 0.6) {
      inv.t = now;
      if (inv.wait > 0) { inv.wait--; inv.stock--; inv.rec += INV.price; invLog('WON BACK', 'ok', 'Waitlist order #' + invOid++ + ' · $' + INV.price); }
      else inv.phase = 'hold';
    } else if (inv.phase === 'hold' && d > 3.5 && idle) invReset();
  }

  // Wholesale demo: a guest sees retail prices; a logged-in buyer sees their
  // own prices and the quick-order form fills by the case until the minimum is met.
  const WS = { off: 0.4, min: 500, pack: 12, fill: [0, 1, 2, 0, 1, 2, 0], lead: 0.9, every: 0.45 };
  const ws = { mode: 0, t: -9 };
  const wsPrice = (k) => Math.round(PRODS[k][1] * (1 - WS.off) * 100) / 100;
  function wsQty(now) {
    const q = [0, 0, 0];
    if (!ws.mode) return q;
    const n = Math.max(0, Math.min(WS.fill.length, Math.floor((now - ws.t - WS.lead) / WS.every) + 1));
    WS.fill.slice(0, n).forEach((k) => { q[k] += WS.pack; });
    return q;
  }
  function wsStep(now) {
    if (now - touch.w <= 9) return;
    const d = now - ws.t, full = WS.lead + WS.fill.length * WS.every;
    if (!ws.mode && d > 3) { ws.mode = 1; ws.t = now; }
    else if (ws.mode && d > full + 3.5) { ws.mode = 0; ws.t = now; }
  }

  function burst(k) {
    if (reduce) return;
    bursts[k] = bursts[k].concat([{ t0: nowS(), r: Math.random() * 6.28 }]).slice(-4);
  }

  function addFeed(at, user, silent) {
    const t = at !== undefined ? at : nowS();
    const k = FEED_KINDS[kIdx++ % FEED_KINDS.length];
    const n = fid++;
    st.feed = st.feed.concat([{ id: n, t0: t, chip: k[0], tone: k[1], text: k[2](n), user: !!user }]).slice(-8);
    if (!silent) burst('H');
  }

  function addOrder(at, user, silent) {
    const t = at !== undefined ? at : nowS();
    const ty = ORDER_TYPES[oid % ORDER_TYPES.length];
    const who = WHO[oid % 4];
    st.orders = st.orders.concat([{ id: '#' + oid++, t0: t, tag: ty[0], tone: ty[1], route: ty[2], who, user: !!user }]).slice(-6);
    if (!silent) pend.push({ k: 'O', at: t + 1.25 });
  }

  function addCart(k) {
    if (k === undefined) return;
    st.cart = st.cart.concat([{ k, t0: nowS() }]);
    burst('C');
    if (st.cart.length === 3) pend.push({ k: 'C', at: nowS() + 0.5 });
  }

  const inCart = (k) => st.cart.some((x) => x.k === k);

  function tick() {
    const now = nowS(), dt = Math.min(0.2, now - last);
    last = now;

    // Activity feed + orders keep flowing on their own.
    if (now > 2.2) { const lastF = st.feed.length ? st.feed[st.feed.length - 1].t0 : -9; if (now - lastF > 2.3) addFeed(); }
    const lastO = st.orders.length ? st.orders[st.orders.length - 1].t0 : -9;
    if (now - lastO > 2.8) addOrder();

    // Delayed spark bursts.
    pend = pend.filter((p) => { if (now >= p.at) { burst(p.k); return false; } return true; });

    // Cart auto-demo (paused 9s after the visitor touches it).
    if (now - touch.c > 9) {
      const n = st.cart.length, lastC = n ? st.cart[n - 1].t0 : -9;
      if (n < 3 && now - lastC > 1.6) addCart([0, 1, 2].find((q) => !inCart(q)));
      else if (n === 3 && now - lastC > 3.4) st.cart = [];
    }

    // Apps auto-demo (paused 9s after the visitor touches it).
    if (now - touch.a > 9 && (st.appsT < 0 || now - st.appsT > 5.5)) {
      st.appsMode = st.appsMode ? 0 : 1; st.appsT = now;
      if (st.appsMode) pend.push({ k: 'A', at: now + 0.7 });
    }

    invStep(now);
    wsStep(now);

    // Contact gear sparks every 3.2s.
    if (!kT || now - kT > 3.2) { kT = now; burst('K'); }

    // Gear rotation: boot spin for the hero, then idle 30°/s, 290°/s while bursting.
    const boost = (k) => bursts[k].some((b) => now - b.t0 < 0.9) ? 1 : 0;
    GEARS.forEach((k) => { ang[k] = (ang[k] + dt * (k === 'H' && now < 2 ? 40 : 30 + 260 * boost(k))) % 360; });

    st.now = now;
    render();
  }

  function sparks(k) {
    const now = st.now, out = [];
    bursts[k].forEach((b) => {
      const age = now - b.t0;
      if (age > 0.75) return;
      const f = age / 0.75;
      for (let i = 0; i < 7; i++) {
        const a = b.r + i * 0.9, d = 20 + f * 40;
        out.push({
          w: Math.round(8 + (1 - f) * 14) + 'px',
          c: i % 3 === 0 ? 'var(--fg)' : (i % 3 === 1 ? 'var(--acl)' : 'var(--ac)'),
          op: (1 - f).toFixed(2),
          tf: 'rotate(' + (a * 57.3).toFixed(0) + 'deg) translateX(' + d.toFixed(1) + 'px)'
        });
      }
    });
    return out;
  }

  /* ---------- DOM refs ---------- */
  const E = {};
  function cacheDom() {
    ['engine', 'bootTxt', 'kpi1', 'kpi2', 'kpi3', 'handled', 'k1sub', 'k2sub', 'saved', 'activity', 'feed', 'testOrder',
      'cartCount', 'cartRows', 'cartEmpty', 'bundleRow', 'bundleOff', 'giftMsg', 'giftFill', 'giftRow', 'total', 'resetCart', 's1',
      'simOrder', 'routed', 'orders', 's2',
      'toggleApps', 'appCount', 'appsBefore', 'appsAfter', 's3',
      'invAct', 'invStock', 'invLbl', 'invFill', 'invBtn', 'invWait', 'invRec', 'invLog', 's4',
      'wsWho', 'wsToggle', 'wsNote', 'wsMin', 'wsMinMsg', 'wsFill', 'wsTotal', 'wsCta', 's5'
    ].forEach((id) => { E[id] = $(id); });
    E.k1Label = E.kpi1.querySelector('.kpi-sub');
    E.k2Label = E.kpi2.querySelector('.kpi-sub');
    E.prods = $$('[data-prod]').map((row) => ({ row, btn: row.querySelector('button') }));
    E.tiles = $$('.app-tile', E.appsBefore);
    E.feats = $$('.feat', E.appsAfter);
    E.wsRows = $$('[data-ws]').map((row) => ({ row, old: row.querySelector('.ws-old'), price: row.querySelector('.ws-new'), qty: row.querySelector('.ws-qty'), line: row.querySelector('.ws-line') }));
    E.gears = {};
    $$('[data-gear]').forEach((g) => {
      E.gears[g.getAttribute('data-gear')] = { root: g, svg: g.querySelector('.gear-svg'), glow: g.querySelector('.gear-glow'), sparks: [] };
    });
  }

  /* ---------- Render ---------- */
  const LINE = 'var(--line)';

  function render() {
    const now = st.now;
    const bv = (d) => ease((now - d) / 0.45);
    const ago = (t) => { const s = Math.max(0, Math.floor(now - t)); return s < 2 ? 'now' : s + 's'; };

    /* Hero boot sequence */
    setText(E.bootTxt, now < 0.9 ? 'Connecting to store…' : now < 1.5 ? 'Checking orders…' : now < 2.1 ? 'Starting autopilot…' : 'Autopilot on');
    setStyle(E.bootTxt, 'color', now < 2.1 ? 'var(--mu)' : 'var(--ac)');
    setStyle(E.engine, 'opacity', bv(0.9).toFixed(2));
    const b1 = bv(1.2), b2 = bv(1.35), b3 = bv(1.5);
    setStyle(E.kpi1, 'opacity', b1.toFixed(2)); setStyle(E.kpi1, 'transform', 'translateY(' + ((1 - b1) * 10).toFixed(1) + 'px)');
    setStyle(E.kpi2, 'opacity', b2.toFixed(2)); setStyle(E.kpi2, 'transform', 'translateY(' + ((1 - b2) * 10).toFixed(1) + 'px)');
    const by3 = 'translateY(' + ((1 - b3) * 10).toFixed(1) + 'px)';
    setStyle(E.kpi3, 'opacity', b3.toFixed(2)); setStyle(E.kpi3, 'transform', by3);
    setStyle(E.activity, 'opacity', b3.toFixed(2)); setStyle(E.activity, 'transform', by3);

    /* KPIs + highlight after a test order */
    const visible = st.feed.filter((r) => r.t0 <= now);
    const handled = visible.length + (fid - 1040 - st.feed.length);
    const hot = userT !== undefined && now - userT < 2.4;
    setText(E.handled, handled);
    setText(E.saved, handled * 2);
    setStyle(E.kpi1, 'border-color', hot ? 'var(--ac)' : LINE);
    setStyle(E.kpi1, 'background', hot ? 'rgba(var(--acr),.18)' : 'transparent');
    setStyle(E.k1Label, 'color', hot ? 'var(--ac)' : 'var(--mu2)');
    setText(E.k1sub, hot ? '+1 · your test order' : 'orders, this demo');
    setStyle(E.kpi2, 'border-color', hot ? 'rgba(var(--cyr),.6)' : LINE);
    setStyle(E.k2Label, 'color', hot ? 'var(--cy)' : 'var(--mu2)');
    setText(E.k2sub, hot ? 'Still 0 · no one touched it' : 'orders, this demo');

    /* Activity feed */
    reconcile(E.feed, visible.slice(-5).reverse(), (r) => r.id, () => fromTpl('tpl-feed'), (el, r) => {
      const e = ease((now - r.t0) / 0.45), tn = tones(r.tone), f = el._f;
      setText(f.chip, r.chip); setStyle(f.chip, 'color', tn[0]); setStyle(f.chip, 'background', tn[1]);
      setText(f.text, r.text);
      setText(f.ago, ago(r.t0));
      setStyle(el, 'opacity', (0.15 + 0.85 * e).toFixed(2));
      setStyle(el, 'transform', 'translateX(' + ((1 - e) * -14).toFixed(1) + 'px)');
      setStyle(el, 'background', r.user && now - r.t0 < 1.6 ? '#FFF1E3' : 'transparent');
    });

    /* Cart: bundle + free gift */
    PRODS.forEach((q, k) => {
      const on = inCart(k), p = E.prods[k];
      setText(p.btn, on ? 'Added ✓' : 'Add to cart');
      setAttr(p.btn, 'aria-label', (on ? 'Remove ' : 'Add ') + q[0]);
      setStyle(p.btn, 'color', on ? '#121212' : '#FFF');
      setStyle(p.btn, 'background', on ? '#FFF' : '#121212');
      setStyle(p.row, 'border-color', on ? '#121212' : '#E3E3E3');
    });
    const sub = st.cart.reduce((s, x) => s + PRODS[x.k][1], 0);
    const bundle = st.cart.length === 3;
    const off = bundle ? Math.round(sub * 10) / 100 : 0;
    const gift = sub >= 60;
    reconcile(E.cartRows, st.cart, (x) => x.k, () => fromTpl('tpl-cart'), (el, x) => {
      const e = ease((now - x.t0) / 0.4);
      setText(el._f.name, PRODS[x.k][0]);
      setText(el._f.price, '$' + PRODS[x.k][1].toFixed(2));
      setStyle(el, 'opacity', e.toFixed(2));
      setStyle(el, 'transform', 'translateX(' + ((1 - e) * 16).toFixed(1) + 'px)');
    });
    setText(E.cartCount, st.cart.length);
    show(E.cartEmpty, st.cart.length === 0);
    show(E.bundleRow, bundle);
    setText(E.bundleOff, '−$' + off.toFixed(2));
    setText(E.giftMsg, gift ? 'Free gift unlocked' : 'Free gift at');
    setStyle(E.giftFill, 'width', Math.min(100, Math.round(sub / 60 * 100)) + '%');
    show(E.giftRow, gift);
    setText(E.total, '$' + (sub - off).toFixed(2));
    setText(E.s1, bundle ? 'Bundle applied · 3 items in one order' : 'Customers build bigger carts on their own');

    /* Order sorting */
    const routed = oid - 2050;
    setText(E.routed, routed);
    setText(E.s2, routed + ' orders sorted · 0 by hand');
    reconcile(E.orders, st.orders.slice(-5).reverse(), (o) => o.id, () => fromTpl('tpl-order'), (el, o) => {
      const age = now - o.t0, e = ease(age / 0.45), tg = ease((age - 0.6) / 0.3), tn = tones(o.tone), done = age > 1.25, f = el._f;
      setText(f.id, o.id);
      setText(f.who, o.who);
      setText(f.tag, o.tag);
      setStyle(f.tag, 'color', tn[0]); setStyle(f.tag, 'background', tn[1]);
      setStyle(f.tag, 'opacity', tg.toFixed(2));
      setStyle(f.tag, 'transform', 'scale(' + (0.7 + 0.3 * tg).toFixed(2) + ')');
      setText(f.status, age < 0.6 ? 'Unfulfilled' : (done ? o.route : 'Tagging…'));
      setStyle(f.status, 'color', age < 0.6 ? '#4F4700' : (done ? '#0C5132' : '#00527C'));
      setStyle(f.status, 'background', age < 0.6 ? '#FFEB78' : (done ? '#CDFEE1' : '#E0F0FF'));
      setStyle(el, 'opacity', (0.15 + 0.85 * e).toFixed(2));
      setStyle(el, 'transform', 'translateX(' + ((1 - e) * -14).toFixed(1) + 'px)');
      setStyle(el, 'background', o.user && age < 1.8 ? '#FFF1E3' : 'transparent');
    });

    /* Apps merge */
    const at = now - st.appsT, merging = st.appsMode === 1, after = merging && at > 0.7;
    E.tiles.forEach((t, i) => {
      const e = merging ? ease((at - i * 0.07) / 0.45) : 0;
      setStyle(t, 'opacity', (1 - e).toFixed(2));
      setStyle(t, 'transform', 'scale(' + (1 - 0.25 * e).toFixed(2) + ')');
    });
    E.feats.forEach((f, i) => {
      const e = ease((at - 0.8 - i * 0.1) / 0.3);
      setStyle(f, 'opacity', e.toFixed(2));
      setStyle(f, 'transform', 'translateX(' + ((1 - e) * 10).toFixed(1) + 'px)');
    });
    show(E.appsBefore, !after);
    show(E.appsAfter, after);
    setText(E.appCount, after ? '1' : '6');
    setText(E.toggleApps, merging ? 'Show before' : 'Replace with one build');
    setText(E.s3, after ? '1 app · one bill' : '6 separate apps today');

    /* Stock + waitlist */
    const sk = inv.stock, out = sk === 0, low = !out && sk <= INV.low;
    setText(E.invStock, sk);
    setStyle(E.invStock, 'color', out || low ? '#B42318' : '#303030');
    setText(E.invLbl, out ? 'sold out' : 'in stock');
    setStyle(E.invFill, 'width', Math.min(100, sk / INV.restock * 100).toFixed(1) + '%');
    setStyle(E.invFill, 'background', low ? '#E3693B' : '#29845A');
    setText(E.invBtn, out ? 'Notify me when it\'s back' : low ? 'Only ' + sk + ' left · Add to cart' : 'Add to cart');
    setStyle(E.invBtn, 'color', out ? '#121212' : '#FFF');
    setStyle(E.invBtn, 'background', out ? '#FFF' : '#121212');
    setText(E.invWait, inv.wait);
    setText(E.invRec, '$' + inv.rec);
    const busy = inv.phase === 'notify' || inv.phase === 'recover';
    setText(E.invAct, inv.phase === 'sell' ? 'Sell one' : inv.phase === 'wait' ? 'Restock now' : busy ? 'Restocking…' : 'Run it again');
    E.invAct.disabled = busy;
    setStyle(E.invAct, 'opacity', busy ? '0.55' : '1');
    setText(E.s4, inv.rec ? '$' + inv.rec + ' won back from the waitlist' : out ? inv.wait + ' customers waiting, not lost' : low ? 'Low stock · team alerted' : 'Stock is selling');
    reconcile(E.invLog, inv.log.slice().reverse(), (r) => r.id, () => fromTpl('tpl-feed'), (el, r) => {
      const e = ease((now - r.t0) / 0.45), tn = tones(r.tone), f = el._f;
      setText(f.chip, r.chip); setStyle(f.chip, 'color', tn[0]); setStyle(f.chip, 'background', tn[1]);
      setText(f.text, r.text);
      setText(f.ago, ago(r.t0));
      setStyle(el, 'opacity', (0.15 + 0.85 * e).toFixed(2));
      setStyle(el, 'transform', 'translateX(' + ((1 - e) * -14).toFixed(1) + 'px)');
    });

    /* Wholesale */
    const wq = wsQty(now), wm = ws.mode === 1, flash = wm && now - ws.t < 0.8;
    let wTotal = 0;
    E.wsRows.forEach((r, k) => {
      const p = wm ? wsPrice(k) : PRODS[k][1], q = wq[k];
      wTotal += p * q;
      setText(r.old, wm ? '$' + PRODS[k][1].toFixed(2) : '');
      show(r.old, wm);
      setText(r.price, '$' + p.toFixed(2));
      setStyle(r.price, 'color', wm ? '#0C5132' : '#121212');
      setStyle(r.row, 'background', flash ? '#F1FFF6' : 'transparent');
      setText(r.qty, wm ? String(q) : '—');
      setText(r.line, wm && q ? '$' + (p * q).toFixed(2) : '—');
    });
    const met = wTotal >= WS.min;
    setText(E.wsWho, wm ? 'Acme Boutique · Wholesale' : 'Guest');
    setStyle(E.wsWho, 'color', wm ? '#0C5132' : '#4A4A4A');
    setStyle(E.wsWho, 'background', wm ? '#CDFEE1' : '#EBEBEB');
    setText(E.wsToggle, wm ? 'Log out' : 'Log in as wholesale buyer');
    show(E.wsNote, !wm);
    show(E.wsMin, wm);
    setText(E.wsMinMsg, met ? 'Minimum met' : 'Wholesale minimum');
    setStyle(E.wsFill, 'width', Math.min(100, wTotal / WS.min * 100).toFixed(1) + '%');
    setText(E.wsTotal, '$' + wTotal.toFixed(2));
    setText(E.wsCta, !wm ? 'Log in for wholesale prices' : met ? 'Place wholesale order' : 'Add $' + (WS.min - wTotal).toFixed(2) + ' more to order');
    setStyle(E.wsCta, 'background', wm && !met ? '#8A8A8A' : '#121212');
    setText(E.s5, !wm ? 'Shoppers see retail prices' : met ? 'Minimum met · ordered by the case' : 'Wholesale prices on · filling the order');

    /* Gears + spark bursts */
    GEARS.forEach((k) => {
      const g = E.gears[k];
      if (!g) return;
      setStyle(g.svg, 'transform', 'rotate(' + ang[k].toFixed(1) + 'deg)');
      setStyle(g.glow, 'opacity', bursts[k].some((b) => now - b.t0 < 0.9) ? '1' : '0.3');
      const sp = sparks(k);
      while (g.sparks.length < sp.length) {
        const s = document.createElement('span');
        s.className = 'spark';
        g.root.appendChild(s);
        g.sparks.push(s);
      }
      g.sparks.forEach((s, i) => {
        const d = sp[i];
        show(s, !!d);
        if (!d) return;
        setStyle(s, 'width', d.w);
        setStyle(s, 'background', d.c);
        setStyle(s, 'transform', d.tf);
        setStyle(s, 'opacity', d.op);
      });
    });
  }

  /* ---------- Interactions ---------- */
  function bindEvents() {
    E.testOrder.addEventListener('click', () => {
      userT = nowS();
      addFeed(undefined, true);
      st.now = nowS();
      render();
    });
    E.prods.forEach((p, k) => {
      p.btn.addEventListener('click', () => {
        touch.c = nowS();
        if (inCart(k)) { st.cart = st.cart.filter((x) => x.k !== k); render(); return; }
        addCart(k);
        st.now = nowS();
        render();
      });
    });
    E.resetCart.addEventListener('click', () => { touch.c = nowS(); st.cart = []; render(); });
    E.simOrder.addEventListener('click', () => { addOrder(undefined, true); st.now = nowS(); render(); });
    E.invAct.addEventListener('click', () => {
      touch.i = nowS();
      if (inv.phase === 'sell') invSell();
      else if (inv.phase === 'wait') invRestock();
      else if (inv.phase === 'hold') invReset();
      st.now = nowS();
      render();
    });
    E.wsToggle.addEventListener('click', () => {
      touch.w = nowS();
      ws.mode = ws.mode ? 0 : 1;
      ws.t = nowS();
      st.now = nowS();
      render();
    });
    E.toggleApps.addEventListener('click', () => {
      touch.a = nowS();
      const m = st.appsMode ? 0 : 1;
      if (m) pend.push({ k: 'A', at: nowS() + 0.7 });
      st.appsMode = m;
      st.appsT = nowS();
      render();
    });
  }

  /* ---------- Scroll reveals ---------- */
  function initReveal() {
    const els = $$('[data-reveal]');
    const mark = (el) => el.classList.add('kt-seen');
    if (!('IntersectionObserver' in window)) { els.forEach(mark); return; }
    // Same rule as the source: reveal once the section's top is above 86% of the viewport
    // (including sections already scrolled past, e.g. after following an anchor link).
    const io = new IntersectionObserver((entries) => {
      const vh = window.innerHeight || 800;
      entries.forEach((en) => {
        if (en.isIntersecting || en.boundingClientRect.top < vh * 0.86) { mark(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -14% 0px', threshold: 0 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- Motion ----------
     One animation frame drives every scroll scene, so they all share a clock.
     Each scene reads where its section sits in the viewport, turns that into
     a 0 → 1 progress and writes transforms directly (no libraries):
       · hero: copy blurs away, the demo tilts up into place
       · story: pinned; icons pop in and merge, the sentence lights up
       · giant words: slide sideways, motion-blurred by scroll speed
       · features (large screens): pinned; demo rises in, copy blurs in/out
       · assembly line: draws as you scroll, the screen floods blue
       · final call: grows into place
       · gears: turn with time, faster while scrolling
     Under prefers-reduced-motion none of this runs and the page is static. */

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const backOut = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // Split the hero headline into lines → words → letters. Reads the DOM, so it
  // works the same with CMS text or the HTML's own text.
  function splitHero() {
    const h = document.querySelector('.kinetic');
    if (!h) return;
    const acc = h.querySelector('.accent');
    const b = acc ? acc.textContent.replace(/\s+/g, ' ').trim() : '';
    if (acc) acc.remove();
    const a = h.textContent.replace(/\s+/g, ' ').trim();
    h.textContent = '';
    h.setAttribute('aria-label', (a + ' ' + b).trim());
    let i = 0;
    [[a, ''], [b, ' accent']].forEach(([text, cls]) => {
      if (!text) return;
      const ln = mk('span', 'ln' + cls);
      ln.setAttribute('aria-hidden', 'true');
      text.split(' ').forEach((word, wi) => {
        if (wi) ln.appendChild(document.createTextNode(' '));
        const wd = mk('span', 'wd');
        Array.from(word).forEach((c) => { const ch = mk('span', 'ch', c); ch.style.setProperty('--i', i++); wd.appendChild(ch); });
        ln.appendChild(wd);
      });
      h.appendChild(ln);
    });
  }

  // Stagger the blur-in of each word in every section heading.
  function headingDelays() {
    $$('.h2').forEach((h) => $$('.kt-m', h).forEach((m) => { const mi = m.firstElementChild; if (mi) mi.style.setProperty('--d', ($$('.kt-m', h).indexOf(m) * 60) + 'ms'); }));
  }

  // Wrap each word of the story sentence so it can light up on its own.
  // Words inside a .hl phrase keep the .hl class (they get a yellow highlight).
  function splitStory() {
    const p = $('storyText');
    if (!p) return;
    const parts = Array.from(p.childNodes);
    p.textContent = '';
    parts.forEach((n) => {
      const hl = n.nodeType === 1 && n.classList.contains('hl');
      String(n.textContent).split(/(\s+)/).forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) { p.appendChild(document.createTextNode(' ')); return; }
        p.appendChild(mk('span', 'sw' + (hl ? ' hl' : ''), w));
      });
    });
  }

  function initMotion() {
    const steps = $$('#stepsGrid .step');
    const stepsTrack = document.querySelector('.steps-track');
    if (reduce) { // one still frame: the line drawn, every station lit
      if (stepsTrack) setStyle(stepsTrack, '--p', '1');
      steps.forEach((s) => s.classList.add('is-on'));
      return;
    }

    const vh = () => window.innerHeight || 800;
    const vw = () => document.documentElement.clientWidth || 1200;
    const visible = (r, pad) => r.bottom > -(pad || 0) && r.top < vh() + (pad || 0);

    const gears = $$('.bg-gear').map((el) => ({ el, dir: +el.getAttribute('data-dir') || 1, off: +el.getAttribute('data-off') || 0 }));
    const heroCopy = document.querySelector('.hero-copy');
    const demo = $('demo'), demoPanel = demo && demo.querySelector('.panel');
    const story = $('story'), icons = $$('.si'), words = $$('#storyText .sw');
    const rows = $$('.big-row').map((el) => ({ el, dir: +el.getAttribute('data-big') || 1 }));
    const pins = $$('.pin').map((sec) => ({ sec, copy: sec.querySelector('.feature-copy'), mock: sec.querySelector('.kt-mock'), panel: sec.querySelector('.kt-mock .panel') }));
    const stepsSec = $('steps');
    const cta = document.querySelector('.cta');
    const pinMq = window.matchMedia('(min-width: 1000px) and (min-height: 700px)');

    // Elements whose style is now written every frame lose their CSS transition,
    // otherwise each write would restart a 1s ease and the scrub would lag.
    const scrubbed = [heroCopy, demoPanel, cta].concat(icons, rows.map((r) => r.el));
    scrubbed.forEach((el) => { if (el) el.style.transition = 'none'; });
    function pinMode(on) {
      pins.forEach((p) => [p.copy, p.mock, p.panel].forEach((el) => {
        if (!el) return;
        ['transition', 'opacity', 'filter', 'transform'].forEach((k) => { el.style[k] = ''; });
        if (el._s) el._s = {};
        if (on) el.style.transition = 'none';
      }));
    }
    let pinned = pinMq.matches;
    pinMode(pinned);
    pinMq.addEventListener('change', () => { pinned = pinMq.matches; pinMode(pinned); });

    let lastT = performance.now(), lastY = window.scrollY, vel = 0, spin = 0;

    function frame(t) {
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      const y = window.scrollY, H = vh();
      vel += ((dt > 0 ? Math.abs(y - lastY) / dt : 0) - vel) * 0.12;
      lastY = y;

      // Gears: idle turn, faster while the page moves.
      spin += dt * 7 * (1 + Math.min(vel / 260, 12));
      gears.forEach((g) => setStyle(g.el, 'transform', 'rotate(' + (spin * g.dir + g.off).toFixed(2) + 'deg)'));

      // Hero: the copy blurs and lifts away; the demo tilts up to face you.
      if (heroCopy && y < H * 1.5) {
        const p = clamp01(y / (H * 0.7));
        setStyle(heroCopy, 'opacity', (1 - p).toFixed(3));
        setStyle(heroCopy, 'filter', 'blur(' + (p * 14).toFixed(1) + 'px)');
        setStyle(heroCopy, 'transform', 'translateY(' + (-p * 90).toFixed(1) + 'px) scale(' + (1 - p * 0.06).toFixed(3) + ')');
      }
      if (demoPanel) {
        const r = demo.getBoundingClientRect();
        if (visible(r, 200)) {
          const q = clamp01((H - r.top) / (H * 0.75));
          setStyle(demoPanel, 'transform', 'perspective(1600px) rotateX(' + ((1 - q) * 24).toFixed(2) + 'deg) scale(' + (0.86 + 0.14 * q).toFixed(3) + ')');
        }
      }

      // Story: pinned. Icons pop in one by one, then slide together; then the
      // sentence lights up word by word.
      if (story) {
        const r = story.getBoundingClientRect();
        if (visible(r, 100)) {
          const p = clamp01(-r.top / (r.height - H));
          const m = clamp01((p - 0.28) / 0.14);
          icons.forEach((el, i) => {
            const a = clamp01((p - 0.02 - i * 0.08) / 0.09);
            const spread = (i - 1) * el.offsetWidth * 1.07 * (1 - m);
            setStyle(el, 'transform', 'translateX(' + spread.toFixed(1) + 'px) scale(' + (a > 0 ? backOut(a) : 0).toFixed(3) + ')');
          });
          const n = words.length;
          words.forEach((w, k) => w.classList.toggle('on', p > 0.36 + 0.52 * (k / n)));
        }
      }

      // Giant words: slide in opposite directions, smeared by scroll speed.
      if (rows.length) {
        const blur = Math.min(vel / 300, 10);
        rows.forEach((row) => {
          const r = row.el.getBoundingClientRect();
          if (!visible(r, 300)) return;
          const off = (r.top + r.height / 2) - H / 2;
          const x = -(row.el.scrollWidth - vw()) / 2 + row.dir * off * 0.7;
          setStyle(row.el, 'transform', 'translate3d(' + x.toFixed(1) + 'px,0,0)');
          setStyle(row.el, 'filter', blur > 0.4 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none');
        });
      }

      // Features: each section pins; its demo rises and straightens, its copy
      // arrives out of a blur, holds, then both blur away as the next arrives.
      if (pinned) {
        pins.forEach((pn) => {
          const r = pn.sec.getBoundingClientRect();
          if (!visible(r, 100)) return;
          const e = clamp01((H - r.top) / H);                       // arriving
          const x = clamp01((-r.top / (r.height - H) - 0.72) / 0.28); // leaving
          if (pn.copy) {
            setStyle(pn.copy, 'opacity', (e * (1 - x)).toFixed(3));
            setStyle(pn.copy, 'filter', 'blur(' + (((1 - e) + x) * 14).toFixed(1) + 'px)');
            setStyle(pn.copy, 'transform', 'translateY(' + ((1 - e) * 70 - x * 70).toFixed(1) + 'px)');
          }
          if (pn.mock) { // the panel and its caption leave together
            setStyle(pn.mock, 'opacity', (1 - x * 0.85).toFixed(3));
            setStyle(pn.mock, 'filter', x > 0.01 ? 'blur(' + (x * 10).toFixed(1) + 'px)' : 'none');
            setStyle(pn.mock, 'transform', 'none');
          }
          if (pn.panel) {
            setStyle(pn.panel, 'transform', 'perspective(1600px) translateY(' + ((1 - e) * 220 - x * 120).toFixed(1) + 'px) rotateX(' + ((1 - e) * 20).toFixed(2) + 'deg) scale(' + (0.88 + 0.12 * e - x * 0.06).toFixed(3) + ')');
          }
        });
      }

      // Assembly line: draws from the lower third to mid-screen; floods blue
      // while the section holds the middle of the screen.
      if (stepsTrack) {
        const r = stepsTrack.getBoundingClientRect();
        if (visible(r, 100)) {
          const p = clamp01((H * 0.85 - r.top) / (H * 0.45));
          setStyle(stepsTrack, '--p', p.toFixed(3));
          steps.forEach((s, i) => s.classList.toggle('is-on', p >= i / Math.max(1, steps.length - 1) - 0.001));
        }
      }
      if (stepsSec) {
        const r = stepsSec.getBoundingClientRect();
        stepsSec.classList.toggle('is-flood', r.top < H * 0.45 && r.bottom > H * 0.55);
      }

      // Final call: grows from 90% to full size as it arrives.
      if (cta) {
        const r = cta.getBoundingClientRect();
        if (visible(r, 100)) setStyle(cta, 'transform', 'scale(' + (0.9 + 0.1 * clamp01((H - r.top) / (H * 0.7))).toFixed(3) + ')');
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    // Hero letters near the pointer widen and thicken; the rest settle back.
    const h = document.querySelector('.kinetic');
    if (!h || !window.matchMedia('(pointer: fine)').matches) return;
    const chars = $$('.ch', h);
    // Letter centres in page coordinates, measured at rest (when the pointer
    // enters), so the widening letters do not feed back into the distances.
    let boxes = null, raf = null, px = 0, py = 0, on = false;
    function wave() {
      raf = null;
      chars.forEach((c, i) => {
        const d = on && boxes ? Math.hypot(px - boxes[i][0], (py - boxes[i][1]) * 1.4) : 999;
        const f = Math.max(0, 1 - d / 220);
        c.style.setProperty('--w', (112 + 13 * f).toFixed(1));
        c.style.setProperty('--wg', Math.round(800 + 100 * f));
      });
    }
    const queue = () => { if (!raf) raf = requestAnimationFrame(wave); };
    h.addEventListener('pointerenter', () => {
      boxes = chars.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2 + window.scrollX, r.top + r.height / 2 + window.scrollY]; });
    });
    h.addEventListener('pointermove', (e) => { px = e.pageX; py = e.pageY; on = true; queue(); });
    h.addEventListener('pointerleave', () => { on = false; queue(); });
  }

  /* ---------- Notice toast: slides in once, stays closed after dismissal ---------- */
  function initToast() {
    const t = $('toast'), KEY = 'se-notice-scripts-closed';
    if (!t) return;
    let closed = false;
    try { closed = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked */ }
    if (closed || !str(t.querySelector('.toast-txt').textContent)) return;
    const hide = () => {
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* storage blocked */ }
      t.classList.remove('is-in');
      setTimeout(() => { t.hidden = true; }, reduce ? 0 : 500);
    };
    $('toastX').addEventListener('click', hide);
    $('toastGo').addEventListener('click', hide);
    setTimeout(() => {
      t.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('is-in')));
    }, reduce ? 0 : 3500);
  }

  /* ---------- Boot ---------- */
  function start() {
    const yr = $('year'); if (yr) yr.textContent = new Date().getFullYear();
    // Header gains a hairline and soft shadow once the page scrolls under it.
    const hdr = document.querySelector('.site-header');
    const stuck = () => hdr.classList.toggle('is-stuck', window.scrollY > 8);
    window.addEventListener('scroll', stuck, { passive: true });
    stuck();
    splitHero();
    headingDelays();
    splitStory();
    T0 = performance.now() - (reduce ? 20000 : 0);
    cacheDom();
    bindEvents();
    const base = reduce ? 15 : 1.6;
    for (let i = 0; i < 4; i++) { addFeed(base - 2.4 + i * 0.6, false, true); addOrder(-3 + i * 0.7, false, true); }
    invReset();
    st.now = nowS(); // ~0 normally; ~20s under reduced motion so the final state shows at once
    render();
    setInterval(tick, reduce ? 1000 : 60);
    setTimeout(initReveal, 120);
    initMotion();
    initToast();
  }
  function showPage() { document.documentElement.classList.remove('cms-wait'); }
  function safeApply(c) { try { applyContent(c); } catch (e) { console.error('Content could not be applied:', e); } }

  if (location.protocol === 'file:') {
    // Opened straight from disk: browsers block fetch() here, so use CONFIG + the HTML's own text.
    safeApply(CONFIG);
    start();
  } else {
    fetch(CONFIG.contentUrl, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .catch((e) => { console.warn('Using built-in content; ' + CONFIG.contentUrl + ' not loaded:', e); return CONFIG; })
      .then((c) => { safeApply(c); showPage(); start(); });
  }
})();
