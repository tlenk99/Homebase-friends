/* Co-parenting: the shell every screen sits in (docs/COPARENT.md). Tabs, sub-pages, sheets, messages at the
 * bottom, the phone's Back button, and the offline notice. The look is in docs/COPARENT-LOOK.md, coparent.css and coparent-ui.js.
 *
 *   CoParent.screen('kids', { title, icon, tab, who, render(root, ctx, params), leave(), badge(ctx) })
 *     heading(ctx, params), sub(ctx, params): the words on the sky (left out: the title, nothing). add: { label, run(ctx) } the + button.
 *     hero: 'tall' for the big valley picture. sky: 'night' to always use the night picture.
 *     tab: false for a page opened from another screen. who: 'parent' or 'kid' (left out: both).
 *     icon: constant SVG markup drawn on a 24x24 box, never user text.
 *   CoParent.go(name, params) · back() · refresh() · sheet({...}) · confirm({...}) · toast(text, {...}) · save(fn, text, undo)
 *
 * ctx (also CoParent.ctx): { db, user, home, me, platform, core, store, sideName(side), otherSide, watch(path, fn), onLeave(fn),
 *   live(fn, keys) runs fn(store.state) now and on every change to those parts (left out: any) while the screen is open }
 * User text only ever goes in through h() (text nodes) or esc(). Never put it in innerHTML. */
(() => {
'use strict';
const TABS = { parent: ['kids', 'schedule', 'messages', 'money', 'mine'], kid: ['me', 'schedule', 'sports'] };
const screens = new Map();
let topEl = null, skyEl = null, subEl = null, whenEl = null, addEl = null, meEl = null;
let ctx = null, app = null, stage = null, tabsEl = null, titleEl = null, backEl = null, toastEl = null, noticeEl = null;
let route = null, stops = [], settings = {}, failed = false;

/* ---------- making elements ---------- */
/** h('button', { class, text, onclick, 'aria-label' }, ...children). Strings become text, never markup. */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if ((k === 'href' || k === 'src') && /^\s*(javascript|vbscript|data:text)/i.test(v)) continue;
    else if (k === 'value' || k === 'checked') e[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function icon(markup) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'cp-icon'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = markup || ''; return s;
}
let ids = 0;
/** A labelled form field. */
function field(label, input, hint) {
  const id = input.id || (input.id = 'cp-f' + (++ids));
  if (hint) input.setAttribute('aria-describedby', id + '-hint');
  return h('div', { class: 'cp-field' }, h('label', { for: id, text: label }), input, hint ? h('p', { class: 'cp-hint', id: id + '-hint', text: hint }) : null);
}

/* ---------- Back button ----------
   Pages and sheets each add one step of history. Closing one from the screen takes its step back out; that happens a
   moment later, so anything that adds a step waits for it. */
let skipPops = 0; const waiting = [];
const steady = fn => { if (skipPops) waiting.push(fn); else fn(); };
function dropStep(n = 1) { if (n < 1) return; skipPops++; history.go(-n); }
function onPop(e) {
  if (skipPops) { skipPops--; while (!skipPops && waiting.length) waiting.shift()(); return; }
  if (sheets.length) { sheets[sheets.length - 1].dismiss(); return; }
  const st = e.state && e.state.cp ? e.state : null;
  if (st) show(st.name, st.params, st.depth);
  else { const n = nameFromHash() || home(); history.replaceState({ cp: 1, name: n, depth: 0 }, '', '#' + n); show(n, null, 0); }   // the address changed: an alert, or typed
}

/* ---------- screens ---------- */
const role = () => (ctx.me.role === 'kid' ? 'kid' : 'parent');
const allowed = n => { const d = screens.get(n); return !!d && (!d.who || d.who === role()) && (d.tab === false || TABS[role()].includes(n)); };
const tabs = () => TABS[role()].filter(allowed);
const home = () => tabs()[0];
const nameFromHash = () => { const n = location.hash.slice(1).split('/')[0]; return allowed(n) ? n : ''; };

function screen(name, def) { screens.set(name, { name, ...def }); if (ctx && app) { paintTabs(); if (route && route.name === name) refresh(); } }
/** Go to a tab, or open a page on top of the current one. params must be plain data. */
function go(name, params) {
  if (!allowed(name)) return;
  closeSheets();
  steady(() => {
    if (route && route.name === name && JSON.stringify(route.params || null) === JSON.stringify(params || null)) { window.scrollTo(0, 0); return; }
    const page = screens.get(name).tab === false, was = route, st = depth => ({ cp: 1, name, params: params || null, depth });
    if (page) history.pushState(st(was.depth + 1), '', '#' + name);
    else if (was.depth === 0) { if (name !== was.name) history.pushState(st(1), '', '#' + name); }
    else if (name === home()) { dropStep(was.depth); steady(() => { history.replaceState(st(0), '', '#' + name); show(name, params, 0); }); return; }
    else if (was.depth === 1) history.replaceState(st(1), '', '#' + name);
    else { dropStep(was.depth - 1); steady(() => { history.replaceState(st(1), '', '#' + name); show(name, params, 1); }); return; }
    show(name, params, page ? was.depth + 1 : name === was.name ? was.depth : 1);
  });
}
const back = () => { if (route && route.depth) history.back(); };
function clearScreen() {
  const d = route && screens.get(route.name);
  stops.splice(0).forEach(f => { try { f(); } catch (e) { console.error(e); } });
  if (d && d.leave) try { d.leave(); } catch (e) { console.error(e); }
}
function draw() {
  const d = screens.get(route.name);
  paintTop();
  const root = h('div', { class: 'cp-screen cp-screen-' + d.name });
  stage.replaceChildren(root);
  try { d.render(root, ctx, route.params || {}); }
  catch (e) { console.error(e); root.replaceChildren(h('p', { role: 'alert', text: 'Something went wrong here. Try again.' }), h('button', { type: 'button', text: 'Try again', onclick: refresh })); }
  paintTabs();
}
const titleOf = d => (typeof d.title === 'function' ? d.title(ctx) : d.title);
/** The words and picture at the top. Called again whenever something they may depend on changes. */
let skyNow = '';
function paintTop() {
  if (!route) return;
  const d = screens.get(route.name), p = route.params || {}, tall = d.hero === 'tall', say = f => { try { return (f && f(ctx, p)) || ''; } catch (e) { console.error(e); return ''; } };
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  put(titleEl, say(d.heading) || titleOf(d)); put(subEl, say(d.sub)); subEl.hidden = !subEl.textContent;
  document.title = titleOf(d) + ' · Homebase';
  app.dataset.hero = tall ? 'tall' : 'short'; backEl.hidden = d.tab !== false;
  whenEl.hidden = !tall; put(whenEl, tall ? new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : '');
  const row = topEl.firstChild; if (tall && titleEl.parentNode === row) row.after(titleEl); else if (!tall && titleEl.parentNode !== row) whenEl.after(titleEl);
  const add = d.add && (!d.add.show || d.add.show(ctx, p)) ? d.add : null; addEl.hidden = !add; if (add) addEl.setAttribute('aria-label', add.label);
  meEl.hidden = route.name === 'account' || d.tab === false;
  if (API.ui) { const src = API.ui.scene(ctx, d.sky); if (src !== skyNow) { skyNow = src; skyEl.style.backgroundImage = `url("${src}")`;
    const t = document.querySelector('meta[name=theme-color]'); if (t) t.content = { morning: '#6d8fc4', day: '#3f6fb5', evening: '#5d4a92', night: '#151a45' }[/art\/(\w+)/.exec(src)[1]]; } }
}
function show(name, params, depth) {
  if (!allowed(name)) { name = home(); params = null; }
  const first = !route, tab = screens.get(name).tab === false ? (route && route.tab) || home() : name;
  if (!first) clearScreen();
  route = { name, params: params || null, depth: depth || 0, tab };
  draw(); window.scrollTo(0, 0);
  if (!first) titleEl.focus({ preventScroll: true });   // so a screen reader says where they are now
}
function refresh() { if (!route) return; const y = window.scrollY; clearScreen(); draw(); window.scrollTo(0, y); }
function paintTabs() {
  if (!tabsEl || !route) return;
  tabsEl.replaceChildren(...tabs().map(n => {
    const d = screens.get(n), count = d.badge ? Number(d.badge(ctx)) || 0 : 0, title = titleOf(d);
    return h('a', { href: '#' + n, class: 'cp-tab', 'aria-current': route.tab === n ? 'page' : null, 'data-tab': n,
      'aria-label': count ? `${title}, ${count} new` : null, onclick: e => { e.preventDefault(); go(n); } },
      icon(d.icon), h('span', { text: title }), count ? h('span', { class: 'cp-badge', 'aria-hidden': 'true', text: count > 99 ? '99+' : count }) : null);
  }));
}

/* ---------- sheets ---------- */
const sheets = [];
/** sheet({ title, body, actions, label, alert, onClose }) → { el, body, close(result), done: Promise(result) }
 *  body: an element, or fn(sheet) returning one. actions: [{ text, kind: 'main'|'danger', run(sheet) }]; a run that
 *  returns false (or a promise of false) keeps the sheet open. */
function sheet(opts) {
  const id = 'cp-sheet' + (++ids), before = document.activeElement;
  let finish, open = true; const done = new Promise(r => { finish = r; });
  const box = h('div', { class: 'cp-sheet', role: opts.alert ? 'alertdialog' : 'dialog', 'aria-modal': 'true', 'aria-labelledby': id + '-t' });
  const wrap = h('div', { class: 'cp-scrim' }, box);
  const drop = result => { if (!open) return; open = false;
    const i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1);
    wrap.remove(); setInert();
    if (before && before.isConnected) before.focus({ preventScroll: true }); else if (titleEl) titleEl.focus({ preventScroll: true });
    if (opts.onClose) opts.onClose(result); finish(result); };
  const api = { el: box, done, dismiss: () => drop(undefined),
    close: result => { if (!open) return; const i = sheets.indexOf(api); if (i >= 0) { dropStep(sheets.length - i); while (sheets.length > i + 1) sheets[sheets.length - 1].dismiss(); } drop(result); } };
  const title = h('h2', { id: id + '-t', tabindex: '-1', text: opts.title });
  const bodyEl = api.body = h('div', { class: 'cp-sheet-body' });
  box.append(h('div', { class: 'cp-sheet-head' }, title, opts.alert ? null : h('button', { type: 'button', class: 'cp-x', 'aria-label': 'Close', onclick: () => api.close() }, icon('<path d="M6 6l12 12M18 6 6 18"/>'))), bodyEl);
  const inner = typeof opts.body === 'function' ? opts.body(api) : opts.body;
  if (inner != null) bodyEl.append(inner);
  if (opts.actions && opts.actions.length) box.append(h('div', { class: 'cp-sheet-foot' }, opts.actions.map(a =>
    h('button', { type: 'button', class: 'cp-btn' + (a.kind ? ' ' + a.kind : ''), text: a.text, onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true;
      try { const r = a.run ? await a.run(api) : undefined; if (r !== false) api.close(r); }
      catch (e) { fail(e); } finally { b.disabled = false; } } }))));
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) api.close(); });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); api.close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter(x => !x.disabled && x.getClientRects().length);
    if (!f.length) { e.preventDefault(); return; }
    const a = document.activeElement, last = f[f.length - 1];
    if (e.shiftKey && (a === f[0] || !f.includes(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); f[0].focus(); }
  });
  steady(() => { if (!open) return;
    history.pushState({ ...(history.state || {}), sheet: true }, '');
    sheets.push(api); document.body.append(wrap); setInert();
    (box.querySelector('[autofocus]') || title).focus({ preventScroll: true }); });
  return api;
}
const closeSheets = () => { if (sheets.length) sheets[0].close(); };
/** Everything behind the top sheet is out of reach. The message line stays, so Undo and errors still work. */
function setInert() {
  if (app) app.inert = sheets.length > 0;
  sheets.forEach((s, i) => { s.el.parentElement.inert = i < sheets.length - 1; });
  document.body.classList.toggle('cp-locked', sheets.length > 0);
}
/** confirm({ title, text, yes: 'Delete', no: 'Cancel', danger }) → Promise(true|false) */
const confirm = o => sheet({ title: o.title, alert: true, body: o.text ? h('p', { text: o.text }) : null,
  actions: [{ text: o.no || 'Cancel', run: () => 'no' }, { text: o.yes || 'Yes', kind: o.danger ? 'danger' : 'main', run: () => 'yes' }] }).done.then(r => r === 'yes');

/* ---------- messages at the bottom ---------- */
let toastTimer = 0;
/** toast('Saved'), toast('Deleted', { undo: fn }) or toast(text, { action: { text, run }, error: true }). */
function toast(text, o = {}) {
  clearTimeout(toastTimer);
  const hide = () => { clearTimeout(toastTimer); toastEl.replaceChildren(); };
  const act = o.action || (o.undo ? { text: 'Undo', run: o.undo } : null);
  const line = h('div', { class: 'cp-toast' + (o.error ? ' error' : ''), role: o.error ? 'alert' : null }, h('span', { text }),
    act ? h('button', { type: 'button', text: act.text, onclick: async () => { hide(); try { await act.run(); } catch (e) { fail(e); } } }) : null);
  const arm = () => { clearTimeout(toastTimer); toastTimer = setTimeout(hide, act ? 8000 : 4000); };
  line.addEventListener('focusin', () => clearTimeout(toastTimer)); line.addEventListener('focusout', arm);
  toastEl.replaceChildren(line); arm();
}
/** What went wrong, in plain words. */
function explain(e) {
  const m = String((e && e.message) || e || '');
  if ((ctx && ctx.platform.isOffline()) || /fetch|network|load failed/i.test(m)) return 'No connection, so that wasn\'t saved. Try again when you\'re back online.';
  if (e && (e.friendly || e.code === 'form')) return m;
  if (/row-level security|42501|not allowed|permission/i.test(m)) return 'You can\'t change that.';
  return 'That didn\'t work. Try again.';
}
const fail = e => { console.error(e); toast(explain(e), { error: true }); };
/** Do something that saves, say so, and offer Undo. Returns true if it worked; says why if it didn't. */
async function save(fn, text, undo) { try { await fn(); if (text) toast(text, undo ? { undo } : {}); return true; } catch (e) { fail(e); return false; } }

function paintNotice() {
  if (!noticeEl) return;
  const off = ctx.platform.isOffline(), text = off ? 'No connection. Showing what this phone has saved.' : failed ? 'Some things didn\'t load.' : '';
  if (noticeEl.dataset.text === text) return;
  noticeEl.dataset.text = text;
  noticeEl.replaceChildren(...(text ? [h('span', { text }), off ? '' : h('button', { type: 'button', text: 'Try again', onclick: () => location.reload() })] : []));
  noticeEl.hidden = !text;
}

/* ---------- starting ---------- */
function start(o) {
  const both = () => o.platform.members().filter(m => m.role !== 'kid').length > 1;
  const joined = () => Object.fromEntries(o.platform.members().filter(m => m.role !== 'kid' && m.side).map(m => [m.side, m.name]));
  o.me.bothIn = both(); o.me.names = joined();
  // One live store for every screen (coparent-core.js): ctx.store.state to read, its actions to change things. ctx.core has the date, night and money helpers.
  const store = window.CP.store(o.db, o.me, { answer: o.platform.answer, isOffline: o.platform.isOffline });
  ctx = { ...o, core: window.CP, store,
    settings: () => settings,
    /** The first name for side 'a' or 'b': the person who joined, or the name typed at setup. */
    sideName: side => { const m = o.platform.members().find(x => x.role !== 'kid' && x.side === side); return (m && m.name) || (settings.names && settings.names[side]) || 'The other parent'; },
    otherSide: o.me.side === 'b' ? 'a' : 'b',
    /** Follow a collection ('cp_kids'), document ('cp_settings/main') or query until this screen closes. fn gets [{ id, ...data }], or one or null. */
    watch(what, fn) {
      const isDoc = typeof what === 'string' && (what.split('/').length + (/^data\/users\/[^/]+\/cp_/.test(what) ? 1 : 0)) % 2 === 0;
      const ref = typeof what !== 'string' ? what : isDoc ? o.db.doc(what) : o.db.collection(what);
      const stop = ref.onSnapshot(s => { paintNotice(); fn(isDoc ? (s.exists ? { id: s.id, ...s.data() } : null) : s.docs.map(d => ({ id: d.id, ...d.data() }))); },
        e => { console.error(e); failed = true; paintNotice(); });
      stops.push(stop); return stop;
    },
    live(fn, keys) {
      const run = () => { try { fn(store.state); } catch (e) { console.error(e); } };
      run(); const stop = store.on('change', (st, ks) => { if (!keys || !ks.length || ks.some(k => keys.includes(k))) run(); });
      if (typeof stop === 'function') stops.push(stop); return stop;
    },
    /** Run fn when this screen closes. */
    onLeave: fn => { stops.push(fn); },
  };
  API.ctx = ctx;
  titleEl = h('h1', { tabindex: '-1', id: 'cp-title' });
  backEl = h('button', { type: 'button', class: 'cp-back', 'aria-label': 'Back', hidden: true, onclick: back }, icon('<path d="m15 6-6 6 6 6"/>'));
  noticeEl = h('div', { class: 'cp-notice', role: 'status', hidden: true });
  stage = h('main', { class: 'cp-main', 'aria-labelledby': 'cp-title' });
  tabsEl = h('nav', { class: 'cp-tabs', 'aria-label': 'Sections' });
  toastEl = h('div', { class: 'cp-toasts', role: 'status' });
  skyEl = h('div', { class: 'cp-sky', 'aria-hidden': 'true' }); whenEl = h('span', { class: 'cp-when' }); subEl = h('p', { class: 'cp-subtitle' });
  addEl = h('button', { type: 'button', class: 'cp-add', hidden: true, onclick: () => { const d = screens.get(route.name); if (d.add) d.add.run(ctx, route.params || {}); } }, icon('<path d="M5 12h14M12 5v14"/>'), h('span', { text: 'Add' }));
  meEl = h('button', { type: 'button', class: 'cp-account', 'aria-label': 'Home and account', onclick: () => go('account') }, API.ui ? API.ui.meFace(ctx) : icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>'));
  topEl = h('header', { class: 'cp-top' }, h('div', { class: 'cp-top-row' }, backEl, whenEl, titleEl, addEl, meEl), subEl);
  app = h('div', { class: 'cp-app', id: 'cp' }, skyEl, topEl, noticeEl, stage, tabsEl);
  document.body.append(app, toastEl);
  if (window.ResizeObserver) new ResizeObserver(() => { skyEl.style.height = topEl.offsetHeight + 58 + 'px'; }).observe(topEl);   // long titles and big text get more sky
  window.addEventListener('popstate', onPop);
  window.addEventListener('offline', paintNotice); window.addEventListener('online', () => { failed = false; paintNotice(); setTimeout(paintNotice, 3000); });
  o.platform.onMembers(info => { ctx.home.name = info.name; ctx.home.tz = info.tz; o.me.bothIn = both(); store.setMe({ bothIn: o.me.bothIn, names: o.me.names = joined() }); if (!sheets.length && !typing()) refresh(); });
  store.on('change', (st, keys) => {
    failed = Object.keys(st.errors).length > 0; paintNotice(); if (!route) return;
    if (keys.includes('settings')) { const names = JSON.stringify(settings.names); settings = st.settings || {}; if (JSON.stringify(settings.names) !== names && !sheets.length && !typing()) refresh(); }
    paintTabs(); paintTop();
  });
  setInterval(paintTop, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) paintTop(); });   // the sky follows the clock
  store.on('error', ({ where, error }) => { if (/^load /.test(where)) { failed = true; paintNotice(); } else console.warn(where, error); });
  const first = nameFromHash() || home();
  if (first !== home()) { history.replaceState({ cp: 1, name: home(), depth: 0 }, '', '#' + home()); history.pushState({ cp: 1, name: first, depth: 1 }, '', '#' + first); show(first, null, 1); }
  else { history.replaceState({ cp: 1, name: first, depth: 0 }, '', '#' + first); show(first, null, 0); }
  paintNotice();
  if (role() === 'parent' && o.platform.isNew()) Promise.race([store.ready, new Promise(r => setTimeout(r, 3000))]).then(() => API.setup());   // the names are in by then
}
const typing = () => /^(input|textarea|select)$/i.test((document.activeElement || {}).tagName || '');

/* ---------- first-time setup ----------
   Opens by itself after a co-parent home is made, until platform.setupDone(). The kids, nights and invite steps replace this
   function (CoParent.setup = () => …); until then it offers the invite, which already works. */
function setup() {
  return sheet({ title: 'Your home is ready', body: h('div', null,
    h('p', { text: `Invite ${ctx.sideName(ctx.otherSide)} now, or later from Home and account.` }), inviteBox()),
  actions: [{ text: 'Done', kind: 'main' }], onClose: () => ctx.platform.setupDone() });
}
function inviteBox() {
  const out = h('div', { role: 'status', class: 'cp-invite' }), p = ctx.platform;
  const b = h('button', { type: 'button', class: 'cp-btn', text: 'Make an invite code', onclick: async () => {
    b.disabled = true;
    try {
      const code = await p.inviteCode(), text = `Join me on Homebase for the kids' schedule. Open ${p.inviteLink(code)} or tap "Join with a code". Code: ${code}`;
      out.replaceChildren(h('div', { class: 'cp-code' }, h('strong', { text: code, 'aria-label': [...code].join(' ') }), h('span', { text: 'Works once, for 7 days' })),
        h('button', { type: 'button', class: 'cp-btn main wide', text: navigator.share ? 'Send it' : 'Copy the invite', onclick: async () => {
          try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch (e) { if (!e || e.name !== 'AbortError') fail(e); } } }));
      b.lastChild.textContent = 'Make a new code';
    } catch (e) { fail(e); }
    b.disabled = false; } });
  return h('div', null, out, b);
}

const API = { screen, go, back, refresh, paintTabs, paintTop, sheet, confirm, toast, save, fail, h, esc, icon, field, start, setup, inviteBox, ctx: null };
window.CoParent = API;

/* ---------- plain stand-ins until each screen is built. A later file with the same name replaces one. ---------- */
function rough(coll, line, more) {
  return (root, c) => {
    const box = h('div'); root.append(box);
    c.watch(coll, rows => box.replaceChildren(rows.length ? h('ul', { class: 'cp-list' }, rows.map(r => h('li', null, line(r, c), more ? more(r, c) : null))) : h('p', { text: 'Nothing here yet.' })));
  };
}
const money = c => (Number(c || 0) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
function ask(r, c) {
  if (r.status !== 'asked' || r.by === c.me.id) return null;
  const say = yes => save(() => c.platform.answer(r.id, yes), yes ? 'Agreed. The schedule is updated.' : 'You said no.');
  return h('span', null, h('button', { type: 'button', class: 'cp-btn', text: 'Yes', onclick: () => say(true) }), h('button', { type: 'button', class: 'cp-btn', text: 'No', onclick: () => say(false) }));
}
screen('kids', { title: 'Kids', who: 'parent', icon: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3 20c.5-4 2.500-6 5-6s4.500 2 5 6M14 20c.3-3 1.200-4.500 3-4.500s3 1.500 3.500 4.500"/>',
  render: rough('cp_kids', r => r.name) });
screen('schedule', { title: 'Schedule', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', render(root, c) {
  if (c.me.role !== 'kid') { root.append(h('h2', { text: 'Requests' })); rough('cp_swaps', (r, x) => `${r.kind === 'pattern' ? 'New repeating schedule' : Object.entries(r.nights || {}).map(([d, s]) => `${d}: ${x.sideName(s)}`).join(', ')} (${r.status}) `, ask)(root, c); }
  root.append(h('h2', { text: 'Changed nights' })); rough('cp_nights', (r, x) => `${r.id}: ${x.sideName(r.side)}`)(root, c);
} });
screen('messages', { title: 'Messages', who: 'parent', badge: c => c.core.unread(c.store.state), icon: '<path d="M4 5h16v11H9l-5 4z"/>', render: rough('cp_messages', (r, c) => `${(c.platform.members().find(m => m.id === r.by) || {}).name || ''}: ${r.text}`) });
screen('money', { title: 'Money', who: 'parent', icon: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', render: rough('cp_costs', (r, c) => `${r.title}: ${money(r.cents)}, paid by ${c.sideName(r.paidBy)}`) });
screen('mine', { title: 'Mine', who: 'parent', icon: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', render(root, c) {
  root.append(h('p', { text: 'Only you can see this.' })); rough(`data/users/${c.me.id}/cp_work`, r => `${r.title || 'Work'}: ${r.date}, ${r.start} to ${r.end}`)(root, c); } });
screen('me', { title: c => c.me.name || 'Me', who: 'kid', icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>', render: rough('cp_handoff', r => `Hand-off ${r.id}`) });
screen('sports', { title: 'Sports', who: 'kid', icon: '<circle cx="12" cy="12" r="9"/><path d="M5 6c4 3 4 9 0 12M19 6c-4 3-4 9 0 12"/>', render: rough('cp_events', r => `${r.date} ${r.time || ''} ${r.title}`) });

screen('account', { title: 'Home and account', tab: false, render(root, c) {
  const p = c.platform, kid = c.me.role === 'kid', alerts = h('div');
  const paintAlerts = async () => {
    const s = await p.alerts.status().catch(() => 'unsupported');
    const say = { install: 'To get alerts, add Homebase to your Home Screen first.', blocked: 'Alerts are blocked in this phone\'s settings.', unsupported: 'Alerts don\'t work here.' }[s];
    alerts.replaceChildren(say ? h('p', { text: say }) : h('button', { type: 'button', class: 'cp-btn', text: s === 'on' ? 'Turn alerts off' : 'Turn alerts on',
      onclick: () => save(() => (s === 'on' ? p.alerts.off() : p.alerts.on())).then(paintAlerts) }));
  };
  root.append(h('p', { text: c.home.name || '' }), h('h2', { text: 'Alerts on this phone' }), alerts); paintAlerts();
  if (!kid) {
    if (!p.members().some(m => m.role !== 'kid' && m.id !== c.me.id)) root.append(h('h2', { text: `Invite ${c.sideName(c.otherSide)}` }), inviteBox());
    const list = h('div'); root.append(h('h2', { text: 'Kids\' sign-ins' }), list);
    c.watch('cp_kids', kids => list.replaceChildren(...(kids.length ? kids.map(k => {
      const on = p.members().some(m => m.kidId === k.id), out = h('span', { role: 'status' });
      return h('div', null, h('p', { text: `${k.name}: ${on ? 'signed in on a phone' : 'no sign-in yet'}` }),
        h('button', { type: 'button', class: 'cp-btn', text: `Make a code for ${k.name}`, onclick: () => save(async () => { out.textContent = `Code: ${await p.makeKidCode(k.id)}. Good once, for 24 hours.`; }) }),
        on ? h('button', { type: 'button', class: 'cp-btn', text: 'Turn off', 'aria-label': `Turn off ${k.name}'s sign-in`, onclick: async () => {
          if (await confirm({ title: `Turn off ${k.name}'s sign-in?`, text: 'Their phone is signed out. You can make a new code any time.', yes: 'Turn off', danger: true })) { await save(() => p.removeKidSignin(k.id), 'Turned off'); await p.refreshHome().catch(() => {}); refresh(); } } }) : null, out);
    }) : [h('p', { text: 'Add a kid first.' })])));
  }
  root.append(h('h2', { text: 'This phone' }), h('button', { type: 'button', class: 'cp-btn', text: 'Sign out', onclick: async () => {
    if (await confirm({ title: 'Sign out?', text: kid ? 'You\'ll need a new code from a parent to get back in.' : 'You can sign in again any time.', yes: 'Sign out' })) save(() => p.signOut()); } }));
  if (!kid) root.append(h('button', { type: 'button', class: 'cp-btn danger', text: 'Leave this home', onclick: async () => {
    const alone = !p.members().some(m => m.role !== 'kid' && m.id !== c.me.id);
    if (await confirm({ title: 'Leave this home?', text: alone ? 'You\'re the only parent here, so everything in it is deleted for good.' : 'You won\'t see it anymore. It stays for the other parent.', yes: 'Leave', danger: true })) save(() => p.leave()); } }));
} });
})();
