import { h, card, btn } from '../ui.js';
import { ORDER, SERVICES, blocked, listModels, saveModels, activeService, activeModel, modelName, lineUp } from '../ai.js';
import { canListen, canSpeak } from '../voice.js';
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export default function control({ store, sync, body }) {
  const rows = h('ul.checks', { 'aria-live': 'polite' }), ctl = new AbortController();
  const row = (name, state, text) => { const li = h('li', { class: state }, h('b', null, name), h('span', null, text)); return li; };
  async function check() {
    again.disabled = true; const s = activeService(store), mine = ORDER.filter(id => store.key(id)), team = lineUp(store).length;
    const slow = mine.map(id => { const no = blocked(id, store.setting('country')), li = row(SERVICES[id].name, no ? 'bad' : 'wait', no || 'Checking your key…'); return { id, li, no }; });
    rows.replaceChildren(row('Internet', navigator.onLine ? 'ok' : 'bad', navigator.onLine ? 'Connected.' : 'You are offline. Your notes still work; AI answers do not.'),
      ...(slow.length ? slow.map(x => x.li) : [row('AI', 'bad', 'No key yet. Add one in Settings.')]), ...(s ? [row('Chat model', 'ok', `${modelName(activeModel(store, s))}, on ${SERVICES[s].name}.`)] : []),
      row('Council', team > 1 ? 'ok' : 'off', team > 1 ? `${team} models can take part.` : 'Needs at least two models.'),
      row('Talking', canListen() ? 'ok' : 'off', canListen() ? 'This browser can listen. It may send your voice to its maker\'s speech service, such as Apple or Google.' : 'This browser can\'t listen. Use the microphone key on your keyboard.'),
      row('Reading aloud', canSpeak() ? 'ok' : 'off', canSpeak() ? 'Ready.' : 'This browser can\'t read aloud.'),
      row('Saving', store.lasting && !store.full ? 'ok' : 'bad', !store.lasting ? 'This browser won\'t save anything. Private browsing can cause that.' : store.full ? 'This browser is out of space. Delete some old answers.' : store.account ? 'Saved on this device and in your account.' : 'Saved on this device only.'),
      row('Account', store.account ? sync.state.now === 'bad' ? 'bad' : 'ok' : 'off', store.account ? sync.state.now === 'bad' ? sync.state.note : `Signed in as ${store.account.email}. Your things sync.` : 'Not signed in. You don\'t need an account.'),
      row('Home Screen', standalone() ? 'ok' : 'off', standalone() ? 'Opened as an app.' : 'Opened in the browser. You can add Jarvis to your Home Screen from Settings.'));
    await Promise.all(slow.filter(x => !x.no).map(async x => { try { const m = await listModels(x.id, store.key(x.id), { signal: ctl.signal }); saveModels(store, x.id, m); x.li.className = 'ok'; x.li.lastChild.textContent = `Your key works. ${m.length} free ${m.length === 1 ? 'model' : 'models'} available.`; } catch (e) { x.li.className = 'bad'; x.li.lastChild.textContent = e.message; } }));
    again.disabled = false;
  }
  const again = btn('Check again', check); body.append(card(rows, again, h('p.small', null, 'Checking a key does not use up a free message.'))); check(); return () => ctl.abort();
}
