import { h, card, btn, link, sure, toast } from '../ui.js';
import { COUNTRIES } from '../countries.js';
import { ORDER, SERVICES, blocked, listModels, saveModels, activeService, activeModel, modelName } from '../ai.js';
import { canSpeak, unlockVoice } from '../voice.js';
import { standalone } from './control.js';
import { accountCard } from './account.js';

export const WORK = [['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site'], ['any', 'Any']];
const FIELDS = ['Accounting', 'Administration', 'Agriculture', 'Architecture', 'Arts and design', 'Banking', 'Beauty', 'Building and trades', 'Childcare', 'Cleaning', 'Customer service', 'Cybersecurity', 'Data and AI', 'Driving and delivery', 'Engineering', 'Fashion', 'Healthcare', 'Hospitality', 'Human resources', 'Journalism', 'Law', 'Marketing', 'Nursing', 'Pharmacy', 'Project management', 'Retail', 'Sales', 'Science', 'Security', 'Social work', 'Software development', 'Teaching', 'Writing'];
export const nameField = store => h('label.field', null, 'Your name', h('input', { value: store.setting('name'), maxlength: 40, autocomplete: 'given-name', placeholder: 'What should Jarvis call you?', onchange: e => store.set('name', e.target.value) }));
export const countryField = (store, then = () => {}) => h('label.field', null, 'Your country', h('select', { autocomplete: 'country', onchange: e => { store.set('country', e.target.value); then(); } }, h('option', { value: '' }, 'Choose…'), COUNTRIES.map(c => h('option', { value: c.code, selected: c.code === store.setting('country') }, c.name))));
export const fieldField = store => h('label.field', null, 'Your job field', h('input', { value: store.setting('field'), list: 'fields', maxlength: 80, autocomplete: 'off', placeholder: 'Any job: nursing, sales, plumbing…', onchange: e => store.set('field', e.target.value) }), h('datalist', { id: 'fields' }, FIELDS.map(f => h('option', { value: f }))));
export const workField = store => h('fieldset.field', null, h('legend', null, 'How you like to work'), h('div.pick', null, WORK.map(([v, n]) => h('label', null, h('input', { type: 'radio', name: 'work', value: v, checked: store.setting('work') === v, onchange: () => store.set('work', v) }), h('span', null, n)))));

/** Choose a service, get a key, check it, pick a model. Used in first-run setup and in Settings. */
export function aiPanel(store, onChange = () => {}) {
  const box = h('div.ai'); let open = null;
  const one = id => {
    const s = SERVICES[id], no = blocked(id, store.setting('country')), has = !!store.key(id), using = activeService(store) === id, head = h('div.svc-head', null, h('h3', null, s.name), using ? h('span.tag.on', null, 'In use') : has && !no ? h('span.tag', null, 'Ready') : id === 'openrouter' && !has ? h('span.tag', null, 'Best to start') : null);
    const el = h('div.svc', null, head, h('p', null, s.pitch)); const removeKey = () => btn('Remove my key', async () => { if (await sure(`Remove your ${s.name} key?`, 'It is deleted from this device. To stop the key working anywhere, also delete it on the service\'s own website.', 'Remove')) { store.removeKey(id); if (store.setting('service') === id) store.set('service', ''); draw(); onChange(); toast('Key removed from this device.'); } });
    if (no) { el.append(h('p.small', null, no), has && h('div.row', null, removeKey())); return el; }
    if (has) {
      const saved = store.get('models', id)?.list ?? [], cur = activeModel(store, id), ids = [...new Set([cur, ...saved])];
      el.append(h('label.field', null, 'Model', h('select', { onchange: e => { store.set('model.' + id, e.target.value); onChange(); toast('Model changed.'); } }, ids.map(m => h('option', { value: m, selected: m === cur }, modelName(m))))), h('p.small', null, `${s.limit} ${s.privacy}`),
        h('div.row', null, !using && btn('Use this one', () => { store.set('service', id); draw(); onChange(); }), removeKey()));
      return el;
    }
    if (open !== id) { el.append(h('p.small', null, s.limit), btn('Set up ' + s.name, () => { open = id; draw(); box.querySelector('.svc ol a')?.focus(); }, id === 'openrouter' ? 'go' : '')); return el; }
    const key = h('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': `${s.name} key`, placeholder: 'Paste your key here', 'data-1p-ignore': true, 'data-lpignore': 'true' }), adult = h('input', { type: 'checkbox' }), note = h('p.small', { role: 'status' }), save = h('button.btn.go', { type: 'submit' }, 'Check and save');
    el.append(h('ol', null, h('li', null, link(`Open ${s.name}`, s.keyUrl), ' and sign in or make a free account.'), h('li', null, 'Make a new key and copy it.'), h('li', null, 'Come back here and paste it.')),
      h('form', { async onsubmit(e) {
        e.preventDefault(); const v = key.value.trim();
        if (!v) { note.textContent = 'Paste your key first.'; return key.focus(); } if (/\s/.test(v)) { note.textContent = 'A key has no spaces in it. Copy it again.'; return; } if (!adult.checked) { note.textContent = `Tick the box first: ${s.name} is for adults only.`; return; }
        save.disabled = true; note.textContent = 'Checking your key…';
        try { const models = await listModels(id, v); if (!store.setKey(id, v)) { note.textContent = 'This browser is out of space, so the key was not saved.'; return; } saveModels(store, id, models); if (!activeService(store) || !store.setting('service')) store.set('service', id); key.value = ''; open = null; draw(); onChange(true); toast(`${s.name} is ready.`); }
        catch (err) { note.textContent = err.kind === 'key' ? `${s.name} did not accept that key. Copy it again and check nothing is missing.` : err.message; } finally { save.disabled = false; }
      } }, key, h('label.switch', null, adult, h('span', null, `I am 18 or over, and I accept ${s.name}'s `, link('terms', s.terms), '.')), h('div.row', null, save, btn('Cancel', () => { open = null; draw(); })), note), h('p.small', null, `${s.limit} ${s.privacy}`));
    return el;
  };
  const draw = () => box.replaceChildren(...ORDER.map(one)); draw(); return { box, draw };
}
export const keyPromise = () => h('p.small', null, 'A key is like a password for an AI service. Yours stays in this browser. Jarvis sends it only to that service, never to the people who made Jarvis, and leaves it out of your setup file.');

export function importButton(store, then) {
  const pick = h('input.sr', { type: 'file', accept: '.json,application/json', tabindex: '-1', 'aria-hidden': 'true', async onchange() {
    const f = pick.files[0]; pick.value = ''; if (!f) return; if (f.size > 8e6) return toast('That file is too big to be a Jarvis setup file.');
    let j; try { j = JSON.parse(await f.text()); } catch { return toast('That is not a Jarvis setup file.'); }
    const r = store.importData(j); toast(r.error ?? (r.changed ? 'Your setup was copied. Add your AI key on this device too.' : 'This device already has everything in that file.')); if (!r.error) then();
  } });
  return h('span', null, pick, btn('Open a setup file', () => pick.click()));
}
async function save(store) {
  const file = new File([JSON.stringify(store.exportData(), null, 1)], `jarvis-setup-${new Date().toLocaleDateString('en-CA')}.json`, { type: 'application/json' });
  // On a phone the share sheet offers AirDrop, Files and messages. A plain download can get lost there.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); toast('Setup file saved.');
}
export const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const homeScreenSteps = () => isIphone() ? h('ol', null, h('li', null, 'In Safari, tap the Share button (a square with an arrow).'), h('li', null, 'Tap "Add to Home Screen", then "Add".'), h('li', null, 'Open Jarvis from its new icon.'))
  : h('p', null, 'On an iPhone: open this page in Safari, tap Share, then "Add to Home Screen". On Android: open the browser menu, then "Add to Home screen" or "Install app".');

export default function settings({ store, sync, body, redraw }) {
  const ai = aiPanel(store);
  body.append(
    h('section.card', { id: 'you' }, h('h2', null, 'About you'), nameField(store), countryField(store, ai.draw), fieldField(store), workField(store), h('p.small', null, 'Saved as you go. Your name, country, field and way of working go to your AI service with each chat question.')),
    h('section.card', { id: 'ai' }, h('h2', null, 'Your AI'), keyPromise(), ai.box),
    accountCard(store, sync, redraw),
    canSpeak() && card(h('h2', null, 'Voice'), h('label.switch', null, h('input', { type: 'checkbox', checked: store.setting('readAloud'), onchange: e => { store.set('readAloud', e.target.checked); if (e.target.checked) unlockVoice(); } }), h('span', null, 'Read chat answers aloud')), h('p.small', null, 'When you press Talk, your browser may send your voice to its maker\'s speech service, such as Apple or Google, to turn it into words. Jarvis does not keep the sound.')),
    !standalone() && h('section.card', { id: 'homescreen' }, h('h2', null, 'Put Jarvis on your Home Screen'), homeScreenSteps(), isIphone() && h('p.small', null, 'The Home Screen app keeps its own separate data. To bring your setup along, sign in to an account on both, or save a setup file below and open it there.')),
    h('section.card', { id: 'move' }, h('h2', null, 'Copy my setup without an account'), h('p', null, 'Save a file here, send it to your other device, and open it there. It holds your details, memories, to-dos, scores, saved jobs, skills, topics and trading ideas. Your AI key, chats, council answers and documents are not in it.'), h('div.row', null, btn('Save a setup file', () => save(store)), importButton(store, redraw)), h('p.small', null, 'Anyone who has the file can read it.')),
    card(h('h2', null, 'Your data'), h('p', null, store.account ? 'Your things are saved in this browser and in your account. Chats, documents, council answers and AI keys are only in this browser.' : 'Everything is saved in this browser. If you clear your browser\'s data, it is gone, and Safari may clear it after a week without a visit. An account or a setup file keeps a copy.', ' ', h('a', { href: '#/privacy' }, 'Your privacy')), h('div.row', null, btn('Delete everything on this device', async () => { if (await sure('Delete everything?', store.account ? 'Everything here, chats, documents and AI keys included, is deleted from this device, and you are signed out. What is in your account stays there.' : 'Your details, memories, to-dos, scores, jobs, documents, chats and AI keys are deleted from this device. This cannot be undone.', 'Delete everything')) { store.wipe(); location.hash = ''; location.reload(); } }))));
}
