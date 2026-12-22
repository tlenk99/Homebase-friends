/* Co-parenting: Money, "Who owes whom?". The title answers it. Shared costs by month, paybacks, and a summary to keep.
 * No money moves in the app; a payback is a note that it happened. All sums come from coparent-core.js. */
(() => {
'use strict';
const { screen, h, ui, sheet, toast, fail } = window.CoParent;
const ICON = ui.ICONS.money, $ = n => ui && window.CP.fmtMoney(n);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/** The state with the names people see everywhere else (the person who joined, or the one typed at setup). */
const named = c => ({ ...c.store.state, settings: { ...c.store.state.settings, names: { a: c.sideName('a'), b: c.sideName('b') } } });
const owes = c => c.core.balanceText(named(c));
const dayOf = (c, s) => c.core.today(new Date(s.at));
const their = (c, side) => side === c.me.side ? 'Your part' : c.sideName(side) + '’s part';
const sides = c => [c.me.side, c.otherSide];
const loaded = c => c.store.state.loaded.costs && c.store.state.loaded.settles;
const any = c => c.store.state.costs.length || c.store.state.settles.length;

/* ---------- add or change a cost ---------- */
function openCost(c, id) {
  const st = c.store.state, old = id ? st.costs.find(x => x.id === id) : null, a = c.me.side === 'a';
  if (old && old.settled) return seeCost(c, old);
  const last = [...st.costs].sort((x, y) => x.at < y.at ? 1 : -1)[0], share = old ? old.share : last ? last.share : 50;   // the split used last time
  const v = old ? { ...old } : { paidBy: c.me.side, date: c.core.today() };
  v.how = share === 50 ? 'half' : 'other'; v.mine = a ? share : 100 - share;
  const shareOf = x => { const m = x.how === 'half' ? 50 : x.mine; return m == null ? NaN : a ? m : 100 - m; };
  let undone = null;
  ui.formSheet({ title: old ? 'Change this cost' : 'Add a shared cost', saveText: old ? 'Save' : 'Add it', value: v,
    fields: [{ name: 'title', label: 'What was it for?', placeholder: 'Soccer shoes' }, { name: 'cents', label: 'How much?', type: 'money', half: true }, { name: 'date', label: 'Which day?', type: 'date', half: true },
      { name: 'paidBy', label: 'Who paid?', type: 'side' }, { name: 'how', label: 'How do you split it?', type: 'pick', options: [['half', 'Half and half'], ['other', 'Another way']] },
      { name: 'mine', label: 'Your part, in percent', type: 'number', show: x => x.how === 'other', hint: `${c.sideName(c.otherSide)} covers the rest.` }, { name: 'note', label: 'Note, if you like', type: 'long', rows: 2, max: 500 }],
    onform: f => {
      const line = h('p', { class: 'cp-parts', 'aria-live': 'polite' }), paint = () => {
        const s = shareOf(f.value), ok = f.value.cents > 0 && Number.isInteger(s) && s >= 0 && s <= 100, p = ok && c.core.split({ cents: f.value.cents, share: s });
        const t = ok ? sides(c).map(x => `${their(c, x)}: ${$(p[x])}`) : []; line.hidden = !ok; if (line.dataset.t !== t.join()) { line.dataset.t = t.join(); line.replaceChildren(...t.map((w, i) => h('span', null, h('i', { class: i ? 'other' : 'you' }), w))); } };
      f.el.querySelector('#cp-i-note').closest('.cp-field').before(line);
      ['input', 'click', 'change'].forEach(e => f.el.addEventListener(e, paint)); paint();
    },
    save: async x => {
      const doc = { title: x.title, cents: x.cents, date: x.date, paidBy: x.paidBy, share: shareOf(x), note: x.note || '' };
      try { await c.store.addCost(old ? { id, ...doc } : doc); }
      catch (e) { if (e && e.fields && e.fields.share) e.fields = { ...e.fields, mine: e.fields.share }; throw e; }
      if (old) toast('Saved', { undo: async () => { await c.store.addCost({ note: '', ...old }); toast('Changed back'); } }); else toast('Added');
    },
    remove: old ? { text: 'Delete this cost', done: 'Deleted', run: async () => { undone = c.store.state.costs.find(x => x.id === id) || old; await c.store.removeCost(id); },
      undo: async () => { const { id: gone, ...doc } = undone; await c.store.addCost(doc); toast('It’s back'); } } : null });
}
/** A settled cost can be read, not changed. */
function seeCost(c, x) {
  const p = c.core.split(x), s = c.store.state.settles.find(s => s.id === x.settled);
  sheet({ title: x.title, body: h('div', null, facts([[ui.who(x.paidBy) + ' paid', $(x.cents)], ...sides(c).map(k => [their(c, k), $(p[k])]), ['Day', c.core.fmtDay(x.date)]]),
    x.note ? h('p', { text: x.note }) : null, ui.note(`Settled${s ? ' on ' + c.core.fmtDay(dayOf(c, s)) : ''}, so it can’t be changed. If something was off, add a new cost to even it out.`, 'check')), actions: [{ text: 'Done', kind: 'main' }] });
}
const facts = rows => h('dl', { class: 'cp-facts' }, rows.map(([k, v]) => h('div', null, h('dt', { text: k }), h('dd', { text: v }))));

/* ---------- settle up ---------- */
function openSettle(c) {
  const b = c.core.balance(c.store.state.costs, c.store.state.settles); if (!b.owes) return;
  const back = b.owes === c.me.side ? `You pay ${c.sideName(b.to)}` : `${c.sideName(b.owes)} pays you`;
  ui.formSheet({ title: 'Settle up', saveText: 'Write it down', value: { cents: b.cents },
    intro: h('div', null, h('p', { text: `${owes(c)} ${back} the usual way, like cash or an app you both use. Then write it down here.` }), ui.note('No money moves in Homebase. This only keeps the record.')),
    fields: [{ name: 'cents', label: 'How much was paid back?', type: 'money', hint: 'All of it, or just a part.' }, { name: 'how', label: 'How?', type: 'pick', options: [['Cash', 'Cash'], ['Payment app', 'App'], ['Check', 'Check']] }],
    extra: () => h('p', { class: 'cp-hint', text: 'It stays in your history and can’t be changed, so check the amount.' }),
    save: async x => {
      if (x.cents == null) throw Object.assign(new Error('Type how much was paid back.'), { code: 'form', friendly: true, fields: { cents: 1 } });
      const r = await c.store.settleUp({ cents: x.cents, how: x.how || undefined });
      toast(r.warning || (r.cents === b.cents ? 'Written down. You’re all even.' : `Written down. ${$(b.cents - r.cents)} to go.`));
    } });
}

/* ---------- the lists ---------- */
function costRow(c, x) {
  const p = c.core.split(x), [me, you] = sides(c);
  return ui.row({ icon: ui.dot(x.paidBy, 42), title: x.title, onclick: () => openCost(c, x.id),
    sub: `${ui.who(x.paidBy)} paid ${c.core.fmtRange(x.date, x.date)}. Your part ${$(p[me])}, ${c.sideName(you)}’s ${$(p[you])}`,
    right: h('span', { class: 'cp-sum' }, h('b', { text: $(x.cents) }), x.settled ? h('small', { text: 'Settled' }) : null) });
}
function costs(c, box, more) {
  const st = c.store.state, months = new Map();
  if (!st.costs.length) return box.replaceChildren(ui.empty(`Add something one of you paid for the kids, like shoes or a clinic visit. Homebase works out each part.`, ui.btn('Add a shared cost', () => openCost(c), 'main', 'plus')));
  st.costs.forEach(x => { const m = c.core.monthOf(x.date); months.set(m, [...(months.get(m) || []), x]); });
  const out = []; let n = 0, hidden = 0;
  for (const [m, list] of months) { if (n >= more.n) { hidden += list.length; continue; } n += list.length; out.push(ui.section(c.core.fmtMonth(m), null, list.map(x => costRow(c, x)))); }
  if (hidden) out.push(ui.btn(`Show ${hidden} older`, () => { more.n += 40; costs(c, box, more); }, 'soft'));
  box.replaceChildren(...out);
}
function paybacks(c, box) {
  const st = c.store.state;
  if (!st.settles.length) return box.replaceChildren(ui.empty('No paybacks yet. When one of you pays the other back, tap Settle up to write it down.'));
  box.replaceChildren(...st.settles.map(s => ui.row({ icon: ui.dot(s.from, 42), title: s.from === c.me.side ? `You paid ${c.sideName(c.otherSide)} back` : `${c.sideName(s.from)} paid you back`,
    sub: [c.core.fmtDay(dayOf(c, s)), s.how].filter(Boolean).join(', '), right: $(s.cents) })));
}

/* ---------- a summary to copy or save ---------- */
function sums(c, from, to) {
  const st = c.store.state, inside = d => d >= from && d <= to, list = st.costs.filter(x => inside(x.date)).reverse(), backs = st.settles.filter(s => inside(dayOf(c, s))).reverse();
  const add = (a, f) => a.reduce((n, x) => n + f(x), 0), by = {};
  for (const k of ['a', 'b']) by[k] = { paid: add(list.filter(x => x.paidBy === k), x => x.cents), part: add(list, x => c.core.split(x)[k]), back: add(backs.filter(s => s.from === k), s => s.cents) };
  return { list, backs, by, total: add(list, x => x.cents) };
}
const lines = (c, s, name = k => ui.who(k)) => [['Shared costs', $(s.total)], ...sides(c).map(k => [`${name(k)} paid`, $(s.by[k].paid)]), ...sides(c).map(k => [name(k) === 'You' ? 'Your part' : name(k) + '’s part', $(s.by[k].part)]),
  ...sides(c).filter(k => s.by[k].back).map(k => [`${name(k)} paid back`, $(s.by[k].back)])];
const plain = c => k => c.sideName(k);
/** For anyone who reads it, so names instead of "you". */
function asText(c, from, to) {
  const s = sums(c, from, to), n = plain(c), C = c.core;
  return [`Shared costs, ${C.fmtDay(from, '1000-01-01')} to ${C.fmtDay(to, '1000-01-01')}`, '', ...lines(c, s, n).map(([k, v]) => `${k}: ${v}`), '',
    ...s.list.map(x => { const p = C.split(x); return `${x.date}  ${x.title}: ${$(x.cents)}, ${n(x.paidBy)} paid (${n('a')} ${$(p.a)}, ${n('b')} ${$(p.b)})`; }),
    ...(s.backs.length ? ['', ...s.backs.map(b => `${dayOf(c, b)}  ${n(b.from)} paid ${n(C.other(b.from))} back ${$(b.cents)}${b.how ? ', ' + b.how : ''}`)] : []),
    '', `Today: ${C.balanceText({ ...named(c), me: null })}`].join('\n');
}
function asCsv(c, from, to) {
  const s = sums(c, from, to), n = plain(c), m = x => (x / 100).toFixed(2);
  const cell = v => { let t = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };   // a cell never runs as a formula
  const rows = [['Date', 'Kind', 'What', 'Amount', 'Paid by', `${n('a')} part`, `${n('b')} part`, 'Settled', 'How', 'Note'],
    ...[...s.list.map(x => { const p = c.core.split(x); return [x.date, 'Cost', x.title, m(x.cents), n(x.paidBy), m(p.a), m(p.b), x.settled ? 'Yes' : 'No', '', x.note]; }),
      ...s.backs.map(b => [dayOf(c, b), 'Payback', `To ${n(c.core.other(b.from))}`, m(b.cents), n(b.from), '', '', '', b.how, ''])].sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)];
  return '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const t = h('textarea', { class: 'cp-probe', readonly: true, value: text }); document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast('Couldn’t copy. Try saving it as a file.', { error: true }); }
  toast('Copied');
}
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'text/csv' });
  try {
    // On a phone the share sheet has "Save to Files"; a plain download does nothing in an app opened from the Home Screen.
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] });
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { const url = URL.createObjectURL(file), a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); toast('Saved as ' + name); } catch (e) { fail(e); }
}
function summary(c, box, pick) {
  const C = c.core, year = C.today().slice(0, 4), st = c.store.state;
  const years = [...new Set([year, ...st.costs.map(x => x.date.slice(0, 4)), ...st.settles.map(s => dayOf(c, s).slice(0, 4))])].sort().reverse().slice(0, 4);
  if (!pick.which) Object.assign(pick, { which: year, from: C.addDays(C.today(), -89), to: C.today() });
  const out = h('div', { 'aria-live': 'polite' }), dates = ui.form([{ name: 'from', label: 'From', type: 'date', half: true }, { name: 'to', label: 'To', type: 'date', half: true }], { from: pick.from, to: pick.to });
  dates.el.classList.add('cp-range');
  const paint = () => {
    dates.el.hidden = pick.which !== 'dates';
    const [from, to] = pick.which === 'dates' ? [pick.from, pick.to] : [`${pick.which}-01-01`, `${pick.which}-12-31`];
    if (!from || !to || from > to) return out.replaceChildren(ui.empty(from && to ? 'The first day is after the last one.' : 'Pick both days.'));
    const s = sums(c, from, to), name = `shared-costs-${pick.which === 'dates' ? from + '-to-' + to : pick.which}.csv`;
    if (!s.list.length && !s.backs.length) return out.replaceChildren(ui.empty('Nothing on these days.'));
    out.replaceChildren(facts(lines(c, s)), h('p', { class: 'cp-hint', text: `${s.list.length === 1 ? '1 cost' : s.list.length + ' costs'}${s.backs.length ? ` and ${s.backs.length === 1 ? '1 payback' : s.backs.length + ' paybacks'}` : ''}. The copy lists each one.` }),
      h('div', { class: 'cp-btns' }, ui.btn('Copy', () => copy(asText(c, from, to)), 'main'), ui.btn('Save as a file', () => saveFile(name, asCsv(c, from, to)), 'soft')));
  };
  dates.el.addEventListener('change', () => { const v = dates.read(); pick.from = v.from; pick.to = v.to; paint(); });
  box.replaceChildren(ui.seg([...years.map(y => [y, y]), ['dates', 'Pick dates']], pick.which, v => { pick.which = v; paint(); }, 'Which costs'), dates.el, out);
  paint(); return paint;
}

let was = { at: -1e9 };                                           // a repaint of the same screen keeps its place
screen('money', { title: 'Money', who: 'parent', icon: ICON,
  add: { label: 'Add a shared cost', show: c => loaded(c), run: c => openCost(c) },
  heading: c => loaded(c) && any(c) ? owes(c).replace(/\.$/, '') : 'Money',
  sub: c => !c.me.bothIn ? `${c.sideName(c.otherSide)} sees this after joining` : loaded(c) && !any(c) ? 'Split what the kids need' : '',
  render(root, c) {
    const same = performance.now() - was.at < 200; let tab = same ? was.tab : 'costs', drawn = '', again = null;
    const more = same ? was.more : { n: 24 }, pick = same ? was.pick : {};
    const top = h('div', { class: 'cp-owed' }), tabs = h('div'), box = h('div', { class: 'cp-money' }); root.append(top, tabs, box);
    const body = () => { if (tab === 'summary') { if (drawn === 'summary') again(); else again = summary(c, box, pick); } else (tab === 'costs' ? costs : paybacks)(c, box, more); drawn = tab; };
    c.live(st => {
      if (!loaded(c)) return;
      const b = c.core.balance(st.costs, st.settles);
      top.replaceChildren(...(b.owes ? [ui.btn('Settle up', () => openSettle(c), 'main')] : []));
      if (any(c) && !tabs.firstChild) tabs.append(ui.seg([['costs', 'Costs'], ['paybacks', 'Paybacks'], ['summary', 'Summary']], tab, v => { tab = v; body(); }, 'Show'));
      body();
    }, ['costs', 'settles', 'settings']);
    c.onLeave(() => { was = { at: performance.now(), tab, more, pick }; });
  } });
})();
