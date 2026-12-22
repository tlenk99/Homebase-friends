/* Co-parenting: Messages, the one thread between the two parents.
 * What someone types is never lost: the draft and anything not sent yet are kept on this phone (localStorage) until the
 * database has it. "Read it once more?" is worked out here on the phone, is never sent anywhere, and can be turned off:
 *   CoParent.wordCheck() → true or false · CoParent.wordCheck(false) turns it off */
(() => {
'use strict';
const { screen, h, ui, sheet, toast } = window.CoParent;
const PAGE = 60, QUICK = ['Running late', 'Picked up', 'At home', 'Thank you'];
const ICON = '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
const KEPT = 'Once sent, neither of you can change or delete it.';

/* ---------- kept on this phone ---------- */
const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set: (k, v) => { try { if (v == null || v === '' || (Array.isArray(v) && !v.length)) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or private: it still lives in memory */ } } };
const wordCheck = on => { if (on !== undefined) ls.set('cp-wordcheck', on ? null : 'off'); return ls.get('cp-wordcheck') !== 'off'; };
window.CoParent.wordCheck = wordCheck;

/* Messages on their way: { key, text, mid, at0, state: 'sending'|'failed' }. A message shows up in the store the moment it is
   sent, before the database has it. mid is its id there and at0 the time this phone gave it; the database puts its own time on it,
   so a different time means it arrived, even if the answer got lost on the way back. */
let who = '', out = [], draft = '';
const local = new Map();                                          // id → at0, for messages still wearing this phone's time
function open(c) {
  const me = `${c.home.id || ''}-${c.me.id}`;
  if (me === who) return;
  who = me; draft = ls.get('cp-draft-' + me) || ''; out = (ls.get('cp-out-' + me) || []).map(x => ({ ...x, state: 'failed' }));
  out.forEach(x => { if (x.mid) local.set(x.mid, x.at0); });
}
const keepDraft = t => { draft = t; ls.set('cp-draft-' + who, t); };
const keepOut = () => ls.set('cp-out-' + who, out.map(({ key, text, mid, at0 }) => ({ key, text, mid, at0 })));
/** Match what is on its way with what the store shows. */
function settle(c, st) {
  let changed = false;
  for (const x of out) if (x.state === 'sending' && !x.mid) { const m = st.messages.find(m => m.by === c.me.id && m.text === x.text && !x.known.has(m.id)); if (m) { x.mid = m.id; x.at0 = m.at; local.set(m.id, m.at); changed = true; } }
  const left = out.filter(x => !(x.state === 'failed' && x.mid && st.messages.some(m => m.id === x.mid && m.at !== x.at0)));
  if (left.length !== out.length) { out = left; changed = true; }
  if (changed) keepOut();
}
let repaint = () => {};
async function send(c, text, again) {
  const x = again || { key: 'o' + Date.now() + Math.random().toString(36).slice(2, 6), text };
  Object.assign(x, { state: 'sending', mid: null, at0: null, known: new Set([...c.store.state.messages.map(m => m.id), ...out.map(o => o.mid).filter(Boolean)]) });
  if (!again) out.push(x);
  keepOut(); repaint();
  try { await c.store.sendMessage(x.text); out = out.filter(o => o !== x); }
  catch (e) { console.warn(e && e.message); x.state = 'failed'; }
  keepOut(); repaint();
}

/* ---------- a second look at heated words ---------- */
const HARSH = /\b(?:idiots?|idiotic|stupid|morons?|dumb(?:ass)?|losers?|pathetic|liars?|lying(?! down| in\b| on\b| around)|lazy(?! \w*day| morning| afternoon| weekend)|selfish|jerk|useless|worthless|disgusting|ridiculous|shut up|hate you|screw you|sick of you|your fault|grow up|(?:you(?:['’]re| are)) (?:crazy|insane|nuts)|(?:bad|terrible|horrible|awful|worst) (?:mother|mom|father|dad|parent)|f+u+c+k\w*|(?:bull)?shit\w*|bitch\w*|ass ?holes?|bastard|wtf|stfu|damn|goddamn)\b/gi;
const ALWAYS = /\byou (?:always|never)\b(?! know\b| mind\b)/gi, SHOUT = /[!?]{3,}/g;
const GLAD = /\b(?:yay|yes|happy|congrat\w*|love|thank\w*|won|win|great|awesome|good|amazing|proud|woo\w*|hoo?ray|birthday|merry|lol|haha\w*)\b/i;
/** The parts of a message that may land hard: [[from, to], …], none when it reads fine. */
function heated(text) {
  const spots = [], find = re => { for (const m of text.matchAll(re)) spots.push([m.index, m.index + m[0].length]); };
  find(HARSH); find(ALWAYS);
  if (!GLAD.test(text)) {
    find(SHOUT);
    const caps = [...text.matchAll(/\b[A-Z][A-Z'’]{2,}\b/g)], letters = text.replace(/[^A-Za-z]/g, ''), up = letters.replace(/[^A-Z]/g, '');
    if (caps.length >= 3 || (letters.length >= 8 && up.length / letters.length > .7)) caps.forEach(m => spots.push([m.index, m.index + m[0].length]));
  }
  return spots.sort((a, b) => a[0] - b[0]).reduce((a, s) => { const l = a[a.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else a.push([...s]); return a; }, []);
}
function marked(text, spots) { const parts = []; let at = 0; for (const [a, b] of spots) { parts.push(text.slice(at, a), h('mark', { text: text.slice(a, b) })); at = b; } return h('p', { class: 'cp-reread' }, parts, text.slice(at)); }
const secondLook = (text, spots) => sheet({ title: 'Read it once more before you send?', body: s => h('div', null,
  h('p', { text: 'These words may land harder than you mean.' }), marked(text, spots), h('p', { class: 'cp-hint', text: 'Only you see this.' }),
  h('button', { type: 'button', class: 'cp-btn text cp-flush', text: 'Stop checking my messages', onclick: () => { wordCheck(false); repaint(); s.close('edit'); toast('Your messages won’t be checked', { undo: () => { wordCheck(true); repaint(); } }); } })),
  actions: [{ text: 'Change it', run: () => 'edit' }, { text: 'Send anyway', kind: 'main', run: () => 'send' }] }).done;

/* ---------- one message ---------- */
/** Web addresses become links; everything stays text. */
function words(text) {
  const parts = []; let at = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) { const url = m[0].replace(/[.,!?;:)\]'’]+$/, ''); parts.push(text.slice(at, m.index), h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: url })); at = m.index + url.length; }
  return [...parts, text.slice(at)];
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

let left = { at: -1e9, pinned: true, shown: PAGE, fresh: null };   // when this screen last closed: a repaint of the same screen keeps its place
screen('messages', { title: 'Messages', who: 'parent', icon: ICON, badge: c => c.core.unread(c.store.state),
  heading: c => c.me.bothIn || c.store.state.messages.length ? c.sideName(c.otherSide) : 'Messages',
  sub: c => c.me.bothIn ? 'Messages can’t be changed or deleted by either of you' : '',
  render(root, c) {
    const C = c.core, name = c.sideName(c.otherSide), same = performance.now() - left.at < 200, page = document.documentElement;
    let pinned = same ? left.pinned : true, shown = same ? left.shown : PAGE, fresh = same ? left.fresh : null, looked = same && !!left.looked, lastId = null, dead = false;
    open(c);
    const list = h('div', { class: 'cp-thread', role: 'list', 'aria-label': `Messages with ${name}` }), said = h('p', { class: 'cp-unseen', 'aria-live': 'polite' }), rest = h('div');
    const older = h('button', { type: 'button', class: 'cp-btn text wide', text: 'Show earlier messages', hidden: true, onclick: () => more() });
    root.append(older, list, rest, said);
    const toEnd = () => { if (list.querySelector('.cp-msg')) window.scrollTo(0, page.scrollHeight); };
    const atEnd = () => window.scrollY + window.innerHeight >= page.scrollHeight - 90;

    /* the writing box */
    let box = null, bar = null, tools = null, jump = null;
    if (c.me.bothIn) {
      box = h('textarea', { rows: 1, maxlength: 4000, 'aria-label': `Message to ${name}`, placeholder: 'Write a message', autocapitalize: 'sentences', value: draft });
      const go = h('button', { type: 'button', class: 'cp-send', 'aria-label': 'Send', onpointerdown: e => e.preventDefault(), onclick: () => submit() }, ui.ic('send'));   // no focus change, so the keyboard stays up
      const quick = h('div', { class: 'cp-quick', role: 'group', 'aria-label': 'Quick replies' }, QUICK.map(t => h('button', { type: 'button', text: t, onpointerdown: e => e.preventDefault(), onclick: () => { box.value = t; typed(); go.focus({ preventScroll: true }); } })));
      const line = h('p', { class: 'cp-kept' });
      jump = h('button', { type: 'button', class: 'cp-jump', hidden: true, onclick: () => { pinned = true; toEnd(); paint(); } }, 'New message', ui.ic('<path d="M12 5v14M5 12l7 7 7-7"/>'));
      bar = h('div', { class: 'cp-talkbox' }, jump, quick, line, h('div', { class: 'cp-write' }, box, go));
      root.append(bar);
      tools = () => {
        const t = box.value.trim(), on = wordCheck();
        go.disabled = !t; quick.hidden = !!box.value; line.hidden = !box.value;
        line.replaceChildren(KEPT, on ? '' : h('button', { type: 'button', text: 'Turn word check on', onpointerdown: e => e.preventDefault(), onclick: () => { wordCheck(true); tools(); toast('You’ll get a second look before heated messages'); } }));
        box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight + 3, 150) + 'px';
      };
      const typed = () => { keepDraft(box.value); tools(); };
      const submit = async () => {
        const text = box.value.trim(); if (!text) return;
        const spots = wordCheck() ? heated(text) : [];
        if (spots.length) { const r = await secondLook(text, spots); if (r !== 'send') { if (r === 'edit' && !dead) box.focus({ preventScroll: true }); return; } }
        if (box.value.trim() === text) { box.value = ''; keepDraft(''); }
        pinned = true; tools(); send(c, text); toEnd();
      };
      box.addEventListener('input', typed);
      box.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } });
      /* Above the tabs, or right above the keyboard. Phones slide the keyboard over the page without telling the layout,
         so its height is what is left between the page and the part that can be seen. */
      const probe = h('div', { class: 'cp-probe', 'aria-hidden': 'true' }), vv = window.visualViewport; root.append(probe);
      const place = () => {
        const gap = vv && vv.scale < 1.05 ? probe.offsetHeight - vv.height - vv.offsetTop : 0, keys = gap > 100 ? gap : 0;
        page.style.setProperty('--cp-keys', keys + 'px'); page.style.setProperty('--cp-box', bar.offsetHeight + 'px'); bar.classList.toggle('up', keys > 0);
        if (pinned) toEnd();
      };
      const watchBar = new ResizeObserver(place); watchBar.observe(bar);
      if (vv) { vv.addEventListener('resize', place); vv.addEventListener('scroll', place); }
      box.addEventListener('blur', () => setTimeout(() => { if (!dead) place(); }, 300));
      c.onLeave(() => { watchBar.disconnect(); if (vv) { vv.removeEventListener('resize', place); vv.removeEventListener('scroll', place); } ['--cp-keys', '--cp-box'].forEach(k => page.style.removeProperty(k)); });
      tools(); place();
    } else {
      rest.append(h('div', { class: 'cp-empty' }, h('p', { text: `Messages between the two of you go here, away from everything else on your phone. They start when ${name === 'The other parent' ? 'the other parent' : name} joins.` })), window.CoParent.inviteBox());
    }

    /* the thread */
    const nodes = new Map();
    const node = (key, sig, make) => { const old = nodes.get(key); if (old && old.sig === sig) return old.el; const el = make(); nodes.set(key, { sig, el }); return el; };
    function paint() {
      if (dead) return;
      const st = c.store.state; settle(c, st);
      if (!st.loaded.messages) return;
      const going = new Set(out.map(x => x.mid).filter(Boolean)), all = st.messages.filter(m => !going.has(m.id));
      const mine = m => m.by === c.me.id, otherRead = Math.max(0, ...Object.entries(st.reads).filter(([id]) => id !== c.me.id).map(([, r]) => Date.parse(r.at) || 0));
      const seen = [...all].reverse().find(m => mine(m) && Date.parse(m.at) <= otherRead);
      if (!looked && st.loaded.reads) { looked = true; const n = C.unread(st), un = n ? all.filter(m => !mine(m)).slice(-n)[0] : null; fresh = un ? un.id : null; if (un) shown = Math.max(shown, all.length - all.indexOf(un) + 5); }
      const part = all.slice(-shown), want = []; let day = '';
      older.hidden = all.length <= part.length;
      part.forEach((m, i) => {
        const at = new Date(m.at), d = C.today(at), next = part[i + 1];
        if (d !== day) { day = d; const t = cap(C.relDay(d)); want.push(node('d' + d, t, () => h('h2', { class: 'cp-dayline', text: t }))); }
        if (m.id === fresh) want.push(node('new', 'new', () => h('p', { class: 'cp-newline', text: 'New' })));
        const isSeen = seen && seen.id === m.id, close = next && next.by === m.by && Date.parse(next.at) - at < 3e5 && C.today(new Date(next.at)) === d && next.id !== fresh;
        const time = close && !isSeen ? '' : C.fmtTime(C.nowTime(at)) + (isSeen ? ', Seen' : '');
        want.push(node(m.id, [m.at, time, close].join(), () => h('div', { role: 'listitem', class: `cp-msg ${mine(m) ? 'mine' : 'theirs'}${close ? ' close' : ''}` },
          h('span', { class: 'cp-unseen', text: mine(m) ? 'You: ' : name + ': ' }), h('p', { class: 'cp-bubble' }, words(m.text)), time ? h('span', { class: 'cp-time', text: time }) : null)));
      });
      for (const x of out) want.push(node(x.key, x.state, () => h('div', { role: 'listitem', class: 'cp-msg mine ' + x.state }, h('span', { class: 'cp-unseen', text: 'You: ' }), h('p', { class: 'cp-bubble' }, words(x.text)),
        x.state === 'sending' ? h('span', { class: 'cp-time', text: 'Sending' }) : h('span', { class: 'cp-failed', role: 'alert' }, h('span', { text: 'Not sent. It’s saved on this phone.' }),
          h('button', { type: 'button', text: 'Try again', onclick: () => { pinned = true; send(c, x.text, x); } }),
          box ? h('button', { type: 'button', text: 'Edit', onclick: () => { out = out.filter(o => o !== x); keepOut(); box.value = [x.text, box.value].filter(Boolean).join('\n'); keepDraft(box.value); tools(); paint(); box.focus({ preventScroll: true }); } }) : null))));
      if (!want.length && box) want.push(node('none', '', () => h('div', { class: 'cp-empty' }, h('p', { text: `Say hello to ${name}, or start with the next pickup.` }))));
      // move only what changed, so a text someone is selecting stays selected
      want.forEach((el, i) => { if (list.childNodes[i] !== el) list.insertBefore(el, list.childNodes[i] || null); });
      while (list.childNodes.length > want.length) list.lastChild.remove();
      const last = all[all.length - 1];
      if (last && lastId && last.id !== lastId && !mine(last)) { said.textContent = `${name}: ${last.text}`; if (!pinned && jump) jump.hidden = false; }
      if (last) lastId = last.id;
      if (pinned) { toEnd(); if (jump) jump.hidden = true; }
      read();
    }
    /** Read once it has been on the screen: the thread is open, at its end, and the phone is awake. */
    function read() {
      const st = c.store.state, last = st.messages[st.messages.length - 1];
      if (dead || document.hidden || !pinned || !st.loaded.reads || !last || !C.unread(st)) return;
      if (local.has(last.id) && local.get(last.id) === last.at) return;   // still this phone's time, which may be off: wait for the real one
      c.store.markRead().catch(() => {});
    }
    function more() {
      const st = c.store.state; if (older.hidden || shown >= st.messages.length) return;
      const from = page.scrollHeight - window.scrollY; shown += PAGE; pinned = false; paint(); window.scrollTo(0, page.scrollHeight - from);
    }
    const onScroll = () => { if (dead || document.body.classList.contains('cp-locked')) return; const end = atEnd(); if (end !== pinned) { pinned = end; if (end) { if (jump) jump.hidden = true; read(); } } if (!older.hidden && older.getBoundingClientRect().bottom > -300 && !pinned) more(); };
    const onSee = () => { if (!document.hidden) read(); };
    window.addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('visibilitychange', onSee);
    const grown = new ResizeObserver(() => { if (pinned && !dead) toEnd(); }); grown.observe(list);
    repaint = () => { if (tools && !dead) tools(); paint(); };
    c.onLeave(() => { dead = true; repaint = () => {}; grown.disconnect(); window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onSee); left = { at: performance.now(), pinned, shown, fresh, looked }; });
    c.live(paint, ['messages', 'reads']);
    if (pinned) requestAnimationFrame(() => { if (!dead) { pinned = true; toEnd(); } });   // the shell starts every screen at the top
  } });
window.CoParent.heated = heated;
})();
