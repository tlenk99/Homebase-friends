/* Co-parenting: getting started, and the Home and account page.
 *
 *   CoParent.setup()   opens the first-time questions (or picks up where they were left): the parent who starts the home, a shorter
 *                      one for the parent who joins, and one screen for a kid. Each question is its own step of the `setup` page, so
 *                      the phone's Back goes to the question before. Everything is saved as it is answered.
 * `data/users/<id>/cp_setup/main` { done, at } remembers that this person has been through it, on any phone. */
(() => {
'use strict';
const CP = window.CoParent, { screen, h, go, back, refresh, sheet, confirm, toast, save, fail, ui, icon } = CP;
const C = window.CP;
const SHARE = '<path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>', MENU = '<path d="M5 7h14M5 12h14M5 17h9"/>', OUT = '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>';
const HELP = '<circle cx="12" cy="12" r="10"/><path d="M9.100 9a3 3 0 0 1 5.800 1c0 2-3 2.500-3 4M12 17.500h.01"/>', TALK = '<path d="M4 5h16v11H9l-5 4z"/>';
const isKid = c => c.me.role === 'kid';
const theirName = c => c.sideName(c.otherSide);
const kidNames = c => C.listWords(ui.kids(c).map(k => k.name));
const wrong = message => Object.assign(new Error(message), { code: 'form', friendly: true });

/* ---------- small pieces ---------- */
/** What this phone remembers while setup is unfinished: { step, kind, draft }. Gone when it is done. */
const KEY = () => 'hbf-cp-setup-' + CP.ctx.me.id;
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY()) || '{}') || {}; } catch (e) { return {}; } };
const keep = x => { try { if (x) localStorage.setItem(KEY(), JSON.stringify({ ...kept(), ...x })); else localStorage.removeItem(KEY()); } catch (e) { /* fine */ } };

/** A button that opens the phone's photo picker. */
function photoButton(text, onfile) {
  const input = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = input.files[0]; input.value = ''; if (f) onfile(f); } });
  return h('span', null, input, ui.btn(text, () => input.click()));
}
/** A picture file, cut square and small, as a JPEG. */
function square(file, size = 640) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image(), bad = () => { URL.revokeObjectURL(url); no(wrong('That picture couldn’t be opened. Try another one.')); };
    img.onerror = bad;
    img.onload = () => { const s = Math.min(img.naturalWidth, img.naturalHeight), n = Math.min(size, s), k = document.createElement('canvas'); k.width = k.height = n;
      k.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, n, n);
      k.toBlob(b => { if (!b) return bad(); URL.revokeObjectURL(url); ok(b); }, 'image/jpeg', .86); };
    img.src = url;
  });
}
/** The picture part of a form: shows it, changes it. get(): undefined (untouched), null (taken off) or a file. */
function photoField(who, had) {
  let file; const spot = h('span'), off = ui.btn('Remove photo', () => { file = null; paint(); }, 'text');
  const pick = photoButton('Choose a photo', async f => { try { file = await square(f); paint(); } catch (e) { fail(e); } });
  const paint = () => { const f = ui.face({ ...who, photo: file === undefined ? had : null }, 64);
    if (file) { const u = URL.createObjectURL(file); f.replaceChildren(h('img', { src: u, alt: '', onload: () => URL.revokeObjectURL(u) })); }
    spot.replaceChildren(f); off.hidden = !(file || (file === undefined && had)); };
  paint();
  return { el: h('div', { class: 'cp-photo' }, spot, h('div', { class: 'cp-photo-do' }, pick, off)), get: () => file };
}
/** One on/off line. onchange may fail: it flips back. */
function toggle(title, hint, on, onchange) {
  const input = h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: async () => { input.disabled = true; if (!await onchange(input.checked)) input.checked = !input.checked; input.disabled = false; } });
  return h('label', { class: 'cp-switch cp-set-switch' }, h('span', null, h('b', { text: title }), hint ? h('small', { text: hint }) : null), input, h('i', { 'aria-hidden': 'true' }));
}
const say = (title, ...lines) => h('div', { class: 'cp-say' }, h('h3', { text: title }), lines.map(t => h('p', { text: t })));
const codeBox = (code, line) => h('div', { class: 'cp-code' }, h('strong', { text: code, 'aria-label': [...code].join(' ') }), h('span', { text: line }));
async function copy(text, said = 'Copied') { try { await navigator.clipboard.writeText(text); toast(said); } catch (e) { fail(wrong('This phone wouldn’t copy it. Press and hold the code to copy it yourself.')); } }
/** Send words with the phone's share sheet, or copy them where there is none. Straight from a tap. */
async function send(text) { if (!navigator.share) return copy(text); try { await navigator.share({ text }); } catch (e) { if (!e || e.name !== 'AbortError') copy(text); } }

/* ---------- alerts ---------- */
const onApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function alertStatus(c) {
  if (!c.platform.demo && onApple() && !c.platform.isStandalone()) return 'install';
  return c.platform.alerts.status().catch(() => 'unsupported');
}
/** The same steps, in the same words, as the sign-up screen (platform.js). */
function homeScreenSteps(c) {
  const b = text => h('b', { text }), other = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(navigator.userAgent), share = () => icon(SHARE);
  const steps = other
    ? [['Copy this page’s address and open it in ', b('Safari')], ['Tap ', b('Share'), ' ', share(), ', then ', b('Add to Home Screen')]]
    : [['Tap ', icon(MENU), ' (three lines) or ', b('•••'), ' in Safari’s address bar, then ', b('Share'), ' ', share(), ' (older iPhones: just tap Share)'], ['Scroll down, tap ', b('Add to Home Screen')]];
  return h('div', null, h('p', { text: 'On an iPhone or iPad, alerts only work from your Home Screen.' }),
    h('ol', { class: 'cp-steps' }, [...steps, ['Tap ', b('Add'), ', then open Homebase from your Home Screen']].map(s => h('li', null, h('span', null, s)))),
    h('p', { text: isKid(c) ? 'It signs in on its own there, so ask a parent for one more code first.' : 'It signs in on its own there, with the same email and password. Then turn alerts on.' }));
}
/** On or off for this phone, or what to do first. onstatus(status) runs each time it is known. */
function alertsBox(c, onstatus) {
  const box = h('div'), p = c.platform.alerts;
  const paint = async () => {
    const s = await alertStatus(c);
    const turn = on => (on ? p.on() : p.off()).catch(e => { const m = String((e && e.message) || '');
      throw m === 'blocked' ? wrong('Alerts are blocked for Homebase in this phone’s settings.') : m === 'dismissed' ? wrong('Alerts are still off. Tap again and choose Allow.') : /ready yet/.test(m) ? wrong(m) : e; });
    if (s === 'on') box.replaceChildren(ui.row({ icon: 'bell', tone: 'green', title: 'Alerts are on', sub: 'On this phone', right: ui.btn('Turn off', async () => { await save(() => turn(false), 'Alerts are off on this phone'); paint(); }) }),
      ui.btn('Send a test alert', () => save(() => p.test(), 'Sent. It should show up in a moment.'), 'text'));
    else if (s === 'off') box.replaceChildren(ui.row({ icon: 'bell', tone: 'violet', title: 'Alerts are off', sub: 'On this phone', right: ui.btn('Turn on', async () => { await save(() => turn(true), 'Alerts are on'); paint(); }, 'main') }));
    else if (s === 'install') box.replaceChildren(homeScreenSteps(c));
    else box.replaceChildren(ui.note(s === 'blocked' ? 'Alerts are blocked for Homebase. Open this phone’s settings, find Homebase, and allow notifications.'
      : c.platform.demo ? 'This is the demo, so there are no real alerts.' : 'This browser can’t show alerts. Try Homebase on your phone.', 'bell'));
    if (onstatus) onstatus(s);
  };
  paint();
  const again = () => { if (!document.hidden && box.isConnected) paint(); };   // back from the phone's settings
  document.addEventListener('visibilitychange', again); c.onLeave(() => document.removeEventListener('visibilitychange', again));
  return box;
}
// What the alert service sends (supabase/functions/notify): a kid only ever gets events that are theirs.
const ALERTS = [['cpMessage', 'New messages', 'The words themselves are never in the alert'], ['cpSwap', 'Schedule requests', 'When one is sent or answered'],
  ['cpEvent', 'New sports and appointments', 'When someone else adds one'], ['cpHandoff', 'Hand-off tomorrow', 'A reminder at 6 the evening before']];
function alertSwitches(c) {
  const box = h('div'), ref = c.db.doc('alertprefs/' + c.me.id); let now = null, drawn = '';
  c.watch('alertprefs/' + c.me.id, row => { now = row;
    const list = ALERTS.filter(a => !isKid(c) || a[0] === 'cpEvent'), look = JSON.stringify(list.map(([k]) => !row || row[k] !== false));
    if (look === drawn) return; drawn = look;
    const had = [...box.querySelectorAll('input')].indexOf(document.activeElement);
    box.replaceChildren(...list.map(([k, title, hint]) => toggle(title, isKid(c) ? 'When a parent adds one for you' : hint, !row || row[k] !== false, on => save(() => (now ? ref.update({ [k]: on }) : ref.set({ [k]: on }))))));
    if (had >= 0) box.querySelectorAll('input')[had].focus({ preventScroll: true }); });
  return box;
}

/* ---------- inviting the other parent ---------- */
const INVITE = () => 'hbf-cp-invite-' + CP.ctx.me.id;
function invited() { try { const x = JSON.parse(localStorage.getItem(INVITE()) || 'null'); return x && Date.now() - x.at < 7 * 864e5 ? x : null; } catch (e) { return null; } }
function invitePanel(c) {
  const box = h('div', { 'aria-live': 'polite' }), p = c.platform, name = theirName(c);
  const make = b => save(async () => { b.disabled = true; try { const code = await p.inviteCode(); try { localStorage.setItem(INVITE(), JSON.stringify({ code, at: Date.now() })); } catch (e) { /* fine */ } paint({ code, at: Date.now() }); } finally { b.disabled = false; } });
  const paint = x => {
    if (!x) { const b = ui.btn(`Make a code for ${name}`, () => make(b), 'main wide'); box.replaceChildren(b, h('p', { class: 'cp-hint cp-under', text: 'Sent one before? A new code replaces it.' })); return; }
    const link = p.inviteLink(x.code), text = `Join me on Homebase for the kids’ schedule. Open ${link} and tap “Join with a code”. Code: ${x.code}`, last = C.fmtDay(C.today(new Date(x.at + 6 * 864e5)));
    const b = ui.btn('Make a new code', () => make(b), 'text');
    box.replaceChildren(codeBox(x.code, `Works once, through ${last}`),
      h('div', { class: 'cp-btns' }, h('a', { class: 'cp-btn main', href: 'sms:' + (onApple() ? '&' : '?') + 'body=' + encodeURIComponent(text) }, 'Text it'), ui.btn(navigator.share ? 'Share it' : 'Copy the message', () => send(text)), ui.btn('Copy the link', () => copy(link, 'Link copied')), b));
  };
  paint(invited()); return box;
}
const seeBoth = () => say('You both see', 'The schedule, sports and appointments, hand-offs, messages, shared costs, and the kids’ info.');
const seeMine = () => say('Only you see', 'Your Mine tab: your work hours, your plans and your bills.');
function inviteSheet(c) {
  sheet({ title: `Invite ${theirName(c)}`, body: h('div', { class: 'cp-says' }, invitePanel(c), seeBoth(), seeMine(), ui.note('It works for you alone too. They can join any time, or never.', 'heart'),
    ui.btn(`Change the name “${theirName(c)}”`, () => ui.formSheet({ title: 'The other parent’s name', fields: [{ name: 'name', label: 'First name', max: 40, hint: 'Once they join, their own name shows.' }], value: { name: theirName(c) },
      save: async v => { if (!v.name) throw wrong('Add their first name.'); await c.store.saveSettings({ names: { [c.otherSide]: v.name } }); CP.toast('Saved'); } }).done.then(r => { if (r === 'saved') refresh(); }), 'text')) });
}

/* ---------- a kid's own sign-in ---------- */
const codes = {};   // made since the app was opened; the database only keeps a scrambled copy
const signedIn = (c, kid) => c.platform.members().some(m => m.kidId === kid.id);
function kidSheet(c, kid) {
  const p = c.platform, had = signedIn(c, kid), box = h('div', { 'aria-live': 'polite' });
  const make = b => save(async () => { b.disabled = true; try { codes[kid.id] = { code: await p.makeKidCode(kid.id), at: Date.now() }; paint(); } finally { b.disabled = false; } });
  const paint = () => {
    const x = codes[kid.id], fresh = x && Date.now() - x.at < 864e5 && !(signedIn(c, kid) && !had);
    if (!fresh) { const b = ui.btn('Make a code', () => make(b), 'main wide'); box.replaceChildren(had ? h('p', { text: `${kid.name} is signed in. A new phone or tablet needs a new code.` }) : null, b); if (!had) box.firstChild.nodeType === 3 && box.firstChild.remove(); return; }
    const at = location.host + location.pathname.replace(/index\.html$/, ''), b = ui.btn('Make a new code', () => make(b), 'text');
    box.replaceChildren(codeBox(x.code, 'Works once, for 24 hours'),
      h('ol', { class: 'cp-steps' }, [`On ${kid.name}’s phone or tablet, open ${at}`, 'Tap “I’m a kid with a code”', 'Type the code'].map(t => h('li', null, h('span', { text: t })))),
      h('div', { class: 'cp-btns' }, ui.btn(navigator.share ? 'Send it' : 'Copy it', () => send(`Your Homebase code: ${x.code}. Open ${location.origin + location.pathname} and tap “I’m a kid with a code”. It works once, for 24 hours.`)), b));
  };
  paint();
  const s = sheet({ title: `${kid.name}’s sign-in`, body: h('div', { class: 'cp-says' }, box,
    say(`${kid.name} can`, 'See whose night it is and what’s coming up, add their own sports and appointments, and tick off the hand-off bag.'),
    say(`${kid.name} never sees`, 'Messages, schedule requests, money, gift ideas, or either parent’s Mine tab.'),
    had ? ui.btn('Turn off this sign-in', async () => { if (await confirm({ title: `Turn off ${kid.name}’s sign-in?`, text: `Their phone is signed out. What they added stays. You can make a new code any time.`, yes: 'Turn off', danger: true })
      && await save(() => p.removeKidSignin(kid.id), `${kid.name}’s sign-in is off`)) { delete codes[kid.id]; await p.refreshHome().catch(() => {}); s.close('off'); } }, 'text-danger') : null) });
  s.done.then(refresh); return s;
}
const signinRow = (c, kid) => { const on = signedIn(c, kid); return ui.row({ icon: ui.face(kid, 42), title: kid.name, sub: on ? 'Signed in on their own' : 'No sign-in yet', onclick: () => kidSheet(c, kid), label: `${kid.name}’s sign-in, ${on ? 'on' : 'off'}` }); };

/* ---------- the kids ---------- */
const kidSub = k => { const a = k.birthday ? C.age(k.birthday, C.today()) : null; return [a == null ? '' : a < 1 ? 'Under 1' : a === 1 ? '1 year old' : a + ' years old', k.grade].filter(Boolean).join(', '); };
const KID_FIELDS = [{ name: 'name', label: 'First name', max: 40 }, { name: 'birthday', label: 'Birthday (optional)', type: 'date' }];
async function saveKid(c, v, photo) {   // the photo goes up first, so a kid is never half saved
  if (!v.name) throw wrong('Add their first name.');
  const out = { ...v }, was = v.id && ui.kids(c).find(k => k.id === v.id); let up = null;
  if (photo) up = out.photo = await c.platform.photoUpload('kids', photo); else if (photo === null) out.photo = null;
  let id; try { id = await c.store.saveKid(out); } catch (e) { if (up) c.platform.photoRemove(up).catch(() => {}); throw e; }
  if (photo !== undefined && was && was.photo) c.platform.photoRemove(was.photo).catch(() => {});
  return id;
}
function kidForm(c, kid) {
  const pic = photoField(kid || { id: 'new', name: '' }, kid && kid.photo);
  ui.formSheet({ title: kid ? kid.name : 'Add a child', fields: KID_FIELDS, value: kid ? { name: kid.name, birthday: kid.birthday } : {}, extra: () => pic.el,
    save: v => saveKid(c, { ...(kid ? { id: kid.id } : {}), ...v }, pic.get()),
    remove: kid ? { text: `Remove ${kid.name}`, ask: `Remove ${kid.name}?`, more: 'Their info is deleted, and their own sign-in stops working.', yes: 'Remove', done: 'Removed', run: () => c.store.removeKid(kid.id) } : null }).done.then(r => { if (r) refresh(); });
}

/* ---------- the questions ---------- */
/* Each step: heading(c), sub(c), big (more of the picture), next (the button's words), render(root, c) → what Next does first (may return false to stay). */
const setPattern = async (c, pattern) => { const r = await c.store.setPattern(pattern); if (r && r.asked) toast(`Sent to ${theirName(c)} to say yes`); };
const hasPattern = c => !!(c.store.state.settings && c.store.state.settings.pattern);
const STEPS = {
  kids: { heading: () => 'Who are you raising together?', sub: () => 'Add each child. A first name is enough.', render(root, c) {
    const list = h('div'), adding = h('div'); let f = null, pic = null, busy = null; root.append(list, adding);
    const filled = () => f && (f.read().name || f.value.birthday || pic.get());
    const add = () => (busy = busy || (async () => { f.error(''); try { await saveKid(c, f.read(), pic.get()); keep({ draft: null }); return true; }
      catch (e) { if (e && (e.friendly || e.code === 'form')) f.error(e); else fail(e); return false; } finally { busy = null; } })());
    const more = h('div'), open = focus => { f = ui.form(KID_FIELDS, kept().draft || {}); pic = photoField({ id: 'new', name: '' }, null);
      f.el.addEventListener('input', () => keep({ draft: f.read() }));   // closing the app keeps what was typed
      f.el.addEventListener('change', () => keep({ draft: f.read() }));
      adding.replaceChildren(h('div', { class: 'cp-newkid' }, f.el, pic.el)); paintMore(); if (focus) f.el.querySelector('input').focus(); };
    const paintMore = () => { const n = ui.kids(c).length; more.replaceChildren(...(n >= 6 && !f ? [h('p', { class: 'cp-hint', text: 'That’s six, the most a home can have.' })]
      : [ui.row({ icon: 'plus', title: f ? 'Add another child' : 'Add a child', onclick: async () => { if (f && !filled()) { f.error('Add this child’s first name first.'); f.el.querySelector('input').focus(); return; } if (!f || await add()) { if (ui.kids(c).length < 6) open(true); else { f = null; adding.replaceChildren(); paintMore(); } } } })])); };
    root.append(more);
    let first = true;
    c.live(st => { const kids = ui.kids(c); list.replaceChildren(...kids.map(k => ui.row({ icon: ui.face(k, 48), title: k.name, sub: kidSub(k), right: h('span', { class: 'cp-next' }, ui.ic('edit')), label: `Change ${k.name}`, onclick: () => kidForm(c, k) })));
      if (first && st.loaded.kids) { first = false; if (!kids.length || kept().draft) open(); } paintMore(); }, ['kids']);
    return async () => !filled() || add();
  } },
  nights: { heading: c => `When ${ui.kids(c).length === 1 ? `is ${kidNames(c)}` : 'are they'} with you?`, sub: () => 'Pick the closest fit. It fills in the whole year.', render(root, c) {
    const was = (c.store.state.settings || {}).pattern || null; let now = null;
    if (c.me.bothIn) root.append(ui.note(`${theirName(c)} is here too, so a change waits for their yes.`));
    const pick = patternPicker(c, was, p => { now = p; });
    root.append(pick, ui.row({ icon: 'edit', title: 'I’ll put nights in myself', sub: 'Tap days on a calendar instead', onclick: () => go('nights') }));
    return async () => { if (!now || JSON.stringify(now) === JSON.stringify(was)) return true;
      const r = C.check('pattern', now); if (!r.ok) { toast(r.error, { error: true }); return false; }
      return save(() => setPattern(c, now)); };
  } },
  handoff: { heading: () => 'Your usual hand-off', sub: () => 'A time and place. Any day can be different.', render: (root, c) => handoffForm(root, c) },
  invite: { heading: c => `Invite ${theirName(c)}`, sub: () => 'So you both look at the same plan.', render(root, c) {
    if (c.me.bothIn) { root.append(ui.row({ icon: ui.dot(c.otherSide, 42), title: `${theirName(c)} is here`, sub: 'You both see the same plan now' })); return null; }
    root.append(h('div', { class: 'cp-says' }, invitePanel(c), seeBoth(), seeMine(), ui.note(`It works for you alone too. ${theirName(c)} can join any time, or never.`, 'heart'))); return null;
  } },
  signin: { heading: c => `${ui.kids(c).length === 1 ? `Does ${kidNames(c)}` : 'Do the kids'} have a phone or tablet?`, sub: () => 'They can have their own sign-in, with no email.', render(root, c) {
    root.append(h('p', { text: 'You make a code and they type it in once. They can add their own sports and appointments, and never see messages or money.' }), h('div', null, ui.kids(c).map(k => signinRow(c, k)))); return null;
  } },
  alerts: { heading: () => 'Want a heads-up?', sub: () => 'For messages, requests and hand-offs.', render(root, c) {
    root.append(alertsBox(c), h('p', { class: 'cp-hint cp-under', text: 'You can pick which alerts you get in Home and account.' })); return null;
  } },
  done: { big: true, next: 'See the kids', noskip: true, heading: () => 'You’re set', sub: c => { const k = ui.kids(c), s = C.sideAt(c.store.state, C.today(), C.nowTime()); return k.length && s ? `${kidNames(c)} ${k.length > 1 ? 'are' : 'is'} with ${s === c.me.side ? 'you' : c.sideName(s)}.` : 'Your home is ready.'; }, render(root, c) {
    if (!hasPattern(c) && !Object.keys(c.store.state.nights).length) root.append(ui.row({ icon: 'moon', tone: 'violet', title: 'Put in the nights', sub: 'So everyone knows who has the kids', onclick: () => go('nights') }));
    if (!c.me.bothIn && !invited()) root.append(ui.row({ icon: 'send', tone: 'orange', title: `Invite ${theirName(c)}`, sub: 'Whenever you’re ready', onclick: () => inviteSheet(c) }));
    root.append(h('p', { text: 'Change any of this later: tap your picture at the top of the Kids tab.' })); return null;
  } },
  hello: { big: true, next: 'Let’s look', noskip: true, heading: c => `Hi, ${c.me.name || 'there'}`, sub: c => `You and ${theirName(c)} now share one plan.`, render(root, c) {
    root.append(h('p', { text: `The kids’ nights, sports, hand-offs and messages are all in one place. ${theirName(c)} started it, and you can both add to it.` }), ui.key(c),
      h('p', { class: 'cp-under', text: 'Blue is always your home, orange is theirs. Next, check that it looks right.' })); return null;
  } },
  check: { heading: () => 'Does this look right?', sub: c => `What ${theirName(c)} put in so far.`, render(root, c) {
    const box = h('div'); root.append(box);
    c.live(() => { const kids = ui.kids(c), t = C.today(), out = [];
      out.push(ui.section('The kids', kids.length && kids.length < 6 ? { text: 'Add', label: 'Add a child', onclick: () => kidForm(c) } : null, kids.length ? kids.map(k => ui.row({ icon: ui.face(k, 48), title: k.name, sub: kidSub(k), right: h('span', { class: 'cp-next' }, ui.ic('edit')), label: `Change ${k.name}`, onclick: () => kidForm(c, k) })) : ui.empty('Nobody is added yet.', ui.btn('Add a child', () => kidForm(c), 'main', 'plus'))));
      const any = C.sideOn(c.store.state, t);
      out.push(ui.section('Nights', null, any ? [ui.key(c), ui.month(c, C.monthOf(t)), h('p', { class: 'cp-under', text: `Something off? Ask for a change. It counts once ${theirName(c)} says yes.` }), ui.btn('Ask for a different schedule', () => go('pattern'))]
        : ui.empty('No nights are set yet. Either of you can suggest a schedule.', ui.btn('Suggest a schedule', () => go('pattern'), 'main'))));
      box.replaceChildren(...out); }, ['kids', 'settings', 'nights', 'holidays']);
    return null;
  } },
  mine: { heading: () => 'Some things are only yours', sub: c => `${theirName(c)} can’t open them.`, render(root, c) {
    root.append(h('div', { class: 'cp-says' }, seeMine(), seeBoth(), say('Messages are kept', 'Neither of you can change or erase one after it’s sent.'))); return null;
  } },
  kid: { big: true, next: 'Let’s go', noskip: true, heading: c => `Hi, ${c.me.name || 'there'}!`, sub: () => 'This is your Homebase.', render(root, c) {
    root.append(ui.row({ icon: 'moon', tone: 'violet', title: 'See where you sleep', sub: 'Tonight and every night after' }), ui.row({ icon: 'ball', tone: 'green', title: 'Add your sports and appointments', sub: 'Both your homes see them' }), ui.row({ icon: 'bag', tone: 'orange', title: 'Check your bag', sub: 'Before you change homes' }));
    const box = alertsBox(c, s => { box.hidden = s === 'unsupported' || s === 'blocked'; }); box.hidden = true; root.append(ui.section('Alerts', null, box)); box.parentNode.hidden = true;
    const o = new MutationObserver(() => { box.parentNode.hidden = box.hidden; }); o.observe(box, { attributes: true }); c.onLeave(() => o.disconnect()); return null;
  } },
};
const HANDOFF = c => [{ name: 'time', label: 'Usual time', type: 'time' }, { name: 'place', label: 'Usual place', max: 80, placeholder: 'Like school or the library' }];
const cleanHandoff = (c, v) => ({ time: v.time || null, place: v.place || null });
/** Time and place, saved as they are filled in. */
function handoffForm(root, c) {
  const read = () => cleanHandoff(c, f.read()), was = () => cleanHandoff(c, (c.store.state.settings || {}).handoff || {}); let last = JSON.stringify(was());
  const store = async () => { const v = read(), key = JSON.stringify(v); if (key === last) return true; const before = last; last = key; f.error('');
    try { await c.store.saveSettings({ handoff: v }); return true; } catch (e) { last = before; f.error(e); return false; } };
  const f = ui.form(HANDOFF(c), was());
  f.el.addEventListener('change', store);
  const spots = ['At school', `${c.sideName('a')}’s home`, `${c.sideName('b')}’s home`];
  root.append(f.el, h('div', { class: 'cp-seg cp-spots', role: 'group', 'aria-label': 'Common places' }, spots.map(t => h('button', { type: 'button', text: t, onclick: () => { f.set('place', t); store(); } }))));
  return store;
}
/** The schedule file's picker when it is there; until then a plain one. onchange(pattern) gets one ready to save. */
function patternPicker(c, was, onchange) {
  let v = { kind: was ? was.kind : null, first: 'me', start: C.today() }; const mine = c.me.side || 'a';
  const box = h('div'), look = h('div'), form = h('div');
  const paint = () => { if (!v.kind || v.kind === 'custom') return; const p = C.makePattern(v.kind, v.start, v.first === 'me' ? mine : C.other(mine)); onchange(p);
    look.replaceChildren(h('p', { class: 'cp-hint', text: C.PATTERNS[v.kind].about }), ui.month(c, C.monthOf(C.addDays(v.start, 6)), { sideOn: d => d < v.start ? C.sideOn(c.store.state, d) : C.patternOn({ pattern: p }, d) && p.days[C.daysBetween(p.start, d) % p.days.length] }), h('div', { class: 'cp-under' }, ui.key(c))); };
  const f = ui.form([{ name: 'first', label: 'Who starts?', type: 'pick', options: [['me', 'You'], ['them', theirName(c)]], onset: x => { v.first = x; paint(); } }, { name: 'start', label: 'Starting', type: 'date', onset: x => { if (x) { v.start = x; paint(); } } }], { first: 'me', start: v.start });
  form.hidden = true; form.append(f.el);
  box.append(ui.seg(Object.entries(C.PATTERNS).map(([k, p]) => [k, p.name]), v.kind, k => { v.kind = k; form.hidden = false; paint(); }, 'Schedules'), form, look); return box;
}

/* ---------- the page that asks them ---------- */
const flow = (c, kind) => kind === 'kid' ? ['kid'] : kind === 'joined' ? ['hello', 'check', 'mine', 'alerts', 'done']
  : ['kids', 'nights', 'handoff', ...(c.me.bothIn ? [] : ['invite']), 'signin', 'alerts', 'done'];
/** The one who joined gets the short one. */
const kindOf = c => isKid(c) ? 'kid' : c.me.side === 'b' || (c.me.bothIn && !c.platform.isNew() && c.store.state.kids.length) ? 'joined' : 'full';
let openNow = false;
const place = (c, p) => { const kind = p.kind || kindOf(c), all = flow(c, kind), step = STEPS[p.step] ? p.step : all[0]; return { kind, all, step, i: Math.max(0, all.indexOf(step)), def: STEPS[step] }; };
const flag = c => c.db.collection(`data/users/${c.me.id}/cp_setup`).doc('main');
/** Been through it: it won't open by itself again, here or on another phone. */
function finished(c) {
  if (!isKid(c)) c.platform.setupDone(); keep(null);
  if (!c.platform.demo) flag(c).set({ done: true, at: new Date().toISOString() }).catch(e => console.warn('setup', e));
}
screen('setup', { title: 'Getting started', tab: false, heading: (c, p) => place(c, p).def.heading(c), sub: (c, p) => place(c, p).def.sub(c),
  render(root, c, p) {
    const { kind, all, step, i, def } = place(c, p), app = document.getElementById('cp'), row = app.querySelector('.cp-top-row');
    const next = all.slice(i + 1).find(s => s !== 'signin' || ui.kids(c).length), on = () => { if (next) go('setup', { kind, step: next, from: step }); else { finished(c); go(isKid(c) ? 'me' : 'kids'); } };
    const out = () => (p.from ? back() : i > 0 ? go('setup', { kind, step: all.slice(0, i).reverse().find(s => s !== 'signin' || ui.kids(c).length) }) : go(isKid(c) ? 'me' : 'kids'));
    openNow = true; app.classList.add('cp-flow'); app.classList.toggle('cp-flow-big', !!def.big);
    if (step === 'done') finished(c); else if (!isKid(c)) keep({ step, kind });
    const n = all.length - 1, bar = h('div', { class: 'cp-flow-bar' },
      kind === 'kid' ? null : h('button', { type: 'button', class: 'cp-flow-back', 'aria-label': i ? 'Back' : 'Finish later', onclick: out }, icon(i ? '<path d="m15 6-6 6 6 6"/>' : '<path d="M6 6l12 12M18 6 6 18"/>')),
      kind === 'kid' || step === 'done' ? null : h('div', { class: 'cp-flow-dots', role: 'img', 'aria-label': `Step ${i + 1} of ${n}` }, Array.from({ length: n }, (_, k) => h('i', { class: k <= i ? 'on' : null }))),
      def.noskip ? null : h('button', { type: 'button', class: 'cp-flow-skip', text: 'Skip', onclick: on }));
    row.prepend(bar);
    c.onLeave(() => { openNow = false; bar.remove(); app.classList.remove('cp-flow', 'cp-flow-big'); });
    const body = h('div', { class: 'cp-flow-body' }), first = def.render(body, c);
    const b = ui.btn(def.next || 'Next', async () => { b.disabled = true; try { if (!first || await first() !== false) on(); } finally { b.disabled = false; } }, 'main wide');
    root.append(body, h('div', { class: 'cp-flow-foot' }, b));
  } });
/** Open the questions, where they were left. kind: 'full' to go through all of them again. */
function setup(o) {
  const c = CP.ctx; if (openNow || !c) return;
  const k = isKid(c) ? {} : kept(), kind = (o && o.kind) || k.kind || kindOf(c);
  go('setup', { kind, step: k.step && k.kind === kind ? k.step : flow(c, kind)[0] });
}
CP.setup = setup;
/* The shell opens setup on the phone the home was made on. This does the same for a parent who joined, a kid's first time, and the
   Home Screen app, which doesn't share what Safari remembers. */
const start = CP.start;
CP.start = o => { start(o);
  const c = CP.ctx, p = c.platform; if (p.demo || p.isOffline() || (!isKid(c) && p.isNew())) return;
  Promise.race([c.store.ready, new Promise(r => setTimeout(r, 4000))]).then(() => flag(c).get()).then(s => { if (!s.exists && !p.isOffline()) setup(); }).catch(e => console.warn('setup', e)); };

/* ---------- Home and account ---------- */
function meSheet(c) {
  const mine = c.platform.members().find(m => m.id === c.me.id) || {}, pic = photoField({ id: c.me.id, name: c.me.name }, mine.photo);
  ui.formSheet({ title: 'Your name and photo', fields: [{ name: 'name', label: 'Your first name', max: 40, hint: `${theirName(c)} and the kids see it.` }], value: { name: c.me.name }, extra: () => pic.el,
    save: async v => {
      if (!v.name) throw wrong('Add your first name.');
      if (v.name !== c.me.name) {
        const { error } = await window.homebase.client.from('members').update({ name: v.name }).eq('user_id', c.me.id); if (error) throw error;
        c.me.name = v.name; await c.store.saveSettings({ names: { [c.me.side]: v.name } });
      }
      if (pic.get() !== undefined) await c.platform.setLook({ photo: pic.get() });
      await c.platform.refreshHome().catch(() => {});
      const top = document.querySelector('.cp-account'); if (top) top.replaceChildren(ui.meFace(c));
      toast('Saved');
    } }).done.then(r => { if (r) refresh(); });
}
function privacySheet(c) {
  const host = say('Who runs Homebase', 'Other families can’t see anything here. Whoever runs this Homebase’s database could technically read what’s stored in it.');
  sheet({ title: 'Who sees what', body: h('div', { class: 'cp-says' }, isKid(c) ? [say('Both your parents see', 'The sports and appointments you add, and what you tick off in your bag.'), say('You see', 'Whose night it is, sports and appointments, hand-offs, and the info your parents keep about you' + (ui.kids(c).length > 1 ? ' and the other kids.' : '.')),
    say('You don’t see', 'Your parents’ messages and money. That’s grown-up stuff.'), host]
    : [seeBoth(), say('Only parents see', 'Messages, schedule requests, shared costs and gift ideas.'), seeMine(),
      say('A kid with a sign-in sees', 'The nights, sports and appointments, hand-offs and their notes, and the info you keep about the kids, like school, doctor and allergies.'),
      say('Messages are kept', 'Neither parent can change or erase one after it’s sent. The same goes for paybacks.'), host]) });
}
function helpSheet(c) {
  const list = isKid(c) ? [['How do I add a practice?', 'Open Sports and tap Add. Pick the days it repeats.'], ['It says the wrong house. What do I do?', 'Ask a parent. Only they can change nights.'], ['I got a new phone', 'Ask a parent for a new code.']]
    : [['How do I change one night?', 'Open Schedule and pick the night. If you’re both here, the other parent gets a request and it changes when they say yes.'], ['Can I use it without the other parent?', 'Yes. You can put in everything yourself, and they can join later.'],
      ['A kid got a new phone', 'Make a new code under Kids’ sign-ins. Each one works once, for 24 hours.'], ['I don’t get alerts', 'Check that they’re on for this phone. On an iPhone, Homebase has to be on your Home Screen.'], ['Does Homebase move money?', 'No. It keeps track of who paid and who paid back.']];
  sheet({ title: 'Help', body: h('div', { class: 'cp-says' }, list.map(([q, a]) => say(q, a)), isKid(c) ? null : ui.btn('Go through setup again', () => { keep(null); setup({ kind: 'full' }); }, 'soft')) });
}
const packSheet = c => ui.formSheet({ title: 'Packing list', fields: [{ name: 'pack', label: 'What goes back and forth', type: 'list', rows: 8, hint: 'One thing on each line. It shows up before every hand-off.' }], value: { pack: (c.store.state.settings || {}).pack || [] },
  save: async v => { await c.store.saveSettings({ pack: v.pack }); toast('Saved'); } });
const handoffSheet = c => ui.formSheet({ title: 'Usual hand-off', fields: HANDOFF(c), value: cleanHandoff(c, (c.store.state.settings || {}).handoff || {}), save: async v => { await c.store.saveSettings({ handoff: cleanHandoff(c, v) }); toast('Saved'); } });
const homeSheet = c => ui.formSheet({ title: 'Home name', fields: [{ name: 'name', label: 'Name for this home', max: 60, hint: 'The other parent and the kids see it too.' }], value: { name: c.home.name },
  save: async v => { if (!v.name) throw wrong('Give it a name.'); await c.platform.setHome({ name: v.name }); c.home.name = v.name; toast('Saved'); } }).done.then(r => { if (r) refresh(); });

screen('account', { title: 'Home and account', tab: false, sub: c => c.home.name || '', render(root, c) {
  const p = c.platform, kid = isKid(c), mine = p.members().find(m => m.id === c.me.id) || {};
  const out = ui.row({ icon: OUT, title: 'Sign out', sub: 'On this phone', onclick: async () => {
    if (await confirm({ title: 'Sign out?', text: kid ? 'You’ll need a new code from a parent to get back in.' : 'You can sign in again any time.', yes: 'Sign out' })) { keep(null); save(() => p.signOut()); } } });
  const alerts = ui.section('Alerts', null, alertsBox(c), alertSwitches(c));
  if (kid) {
    root.append(ui.row({ icon: ui.face(ui.kids(c).find(k => k.id === c.me.kidId) || c.me, 52), title: c.me.name, sub: 'A parent can change your name or photo' }), alerts,
      ui.section('More', null, ui.row({ icon: 'lock', title: 'Who sees what', onclick: () => privacySheet(c) }), ui.row({ icon: HELP, title: 'Help', onclick: () => helpSheet(c) }), out));
    return;
  }
  const other = p.members().find(m => m.role !== 'kid' && m.id !== c.me.id), kids = h('div'), plan = h('div');
  root.append(ui.row({ icon: ui.face({ id: c.me.id, name: c.me.name, photo: mine.photo }, 52), title: c.me.name || 'You', sub: 'Your name and photo', onclick: () => meSheet(c) }),
    ui.row({ icon: 'home', tone: 'blue', title: c.home.name || 'Your home', sub: 'Home name', onclick: () => homeSheet(c) }),
    other ? ui.row({ icon: ui.face({ id: other.id, name: other.name, photo: other.photo }, 42), title: other.name, sub: 'The other parent, joined' })
      : ui.row({ icon: 'send', tone: 'orange', title: `Invite ${theirName(c)}`, sub: 'Hasn’t joined yet', onclick: () => inviteSheet(c) }),
    alerts, kids, plan,
    ui.section('More', null, ui.row({ icon: 'lock', title: 'Who sees what', onclick: () => privacySheet(c) }), ui.row({ icon: HELP, title: 'Help', sub: 'And going through setup again', onclick: () => helpSheet(c) }), out,
      ui.btn('Leave this home', async () => {
        const alone = !p.members().some(m => m.role !== 'kid' && m.id !== c.me.id);
        if (await confirm({ title: 'Leave this home?', text: alone ? 'You’re the only parent here, so everything in it is deleted for good, along with the kids’ sign-ins.' : `You won’t see it any more. Everything you share stays for ${theirName(c)}.`, yes: 'Leave', danger: true })) { keep(null); try { localStorage.removeItem(INVITE()); } catch (e) { /* fine */ } save(() => p.leave()); } }, 'text-danger')));
  c.live(st => {
    const list = ui.kids(c), set = st.settings || {}, ho = set.handoff || {}, pat = set.pattern && C.PATTERNS[set.pattern.kind], hol = st.holidays.length, pack = (set.pack || []).length;
    kids.replaceChildren(ui.section('Kids', list.length && list.length < 6 ? { text: 'Add', label: 'Add a child', onclick: () => (CP.openKid ? CP.openKid() : kidForm(c)) } : null,
      list.length ? list.map(k => ui.row({ icon: ui.face(k, 42), title: k.name, sub: kidSub(k) || 'School, doctor, sizes', onclick: () => go('kid', { id: k.id }) })) : st.loaded.kids ? ui.empty('No kids added yet.', ui.btn('Add a child', () => (CP.openKid ? CP.openKid() : kidForm(c)), 'main', 'plus')) : null),
      list.length ? ui.section('Kids’ sign-ins', null, list.map(k => signinRow(c, k))) : '');
    plan.replaceChildren(ui.section('Schedule', null,
      ui.row({ icon: 'repeat', tone: 'violet', title: 'Repeating schedule', sub: pat ? pat.name : set.pattern ? 'Your own pattern' : 'Not set yet', onclick: () => go('pattern') }),
      ui.row({ icon: 'gift', tone: 'pink', title: 'Holidays', sub: hol ? (hol === 1 ? '1 set' : `${hol} set`) : 'None yet', onclick: () => go('holidays') }),
      ui.row({ icon: 'car', tone: 'orange', title: 'Usual hand-off', sub: [ho.time ? C.fmtTime(ho.time) : '', ho.place].filter(Boolean).join(', ') || 'Time and place', onclick: () => handoffSheet(c) }),
      ui.row({ icon: 'bag', tone: 'green', title: 'Packing list', sub: pack ? (pack === 1 ? '1 thing' : `${pack} things`) : 'What goes back and forth', onclick: () => packSheet(c) })));
  }, ['kids', 'settings', 'holidays']);
} });
})();
