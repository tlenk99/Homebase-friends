/* Co-parenting: the shared pieces every screen is made of, in the "One sky, two homes" look (docs/COPARENT-LOOK.md).
 * Everything here returns an element. User text goes in as text, never markup.
 *
 *   ui.row({ icon, tone, title, sub, right, onclick, label })   one line in a list; a button when it has onclick
 *   ui.section(title, action, ...children)                      a heading with its content; action: { text, onclick }
 *   ui.btn(text, onclick, 'main'|'soft'|'danger'|'text', icon)  ui.add(label, onclick) the + button for the top
 *   ui.seg(options, value, onchange, label)                     options: [[value, text], …]
 *   ui.face(kid, size)  ui.dot(side, size)  ui.empty(text, btn)  ui.note(text, icon)
 *   ui.key(ctx, counts)                                         the blue and orange key
 *   ui.month(ctx, 'YYYY-MM', { sideOn, marks, picked, onpick, label }) the nights calendar
 *   ui.week(ctx, from, n)                                       a small strip of nights
 *   ui.form(fields, value) → { el, read(), error(errors), set(name, value) }
 *   ui.formSheet({ title, fields, value, save, remove, saveText }) */
(() => {
'use strict';
const { h, icon, sheet, confirm, save: saving, fail } = window.CoParent;
const ICONS = {
  plus: '<path d="M5 12h14M12 5v14"/>', next: '<path d="m9 18 6-6-6-6"/>', prev: '<path d="m15 18-6-6 6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  edit: '<path d="M21.2 6.800a2.800 2.800 0 1 0-4-4L3.800 16.200a2 2 0 0 0-.5.8L2 21.400a.5.5 0 0 0 .6.6L7 20.700a2 2 0 0 0 .8-.5z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.700-1.500-1.900C18.700 10.600 16 10 16 10s-1.300-1.400-2.200-2.300c-.5-.4-1.100-.7-1.800-.7H5c-.6 0-1.100.4-1.400.9l-1.400 2.900A3.700 3.700 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  swap: '<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>', bag: '<path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 10h8M8 18h8M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6"/>',
  ball: '<path d="M11.100 7.100a16.600 16.600 0 0 1 10.900 4M12 12a12.600 12.600 0 0 1-8.700 5M16.800 13.600a16.600 16.600 0 0 1-9 7.500M20.700 17a12.800 12.800 0 0 0-8.700-5 13.300 13.300 0 0 1 0-10M6.300 3.800a16.600 16.600 0 0 0 1.900 11.500"/><circle cx="12" cy="12" r="10"/>',
  doctor: '<path d="M11 2v2M5 2v2M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
  school: '<path d="M14 22v-4a2 2 0 1 0-4 0v4M18 10l3.400 1.700a1 1 0 0 1 .6.9V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7.400a1 1 0 0 1 .6-.9L6 10M18 5v17M4 6l7.100-3.600a2 2 0 0 1 1.800 0L20 6M6 5v17"/><circle cx="12" cy="9" r="2"/>',
  star: '<path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500-5.900-3.100-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.9z"/>',
  work: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>', moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9"/>',
  plan: '<path d="M8 2v4M16 2v4M3 10h18"/><rect width="18" height="18" x="3" y="4" rx="2"/>', bill: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM14 8H8M16 12H8M13 16H8"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.500 8a2.500 2.500 0 0 1 0-5C11 3 12 8 12 8s1-5 4.500-5a2.500 2.500 0 0 1 0 5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .7-1.500l7-6a2 2 0 0 1 2.600 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>', bell: '<path d="M10.300 21a2 2 0 0 0 3.400 0M3.300 15.300A1 1 0 0 0 4 17h16a1 1 0 0 0 .7-1.700C19.400 14 18 12.500 18 8A6 6 0 0 0 6 8c0 4.500-1.400 6-2.700 7.300"/>',
  send: '<path d="m5 12 7-7 7 7M12 19V5"/>', pin: '<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>', heart: '<path d="M19 14c1.500-1.500 3-3.200 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.800 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z"/>',
  money: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', repeat: '<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
};
const KIND = { sport: ['ball', 'green'], appt: ['doctor', 'orange'], school: ['school', 'violet'], other: ['star', 'yellow'], work: ['work', 'blue'], plan: ['plan', 'pink'], bill: ['bill', 'green'], handoff: ['car', 'orange'] };
const ic = name => icon(ICONS[name] || name || '');
const ctx = () => window.CoParent.ctx;
/** 'you' (blue) or 'other' (orange) for the person looking. A kid sees home a in blue. */
const tone = side => side ? (side === (ctx().me.side || 'a') ? 'you' : 'other') : 'none';

function btn(text, onclick, kind = 'soft', iconName) { return h('button', { type: 'button', class: 'cp-btn ' + kind, onclick }, iconName ? ic(iconName) : null, h('span', { text })); }
const add = (label, onclick) => h('button', { type: 'button', class: 'cp-add', 'aria-label': label, onclick }, ic('plus'), h('span', { text: 'Add' }));
function row(o) {
  const inside = [o.icon ? h('span', { class: 'cp-ico t-' + (o.tone || 'plain') }, o.icon.nodeType ? o.icon : ic(o.icon)) : null,
    h('span', { class: 'cp-row-text' }, h('b', { text: o.title }), o.sub ? h('span', { class: 'cp-sub', text: o.sub }) : null)];
  const right = o.right == null ? null : o.right.nodeType ? o.right : h('span', { class: 'cp-amt', text: o.right });
  if (!o.onclick) return h('div', { class: 'cp-row' }, inside, right);
  // a button of its own on the right can't sit inside another button
  const own = right && right.matches && (right.matches('button,a,input,label') || right.querySelector('button,a,input'));
  const main = h('button', { type: 'button', class: 'cp-row-btn', 'aria-label': o.label || null, onclick: o.onclick }, inside, own ? null : right || h('span', { class: 'cp-next' }, ic('next')));
  return own ? h('div', { class: 'cp-row own' }, main, right) : h('div', { class: 'cp-row tap' }, main);
}
const section = (title, action, ...kids) => h('section', { class: 'cp-sec' }, h('div', { class: 'cp-sec-head' }, h('h2', { text: title }),
  action ? h('button', { type: 'button', class: 'cp-link', 'aria-label': action.label || null, text: action.text, onclick: action.onclick }) : null), kids);
function seg(options, value, onchange, label) {
  const box = h('div', { class: 'cp-seg', role: 'group', 'aria-label': label || null });
  const paint = v => box.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v)));
  options.forEach(([v, text]) => box.append(h('button', { type: 'button', text, onclick: () => { paint(v); onchange(v); } })));
  paint(value); return box;
}
function face(kid, size = 44) {
  const e = h('span', { class: 'cp-face', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px`, 'aria-hidden': 'true' }, ((kid && kid.name) || '?').trim().charAt(0).toUpperCase());
  const n = [...String((kid && kid.id) || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 4; e.classList.add('f' + n);
  if (kid && kid.photo) ctx().platform.photoLink(kid.photo).then(u => { if (u) e.replaceChildren(h('img', { src: u, alt: '' })); }).catch(() => {});
  return e;
}
const dot = (side, size = 30) => h('span', { class: 'cp-dot ' + tone(side), style: `width:${size}px;height:${size}px;font-size:${Math.round(size * .45)}px`, 'aria-hidden': 'true', text: (ctx().sideName(side) || '?').charAt(0).toUpperCase() });
/** My own round picture for the top corner. */
const meFace = c => face(c.store.state.kids.find(k => c.me.role === 'kid' && k.id === c.me.kidId) || { id: c.me.id, name: c.me.name, photo: ((c.platform.members().find(m => m.id === c.me.id)) || {}).photo }, 38);
const empty = (text, button) => h('div', { class: 'cp-empty' }, h('p', { text }), button || null);
const note = (text, iconName = 'info') => h('p', { class: 'cp-note' }, ic(iconName), h('span', { text }));
const who = side => side === ctx().me.side ? 'You' : ctx().sideName(side);
function key(c, counts) {
  const mine = c.me.side || 'a', other = mine === 'a' ? 'b' : 'a', n = s => counts ? `, ${counts[s] === 1 ? '1 night' : counts[s] + ' nights'}` : '';
  return h('div', { class: 'cp-key' }, [mine, other].map(s => h('span', null, h('i', { class: tone(s) }), (s === c.me.side ? 'With you' : c.sideName(s)) + n(s))));
}
const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** marks: { date: [kind, …] }; sideOn(date) overrides who has a night (a preview); picked: Set of dates. */
function month(c, ym, o = {}) {
  const C = c.core, first = C.monthStart(ym), last = C.monthEnd(ym), today = C.today(), lead = (C.weekday(first) + 6) % 7;
  const from = C.addDays(first, -lead), weeks = Math.ceil((lead + C.daysBetween(first, last) + 1) / 7), on = o.sideOn || (d => C.sideOn(c.store.state, d));
  const g = h('div', { class: 'cp-month', role: 'group', 'aria-label': o.label || C.fmtMonth(ym) }, DOW.map(d => h('span', { class: 'cp-dow', 'aria-hidden': 'true', text: d[0] })));
  for (let i = 0; i < weeks * 7; i++) {
    const d = C.addDays(from, i), out = d < first || d > last;
    if (out) { g.append(h('span', { class: 'cp-day out' })); continue; }
    const s = on(d), L = i % 7 === 0 || d === first || on(C.addDays(d, -1)) !== s, R = i % 7 === 6 || d === last || on(C.addDays(d, 1)) !== s, mk = (o.marks && o.marks[d]) || [];
    const cls = `cp-day ${tone(s)}${L ? ' l' : ''}${R ? ' r' : ''}${d === today ? ' today' : ''}${o.picked && o.picked.has(d) ? ' picked' : ''}`;
    const said = `${C.fmtDay(d)}, ${s ? (s === c.me.side ? 'with you' : 'with ' + c.sideName(s)) : 'not set'}${mk.length ? `, ${mk.length} planned` : ''}`;
    const inner = [h('b', { text: String(+d.slice(8)) }), h('span', { class: 'cp-marks' }, mk.slice(0, 2).map(k => ic((KIND[k] || KIND.other)[0])), mk.length > 2 ? h('i', { text: '+' + (mk.length - 2) }) : null)];
    g.append(o.onpick ? h('button', { type: 'button', class: cls, 'aria-label': said, 'aria-pressed': o.picked ? String(o.picked.has(d)) : null, 'aria-current': d === today ? 'date' : null, onclick: () => o.onpick(d) }, inner)
      : h('span', { class: cls, role: 'img', 'aria-label': said }, inner));
  }
  return g;
}
function week(c, from, n = 7) {
  const C = c.core, st = c.store.state, today = C.today();
  return h('div', { class: 'cp-week', style: `grid-template-columns:repeat(${n},1fr)` }, Array.from({ length: n }, (_, i) => { const d = C.addDays(from, i), s = C.sideOn(st, d);
    const L = !i || C.sideOn(st, C.addDays(d, -1)) !== s, R = i === n - 1 || C.sideOn(st, C.addDays(d, 1)) !== s;
    return h('span', { class: `cp-day ${tone(s)}${L ? ' l' : ''}${R ? ' r' : ''}${d === today ? ' today' : ''}`, role: 'img', 'aria-label': `${C.fmtDay(d)}, ${s ? 'with ' + (s === c.me.side ? 'you' : c.sideName(s)) : 'not set'}` },
      h('i', { text: DOW[(C.weekday(d) + 6) % 7][0] }), h('b', { text: String(+d.slice(8)) })); }));
}

/* ---------- forms ----------
   fields: [{ name, label, type, hint, options, placeholder, show(value), required, max }]
   types: text, long, date, time, money (cents), number, pick (options as pills), select, days (0-6), toggle, list (one per line), kid, side */
function form(fields, value = {}) {
  const v = { ...value }, parts = new Map(), el = h('div', { class: 'cp-form' }), errEl = h('p', { class: 'cp-form-error', role: 'alert', hidden: true });
  const look = () => fields.forEach(f => { const p = parts.get(f.name); if (p && f.show) p.wrap.hidden = !f.show(v); });
  const set = (n, x) => { v[n] = x; look(); };
  for (const f of fields) {
    let input, wrap, get = () => v[f.name];
    const id = 'cp-i-' + f.name, group = (inner) => h('div', { class: 'cp-field', role: 'group', 'aria-labelledby': id + '-l' }, h('span', { class: 'cp-lab', id: id + '-l', text: f.label }), inner, f.hint ? h('p', { class: 'cp-hint', text: f.hint }) : null);
    const c = ctx();
    const options = f.type === 'kid' ? kidList(c).map(k => [k.id, k.name]) : f.type === 'side' ? [[c.me.side || 'a', c.me.side ? 'You' : c.sideName('a')], [c.otherSide, c.sideName(c.otherSide)], ...(f.none ? [[null, f.none]] : [])] : f.options;
    if (f.type === 'pick' || f.type === 'kid' || f.type === 'side') { if (f.type === 'kid' && v[f.name] == null && options.length === 1) v[f.name] = options[0][0]; wrap = group(seg(options, v[f.name] === undefined && f.none ? null : v[f.name], x => { set(f.name, x); if (f.onset) f.onset(x, api); }, f.label)); }
    else if (f.type === 'days') {
      if (!Array.isArray(v[f.name])) v[f.name] = [];
      wrap = group(h('div', { class: 'cp-days' }, [1, 2, 3, 4, 5, 6, 0].map(d => { const b = h('button', { type: 'button', 'aria-label': DOW[(d + 6) % 7], 'aria-pressed': String(v[f.name].includes(d)), text: DOW[(d + 6) % 7][0], onclick: () => { const on = !v[f.name].includes(d); set(f.name, on ? [...v[f.name], d].sort() : v[f.name].filter(x => x !== d)); b.setAttribute('aria-pressed', String(on)); } }); return b; })));
    } else if (f.type === 'toggle') { input = h('input', { type: 'checkbox', id, checked: !!v[f.name], onchange: e => set(f.name, e.target.checked) }); wrap = h('div', { class: 'cp-field' }, h('label', { class: 'cp-switch' }, h('span', null, h('b', { text: f.label }), f.hint ? h('small', { text: f.hint }) : null), input, h('i', { 'aria-hidden': 'true' }))); }
    else {
      const start = f.type === 'money' ? (v[f.name] == null ? '' : (v[f.name] / 100).toFixed(2).replace(/\.00$/, '')) : f.type === 'list' ? (v[f.name] || []).join('\n') : v[f.name] == null ? '' : v[f.name];
      if (f.type === 'select') { input = h('select', { id }, options.map(([x, t]) => h('option', { value: x == null ? '' : x, text: t }))); input.value = start; }
      else if (f.type === 'long' || f.type === 'list') input = h('textarea', { id, rows: f.rows || 3, maxlength: f.max || 1000, placeholder: f.placeholder || null, value: start });
      else input = h('input', { id, type: { date: 'date', time: 'time', number: 'number' }[f.type] || 'text', inputmode: f.type === 'money' ? 'decimal' : f.type === 'number' ? 'numeric' : null, maxlength: f.max || (f.type === 'text' || !f.type ? 120 : null), placeholder: f.placeholder || (f.type === 'money' ? '0.00' : null), autocomplete: 'off', autocapitalize: f.type === 'money' ? null : 'sentences', value: start });
      const read = () => f.type === 'money' ? (input.value.trim() === '' ? null : ctx().core.toCents(input.value)) : f.type === 'number' ? (input.value === '' ? null : +input.value) : f.type === 'list' ? input.value.split('\n').map(s => s.trim()).filter(Boolean) : input.value.trim() === '' ? null : input.value.trim();
      input.addEventListener('input', () => set(f.name, read())); input.addEventListener('change', () => { set(f.name, read()); if (f.onset) f.onset(v[f.name], api); }); get = read;
      wrap = window.CoParent.field(f.label, input, f.hint); if (f.half) wrap.classList.add('half');
    }
    parts.set(f.name, { wrap, input, get }); el.append(wrap);
  }
  el.append(errEl); look();
  const api = { el, value: v,
    read: () => { for (const f of fields) { const p = parts.get(f.name); if (p.input && f.type !== 'toggle') v[f.name] = p.get(); } return { ...v }; },
    set: (n, x) => { const p = parts.get(n); if (p && p.input) { p.input.value = x == null ? '' : x; } set(n, x); },
    /** e: an error from the store ({ message, fields: { name: text } }) or a string */
    error: e => { el.querySelectorAll('.cp-bad').forEach(x => x.classList.remove('cp-bad')); const by = (e && e.fields) || {}; let firstBad = null;
      for (const n of Object.keys(by)) { const p = parts.get(n); if (p) { p.wrap.classList.add('cp-bad'); firstBad = firstBad || p.input; } }
      const text = typeof e === 'string' ? e : (e && e.message) || ''; errEl.textContent = text; errEl.hidden = !text; if (text) errEl.scrollIntoView({ block: 'nearest' }); if (firstBad) firstBad.focus({ preventScroll: true }); } };
  return api;
}
const kidList = c => c.store.state.kids;
/** save(values) may throw: the reason shows in the sheet and it stays open. remove: { text, ask, run } */
function formSheet(o) {
  let f;
  return sheet({ title: o.title, body: s => { f = form(o.fields, o.value); if (o.onform) o.onform(f, s); return h('div', null, o.intro || null, f.el, o.extra ? o.extra(f, s) : null,
    o.remove ? h('button', { type: 'button', class: 'cp-btn text-danger', onclick: async () => { if (!o.remove.ask || await confirm({ title: o.remove.ask, text: o.remove.more, yes: o.remove.yes || 'Delete', danger: true })) { if (await saving(o.remove.run, o.remove.done || 'Deleted', o.remove.undo)) s.close('removed'); } } }, ic('trash'), h('span', { text: o.remove.text || 'Delete' })) : null); },
  actions: [{ text: o.saveText || 'Save', kind: 'main', run: async () => { f.error(''); try { const r = await o.save(f.read()); return r === false ? false : 'saved'; } catch (e) { if (e && (e.friendly || e.code === 'form')) { f.error(e); return false; } fail(e); return false; } } }] });
}
/** Which picture: the time of day, whose windows are lit, and the car on a hand-off day. */
function scene(c, when) {
  const n = new Date(), hr = n.getHours() + n.getMinutes() / 60, t = when || (hr >= 5 && hr < 10 ? 'morning' : hr >= 10 && hr < 16.5 ? 'day' : hr >= 16.5 && hr < 20.5 ? 'evening' : 'night');
  const st = c.store.state, d = c.core.today(), side = c.core.sideAt(st, d, c.core.nowTime()), car = !!c.core.handoffOn(st, d);
  return `coparent-art/${t}-${!side || tone(side) === 'you' ? 'here' : 'there'}${car ? '-car' : ''}.webp`;
}
window.CoParent.ui = { ICONS, KIND, ic, tone, btn, add, row, section, seg, face, meFace, dot, empty, note, who, key, month, week, form, formSheet, scene, kids: kidList };
})();
