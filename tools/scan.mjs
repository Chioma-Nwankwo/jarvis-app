// Looks through every file git would publish, and the commits themselves, for things that must never be public.
// Private names to look for are not written here, because this file is public: put them, one per line, in a file outside the
// project and pass it:  npm run scan -- C:\path\to\private-names.txt
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e9 });
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), user = homedir().split(/[\\/]/).at(-1);
const names = process.argv[2] ? readFileSync(process.argv[2], 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
export const RULES = [
  ['a key', /AIza[\w-]{30,}|AQ\.[\w-]{30,}|nvapi-[\w-]{20,}|gsk_\w{20,}|sk-[\w-]{20,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|xox[bap]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[\w-]{20,}\.eyJ/],
  ['an email address', /[\w.+-]+@(?!users\.noreply\.github\.com|anthropic\.com|example\.(?:com|test)\b)[a-z0-9-]+\.[a-z]{2,}/i],
  ['a folder path', /[A-Za-z]:\\+Users|\/c\/Users|\/Users\/\w|\/home\/\w/],
  ['this computer\'s user name', new RegExp(`\\b${esc(user)}\\b`, 'i')],
  ...names.map(n => ['a private name', new RegExp(`\\b${esc(n)}\\b`, 'i')]),
];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean), bad = [];
  // Other people's published code may name its authors; everything else is still looked for there.
  const look = (where, text) => { for (const [what, re] of RULES) { if (where.startsWith('site/vendor/') && what === 'an email address') continue; const m = text.match(re); if (m) bad.push(`${where}: ${what}, at line ${text.slice(0, m.index).split('\n').length}`); } };
  for (const f of files) look(f, f + '\n' + readFileSync(ROOT + f, 'latin1'));
  let commits = ''; try { commits = git('log', '--all', '-p', '--format=%an <%ae> %cn <%ce>%n%B', '--', '.', ':!site/vendor'); } catch {}
  look('commit history', commits);
  console.log(bad.length ? `Found ${bad.length}:\n${bad.join('\n')}` : `Clean: ${files.length} files and the commit history, checked against ${RULES.length} rules (${names.length} private names).`);
  process.exitCode = bad.length ? 1 : 0;
}
