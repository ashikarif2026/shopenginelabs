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
    accent: '#FF6A1A',
    accent2: '#38D3FF',
    background: '#0B0E12',
    panel: '#0E1217',
    text: '#ECEFF2',
    muted: '#A9B2BC',
    label: '#87919C'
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
  function tones(t) { const c = { ac: ['#8A3B00', '#FFE2CC'], cy: ['#00527C', '#E0F0FF'], mu: ['#4A4A4A', '#EBEBEB'] }; return c[t] || c.mu; }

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
    'IBM Plex Mono': '400;500', 'DM Mono': '400;500', 'Space Mono': '400;700'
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
    $$('[data-cfg-href="mailto"]').forEach((el) => { el.href = 'mailto:' + String(b.email).replace(/[\[\]]/g, ''); });
    $$('[data-cfg-href="site"]').forEach((el) => { el.href = 'https://' + String(b.website).replace(/^https?:\/\//, ''); });
    // Optional booking link (Calendly, Cal.com…): every "Book" button opens it. https only.
    if (str(b.bookingUrl) && /^https:\/\//i.test(b.bookingUrl.trim())) {
      $$('[data-book], [data-book-only]').forEach((el) => {
        el.href = b.bookingUrl.trim(); el.target = '_blank'; el.rel = 'noopener';
        if (el.hasAttribute('data-book-only')) el.hidden = false;
      });
    }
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
        if (isH1) mi.style.animationDelay = (150 + 55 * n) + 'ms';
        else mi.style.transitionDelay = (55 * n) + 'ms';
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

  const pad2 = (i) => (i < 10 ? '0' : '') + i;
  const stagger = (el, i, step) => { el.style.transitionDelay = (i * step) + 'ms'; return el; };

  function renderLists(c) {
    const hero = c.hero || {}, fit = c.fit || {}, parts = c.parts || {}, steps = c.steps || {}, faq = c.faq || {};
    const stats = c.stats || {}, proof = c.proof || {}, contact = c.contact || {};

    if (Array.isArray(stats.items) && stats.items.length) {
      const grid = $('factsGrid');
      grid.textContent = '';
      stats.items.forEach((f, i) => {
        const d = stagger(mk('div', 'kt-rev fact spot'), i, 90);
        d.append(mk('div', 'fact-value', f.value || ''), mk('div', 'fact-label', f.label || ''));
        grid.appendChild(d);
      });
    }

    // Proof stays hidden until there is at least one real quote.
    const quotes = Array.isArray(proof.items) ? proof.items.filter((q) => q && str(q.quote)) : [];
    if (quotes.length) {
      const grid = $('proofGrid');
      grid.textContent = '';
      quotes.forEach((q, i) => {
        const fig = stagger(mk('figure', 'kt-rev proof-card spot'), i, 90);
        if (str(q.result)) fig.appendChild(mk('div', 'proof-result', q.result));
        const bq = mk('blockquote', 'proof-quote', q.quote);
        const cap = mk('figcaption', 'proof-who');
        cap.append(mk('span', 'proof-name', q.name || ''), mk('span', 'proof-role', [q.role, q.store].filter(str).join(' · ')));
        fig.append(bq, cap);
        grid.appendChild(fig);
      });
      $('proof').hidden = false;
    }

    if (Array.isArray(contact.includes)) {
      const list = $('ctaList');
      list.textContent = '';
      contact.includes.filter(str).forEach((t) => list.appendChild(mk('li', null, t)));
      list.hidden = !list.children.length;
    }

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
        const d = stagger(mk('div', 'kt-rev fit-card'), i, 80);
        if (icons.length) d.insertAdjacentHTML('beforeend', icons[i % icons.length]);
        d.append(mk('div', 'card-title', card.title || ''), mk('div', 'card-text', card.text || ''));
        grid.appendChild(d);
      });
    }

    if (Array.isArray(parts.items)) {
      const grid = $('partsGrid');
      const ready = str(parts.readyLabel) ? parts.readyLabel : 'Ready in';
      const plus = str(parts.plusLabel) ? parts.plusLabel : 'Needs Shopify Plus*';
      grid.textContent = '';
      parts.items.forEach((p, i) => {
        const d = stagger(mk('div', 'kt-rev kt-part part' + (p.color === 'accent2' ? ' tone-cy' : '')), i, 60);
        const meta = mk('div', 'part-meta');
        meta.append(mk('span', 'part-id', p.code || ''), mk('span', 'part-cat', p.category || ''));
        d.append(meta, mk('div', 'part-title', p.title || ''), mk('div', 'card-text', p.text || ''));
        if (p.plus) d.appendChild(mk('span', 'part-flag', plus));
        const foot = mk('div', 'part-foot');
        foot.append(mk('span', null, ready), mk('span', 'part-time', p.time || ''));
        d.appendChild(foot);
        grid.appendChild(d);
      });
      const ask = parts.ask;
      if (ask && (str(ask.title) || str(ask.text))) {
        const a = stagger(mk('a', 'kt-rev kt-part part-ask'), parts.items.length, 60);
        a.href = '#contact';
        a.append(mk('div', 'part-ask-id', ask.code || ''), mk('div', 'part-title', ask.title || ''),
          mk('div', 'card-text', ask.text || ''), mk('div', 'part-cta', ask.cta || ''));
        grid.appendChild(a);
      }
    }

    if (Array.isArray(steps.items)) {
      const grid = $('stepsGrid');
      grid.textContent = '';
      steps.items.forEach((s, i) => {
        const d = stagger(mk('div', 'kt-rev step'), i, 100);
        const mark = mk('span', 'step-mark');
        mark.setAttribute('aria-hidden', 'true');
        d.append(mark, mk('div', 'step-num', 'STEP ' + pad2(i + 1)), mk('div', 'step-title', s.title || ''), mk('div', 'card-text', s.text || ''));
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
  const touch = { c: -99, a: -99 };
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
          c: i % 3 === 0 ? '#FFF1DC' : (i % 3 === 1 ? '#FFB36B' : 'var(--ac)'),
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
      'toggleApps', 'appCount', 'appsBefore', 'appsAfter', 's3'
    ].forEach((id) => { E[id] = $(id); });
    E.k1Label = E.kpi1.querySelector('.kpi-sub');
    E.k2Label = E.kpi2.querySelector('.kpi-sub');
    E.prods = $$('[data-prod]').map((row) => ({ row, btn: row.querySelector('button') }));
    E.tiles = $$('.app-tile', E.appsBefore);
    E.feats = $$('.feat', E.appsAfter);
    E.gears = {};
    $$('[data-gear]').forEach((g) => {
      E.gears[g.getAttribute('data-gear')] = { root: g, svg: g.querySelector('.gear-svg'), glow: g.querySelector('.gear-glow'), sparks: [] };
    });
  }

  /* ---------- Render ---------- */
  const LINE = 'rgba(180,192,204,.16)';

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
    setStyle(E.k1Label, 'color', hot ? 'var(--acl)' : 'var(--mu2)');
    setText(E.k1sub, hot ? '+1 · your test order' : 'orders, this demo');
    setStyle(E.kpi2, 'border-color', hot ? 'rgba(var(--cyr),.6)' : LINE);
    setStyle(E.k2Label, 'color', hot ? 'var(--cyl)' : 'var(--mu2)');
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
    const mark = (el) => {
      el.classList.add('kt-seen');
      $$('.eyebrow > span:last-child', el).forEach(scramble);
      $$('.fact-value', el).forEach(countUp);
    };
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

  /* ---------- Parallax ----------
     Each [data-parallax] layer shifts by (viewport centre − section centre) × speed,
     so it drifts slower than the content around it. data-parallax-rotate adds
     degrees of turn per pixel scrolled. Measured from the host section, never the
     moving layer itself. Skipped under reduced motion. */
  function initParallax() {
    if (reduce) return;
    const items = $$('[data-parallax]').map((el) => ({
      el,
      host: el.closest('section') || el.parentNode,
      speed: parseFloat(el.getAttribute('data-parallax')) || 0,
      rot: parseFloat(el.getAttribute('data-parallax-rotate')) || 0
    }));
    if (!items.length) return;
    let queued = false;
    function update() {
      queued = false;
      const vh = window.innerHeight || 800;
      items.forEach((it) => {
        const r = it.host.getBoundingClientRect();
        if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return; // far off-screen: leave as is
        const d = (r.top + r.height / 2) - vh / 2;
        const y = (-d * it.speed).toFixed(1);
        const turn = it.rot ? ' rotate(' + (-d * it.rot).toFixed(2) + 'deg)' : '';
        setStyle(it.el, 'transform', 'translate3d(0,' + y + 'px,0)' + turn);
      });
    }
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  /* ---------- Text effects ---------- */
  // Mono labels decode from random glyphs into their text, left to right.
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>';
  function scramble(el) {
    if (reduce || el._scr) return;
    el._scr = true;
    const text = el.textContent, len = text.length, t0 = performance.now(), dur = Math.min(900, 300 + len * 18);
    el.style.minWidth = el.offsetWidth + 'px';
    (function frame(now) {
      const p = Math.min(1, (now - t0) / dur), done = Math.floor(p * len);
      let out = text.slice(0, done);
      for (let i = done; i < len; i++) out += text[i] === ' ' || text[i] === '·' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(frame); else { el.textContent = text; el.style.minWidth = ''; }
    })(t0);
  }
  // Numbers inside a value ("3–14 days", "100%") count up from zero.
  function countUp(el) {
    if (reduce || el._cnt) return;
    el._cnt = true;
    const text = el.textContent, nums = text.match(/\d+(\.\d+)?/g);
    if (!nums) return;
    const t0 = performance.now(), dur = 1400;
    (function frame(now) {
      const p = ease((now - t0) / dur);
      let i = 0;
      el.textContent = text.replace(/\d+(\.\d+)?/g, () => { const n = parseFloat(nums[i++]); return String(Math.round(n * p)); });
      if (p < 1) requestAnimationFrame(frame); else el.textContent = text;
    })(t0);
  }

  /* ---------- Ticker: the part names, scrolling ---------- */
  function initTicker() {
    const track = $('ticker');
    if (!track) return;
    const names = $$('#partsGrid .part-title').map((n) => n.textContent).filter(Boolean);
    if (!names.length) { track.parentNode.hidden = true; return; }
    const run = () => {
      const g = mk('div', 'ticker-group');
      names.forEach((n) => { g.appendChild(mk('span', 'ticker-item', n)); g.appendChild(mk('span', 'ticker-sep', '✦')); });
      return g;
    };
    track.textContent = '';
    track.append(run(), run()); // two copies, animated by -50% for a seamless loop
  }

  /* ---------- Header, progress bar, mobile menu, footer year ---------- */
  function initChrome() {
    const header = document.querySelector('.site-header'), bar = $('scrollBar');
    const toggle = $('navToggle'), sheet = $('navSheet');
    const yr = $('year');
    if (yr) yr.textContent = new Date().getFullYear();
    let queued = false;
    function update() {
      queued = false;
      const y = window.scrollY || 0, max = document.documentElement.scrollHeight - window.innerHeight;
      header.classList.toggle('is-scrolled', y > 24);
      if (bar) setStyle(bar, 'transform', 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0).toFixed(4) + ')');
    }
    window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
    if (toggle && sheet) {
      const setOpen = (on) => {
        toggle.setAttribute('aria-expanded', String(on));
        toggle.setAttribute('aria-label', on ? 'Close menu' : 'Open menu');
        header.classList.toggle('is-open', on);
        sheet.hidden = !on;
      };
      toggle.addEventListener('click', () => setOpen(sheet.hidden));
      sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setOpen(false); toggle.focus(); } });
      window.addEventListener('resize', () => { if (window.innerWidth > 800 && !sheet.hidden) setOpen(false); });
    }
  }

  /* ---------- Pointer: spotlight cards, lit grid, magnetic buttons, tilt ----------
     Mouse/trackpad only, never under reduced motion. One rAF per frame at most. */
  function initPointer() {
    const fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduce || !fine) return;
    const hero = document.querySelector('.hero');
    let ev = null, queued = false, tilted = null, magnet = null;
    function frame() {
      queued = false;
      const e = ev, x = e.clientX, y = e.clientY;
      // Spotlight on the card under the pointer
      const card = e.target.closest && e.target.closest('.spot');
      if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', (x - r.left) + 'px'); card.style.setProperty('--my', (y - r.top) + 'px'); }
      // Hero: brighter grid around the pointer
      if (hero) { const r = hero.getBoundingClientRect(); if (y < r.bottom) { hero.style.setProperty('--mx', (x - r.left) + 'px'); hero.style.setProperty('--my', (y - r.top) + 'px'); } }
      // Tilt the demo panel under the pointer (max ~2.5deg)
      const panel = e.target.closest && e.target.closest('.tilt');
      if (tilted && tilted !== panel) tilted.style.transform = '';
      tilted = panel;
      if (panel) {
        const r = panel.getBoundingClientRect();
        const px = (x - r.left) / r.width - 0.5, py = (y - r.top) / r.height - 0.5;
        panel.style.transform = 'perspective(1400px) rotateX(' + (-py * 2.5).toFixed(2) + 'deg) rotateY(' + (px * 2.5).toFixed(2) + 'deg)';
      }
      // Magnetic large buttons
      const btn = e.target.closest && e.target.closest('.btn-lg');
      if (magnet && magnet !== btn) magnet.style.transform = '';
      magnet = btn;
      if (btn) {
        const r = btn.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        btn.style.transform = 'translate(' + (dx * 0.18).toFixed(1) + 'px,' + (dy * 0.28).toFixed(1) + 'px)';
      }
    }
    document.addEventListener('pointermove', (e) => { ev = e; if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true });
    document.addEventListener('pointerleave', () => { if (tilted) tilted.style.transform = ''; if (magnet) magnet.style.transform = ''; tilted = magnet = null; });
  }

  /* ---------- Boot ---------- */
  function start() {
    T0 = performance.now() - (reduce ? 20000 : 0);
    cacheDom();
    bindEvents();
    const base = reduce ? 15 : 1.6;
    for (let i = 0; i < 4; i++) { addFeed(base - 2.4 + i * 0.6, false, true); addOrder(-3 + i * 0.7, false, true); }
    st.now = nowS(); // ~0 normally; ~20s under reduced motion so the final state shows at once
    render();
    setInterval(tick, reduce ? 1000 : 60);
    setTimeout(initReveal, 300);
    initParallax();
    initTicker();
    initChrome();
    initPointer();
    setTimeout(() => $$('.hero .eyebrow > span:last-child').forEach(scramble), 150);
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
