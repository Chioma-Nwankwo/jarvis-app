// The account card in Settings: sign in, make an account, sync, sign out, delete.
import { h, fill, btn, toast, sure } from '../ui.js';
export function accountCard(store, sync, redraw) {
  const box = h('section.card', { id: 'account' }), note = h('p.small', { role: 'status' });
  const after = async () => {
    if (sync.mixed) { if (!await sure('This device holds another account\'s things', 'To keep the two apart, Jarvis takes the other account\'s things off this device first. They stay safe in that account.', 'Continue')) { await sync.signOut(); return draw(); } store.forgetSynced(); store.setSynced(null); }
    draw(); await sync.now(); if (sync.state.now === 'ok') { store.set('setup', true); toast('Signed in. Your things are the same on every device now.'); } redraw();
  };
  const inside = a => {
    const say = h('p', { role: 'status' }), face = s => { const at = store.synced.at; say.textContent = s.now === 'busy' ? 'Syncing…' : s.now === 'bad' ? s.note : at ? `Up to date. Last synced ${new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'Not synced yet.'; }; face(sync.state);
    const stop = sync.onState(s => { if (!box.isConnected) return stop(); if (s.now === 'out') { toast(s.note); return draw(); } face(s); });
    const pw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, maxlength: 72, 'aria-label': 'New password', placeholder: 'At least 10 characters' });
    return [h('p', null, 'Signed in as ', h('b', null, a.email), '.'), say, h('div.row', null, btn('Sync now', () => sync.now()), btn('Sign out', async () => {
      if (await sure('Sign out?', 'Your things stay in your account. They also stay on this device unless you take them off.', 'Sign out')) { await sync.now(); const safe = sync.state.now === 'ok'; await sync.signOut(); if (safe && await sure('Take your things off this device too?', 'Good on a shared computer. They come back when you sign in again. Chats, documents and AI keys are not touched: "Delete everything on this device" removes those.', 'Take them off')) { store.forgetSynced(); store.setSynced(null); location.hash = ''; return location.reload(); } redraw(); }
    })), h('p.small', null, 'Your AI key, chats, council answers and documents are never synced. Add your key on each device.'),
    h('details', null, h('summary', null, 'Change password'), h('form.row', { async onsubmit(e) { e.preventDefault(); if (pw.value.length < 10) return toast('Use at least 10 characters.'); try { await sync.newPassword(pw.value); pw.value = ''; toast('Password changed.'); } catch (x) { toast(x.message); } } }, pw, h('button.btn', { type: 'submit' }, 'Change'))),
    h('details', null, h('summary', null, 'Delete my account'), h('p', null, 'Your account and everything in it are deleted straight away and can\'t be brought back. What is on this device stays.'), h('div.row', null, btn('Delete my account', async () => { if (!await sure('Delete your account?', 'This cannot be undone.', 'Delete my account')) return; try { await sync.remove(); toast('Your account is deleted.'); } catch (x) { toast(x.message); } redraw(); })))];
  };
  const outside = () => {
    let fresh = false; const mail = h('input', { type: 'email', autocomplete: 'username', maxlength: 200, required: true, placeholder: 'you@example.com' }), pw = h('input', { type: 'password', maxlength: 72, required: true }), main = h('button.btn.go', { type: 'submit' }), other = btn('', () => { fresh = !fresh; face(); }, 'quiet'), hint = h('p.small');
    const face = () => { main.textContent = fresh ? 'Make my account' : 'Sign in'; other.textContent = fresh ? 'I already have an account' : 'Make an account'; pw.autocomplete = fresh ? 'new-password' : 'current-password'; pw.placeholder = fresh ? 'At least 10 characters' : ''; note.textContent = ''; fill(hint, ...(fresh ? ['For people aged 18 or over. Keep your password safe: Jarvis can\'t send you a new one yet. ', h('a', { href: '#/privacy' }, 'What is stored, and where')] : ['You don\'t need an account. It keeps your things the same on all your devices. ', h('a', { href: '#/privacy' }, 'What is stored, and where')])); }; face();
    return [h('form', { novalidate: true, async onsubmit(e) {
      e.preventDefault(); const m = mail.value.trim(); if (!/^\S+@\S+\.\S+$/.test(m)) { note.textContent = 'Type your email address.'; return mail.focus(); } if (fresh ? pw.value.length < 10 : !pw.value) { note.textContent = fresh ? 'Use at least 10 characters. Three or four random words work well.' : 'Type your password.'; return pw.focus(); }
      main.disabled = true; note.textContent = fresh ? 'Making your account…' : 'Signing in…'; try { await (fresh ? sync.signUp : sync.signIn)(m, pw.value); pw.value = ''; await after(); } catch (x) { note.textContent = x.message; } finally { main.disabled = false; }
    } }, h('label.field', null, 'Email', mail), h('label.field', null, 'Password', pw), note, h('div.row', null, main, other)), hint];
  };
  const draw = () => { const a = store.account; fill(box, h('h2', null, 'Your account'), ...(a ? inside(a) : outside())); }; draw(); return box;
}
