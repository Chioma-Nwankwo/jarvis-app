import { h, card, btn, iconBtn, sure, toast, when } from '../ui.js';
import { looksLikeKey } from '../ai.js';
import { find } from '../chat.js';
export default function memory({ store, body }) {
  const add = h('input', { 'aria-label': 'New memory', placeholder: 'For example: I have an exam in June', maxlength: 500, autocomplete: 'off' }), seek = h('input', { type: 'search', 'aria-label': 'Search memories', placeholder: 'Search' });
  const list = h('ul.list'), count = h('p.small', { role: 'status' });
  const draw = () => {
    const all = store.list('facts').reverse(), q = seek.value.trim(), l = q ? find(all, q) : all; seek.hidden = all.length < 6; clear.hidden = !all.length;
    count.textContent = all.length ? `${all.length} saved${q ? `, ${l.length} shown` : ''}.` : 'Nothing saved yet.';
    list.replaceChildren(...l.map(f => h('li', null, h('span', null, f.text, h('small', null, `Saved ${when(f.at)}`)), iconBtn('trash', `Delete: ${f.text}`, () => { store.remove('facts', f.id); draw(); toast('Deleted.'); }))));
  };
  const clear = btn('Delete all memories', async () => { if (await sure('Delete all memories?', 'This cannot be undone.', 'Delete all')) { store.clear('facts'); draw(); } });
  body.append(card(h('form.row', { onsubmit: e => { e.preventDefault(); const t = add.value.trim(); if (!t) return; if (looksLikeKey(t)) return toast('That looks like an AI key, so it was not saved. Add keys in Settings.'); if (!store.put('facts', { text: t, at: Date.now() })) return toast('That could not be saved. This browser may be out of space.'); add.value = ''; draw(); } }, add, h('button.btn.go', { type: 'submit' }, 'Remember')), seek, count, list, clear),
    card(h('h2', null, 'How it is used'), h('p', null, 'Memories are saved on this device, and in your account if you have one. When you ask something in Chat, your newest 60 memories and your open to-dos go to your AI service with the question, so it can answer better. Don\'t save passwords or anything very private.')));
  draw();
}
