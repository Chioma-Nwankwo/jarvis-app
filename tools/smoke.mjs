// Goes through the whole app in a real, hidden Chrome or Edge at iPhone size, with the pretend AI. No extra packages needed.
//   npm run smoke                 check everything
//   npm run smoke -- <folder>     also save a picture of each page there
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { seen } from './fake-ai.mjs';
import { SECTIONS } from '../site/js/sections.js';
const out = process.argv[2], exe = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
if (!exe) { console.error('No Chrome or Edge found. Set CHROME to its path.'); process.exit(2); }
if (out) mkdirSync(out, { recursive: true });
const site = await serve({ fake: true, pace: 2 }), dir = mkdtempSync(join(tmpdir(), 'jarvis-smoke-')), sleep = ms => new Promise(ok => setTimeout(ok, ms));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
let failed = 0; const problems = [], t0 = Date.now();
try {
  const ws = new WebSocket(await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(Error('Chrome did not start')), 15000); }));
  await new Promise(ok => ws.addEventListener('open', ok, { once: true }));
  let n = 0, session; const wait = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](Error(m.error.message)) : w[0](m.result); } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/status of (?:400|401|429)/.test(m.params.entry.text)) problems.push(m.params.entry.text); });
  const cdp = (method, params = {}, s = session) => new Promise((ok, no) => { wait.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, ...(s && { sessionId: s }) })); });
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }, null); session = (await cdp('Target.attachToTarget', { targetId, flatten: true }, null)).sessionId;
  for (const d of ['Page', 'Runtime', 'Log']) await cdp(d + '.enable');
  const size = (width, height, mobile = true) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile });
  const js = async code => { const r = await cdp('Runtime.evaluate', { expression: `(async()=>{const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],press=t=>{const b=$$('button,a,summary,label').filter(e=>e.offsetParent&&!e.closest('.side,.tabs')).find(e=>(e.getAttribute('aria-label')||e.textContent).trim()===t);if(!b)throw Error('No button: '+t);b.click()},type=(s,v)=>{const e=typeof s==='string'?$(s):s;if(!e)throw Error('No box: '+s);e.focus();e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? 'page error'); return r.result.value; };
  const until = async (code, what, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) if (await js(`return !!(${code})`)) return; throw Error('Waited too long for: ' + what); };
  const pic = async name => { if (!out) return; await sleep(200); writeFileSync(join(out, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')); };
  const open = async key => { await js(`location.hash='#/${key}'`); await until(`$('#app').dataset.page==='${key}'`, key); await sleep(40); };
  const check = async (name, f) => { try { await f(); console.log('ok    ' + name); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); } };
  // Nothing may stick out sideways, be too small to tap, or make an iPhone zoom in.
  const fits = async where => { const bad = await js(`const W=innerWidth,r=[];if(document.documentElement.scrollWidth>W||$('main').scrollWidth>$('main').clientWidth+1)r.push('wider than the screen');
    for(const e of $$('main *'))if(e.getClientRects().length&&!e.closest('.sr,pre,table')&&e.getBoundingClientRect().right>W+1)r.push('sticks out: '+e.tagName+'.'+e.className);
    if(W<1000)for(const e of $$('main button,main a.btn,main summary,main select,main input:not([type=checkbox],[type=radio],[type=file]),.tabs a'))if(e.offsetParent&&e.getBoundingClientRect().height<43.5)r.push('too small to tap: '+(e.textContent||e.placeholder).slice(0,30));
    if(W<1000)for(const e of $$('main input,main select,main textarea'))if(parseFloat(getComputedStyle(e).fontSize)<16)r.push('zooms on iPhone: '+e.tagName);return [...new Set(r)].slice(0,4)`); assert.ok(!bad.length, where + ': ' + bad.join(' | ')); };

  await size(375, 667); await cdp('Page.navigate', { url: site.url }); await until(`$('.setup h1')`, 'setup');
  await check('a new visitor is set up, a wrong key is refused, a right one works', async () => {
    await pic('01-welcome'); await fits('welcome'); await js(`press('Set up Jarvis')`); await js(`type('.setup input','Ada');type('.setup select','GH')`); await pic('02-you'); await fits('you'); await js(`press('Next')`);
    await js(`type('.setup input','Nursing');$$('.pick input')[1].click()`); await pic('03-work'); await fits('work'); await js(`press('Next')`); await pic('04-ai'); await fits('ai');
    await js(`press('Set up OpenRouter');type('input[type=password]','bad-key');press('Check and save')`); assert.match(await js(`return $('.svc form .small').textContent`), /Tick the box/);
    await js(`$('.svc form input[type=checkbox]').click();press('Check and save')`); await until(`/did not accept/.test($('.svc form .small').textContent)`, 'the refusal'); await pic('05-key');
    await js(`type('input[type=password]','test-key');press('Check and save')`); await until(`/ready, Ada/.test($('h1').textContent)`, 'ready'); await js(`press('Show me around')`); await until(`$('dialog.tour')`, 'tour'); await pic('06-tour');
    for (let i = 0; i < 4; i++) await js(`press('Next')`); await js(`press('Start using Jarvis')`); await until(`!$('dialog')`, 'the tour to close'); assert.equal(await js(`return $$('[data-tour]').length`), 0, 'still offers the tour');
  });
  await check('the Dashboard greets them, keeps to-dos and passes a question to Chat', async () => {
    assert.match(await js(`return $('.hero h1').textContent`), /Ada/); await js(`type('.card form input','Buy a stethoscope');press('Add')`); assert.match(await js(`return $('.list').textContent`), /stethoscope/); await fits('home'); await pic('07-dashboard');
    await js(`type('.ask input','What is a nurse?');press('Ask')`); await until(`/Second point/.test($('.log').textContent)`, 'an answer'); await pic('08-chat'); await fits('chat');
    assert.ok(!(await js(`return $('.log').textContent`)).includes('hidden thoughts')); const sent = JSON.stringify(seen.at(-1).body); for (const x of ['Ada', 'Ghana', 'Nursing', 'hybrid', 'stethoscope']) assert.ok(sent.includes(x), 'not told: ' + x);
  });
  await check('chat commands, a busy model, a used-up day and a stop', async () => {
    const say = async (t, want) => { await js(`type('.composer textarea',${JSON.stringify(t)});press('Send')`); await until(`${want}.test($('.log').lastElementChild.textContent)`, t); };
    const n = seen.length; await say('Remember that I like tea', '/I.ll remember: I like tea/'); assert.equal(seen.length, n, 'used AI for a command'); await say('BUSY now', '/your model was busy/'); await say('DAILY', '/today.s free messages/'); await pic('09-problem'); await fits('problem');
    await js(`type('.composer textarea','SLOW one');press('Send')`); await sleep(60); await js(`press('Stop')`); await until(`/Stopped/.test($('.log').lastElementChild.textContent)`, 'stop');
  });
  await check('hostile text from a model stays text', async () => { await js(`type('.composer textarea','EVIL');press('Send')`); await until(`/onerror/.test($('.log').lastElementChild.textContent)`, 'reply'); await sleep(100); assert.deepEqual(await js(`return [window.hacked??null,$$('.log img,.log script').length,$$('.log a').filter(a=>!/^https?:/.test(a.href)).length]`), [null, 0, 0]); });
  await check('the Council shows who did what and what held up', async () => {
    await open('council'); await js(`type('textarea','Is the sky green?');press('Ask the council')`); await until(`$('.verdict')`, 'the verdict'); await pic('10-council'); assert.match(await js(`return $('.verdict').textContent`), /Partly checked 2 of 3/); await js(`press('See who did what')`); await fits('council'); await pic('11-council-detail');
    assert.ok(!JSON.stringify(seen.filter(s => /answering a question together/.test(JSON.stringify(s.body)))).includes('Ada'), 'the council was told the name');
  });
  await check('Speaking gives a topic and a score', async () => { await open('speaking'); await fits('speaking'); await js(`press('Give me a question')`); await js(`type('textarea','too short');press('Get my score')`); assert.match(await js(`return $('main').textContent`), /at least 8 words/); await js(`type('textarea','I am proud of the garden I built with my neighbours last year.');press('Get my score')`); await until(`$('.score')`, 'a score'); await js(`$('.score').scrollIntoView()`); await pic('12-speaking'); assert.match(await js(`return $('.score').textContent`), /6.1/); await fits('score'); });
  await check('Interviews asks about their own job and about them', async () => { await open('interviews'); await js(`type('.tools select','job');press('Give me a question')`); await until(`/Job question/.test($('.big')?.textContent)`, 'a job question'); assert.match(await js(`return $('.eyebrow').textContent`), /Nursing/); await js(`type('textarea','I would stay calm, ask for help, and write down what happened afterwards.');press('Get my score')`); await until(`$('.score')`, 'a score'); await pic('13-interviews'); await fits('interviews'); const n = seen.length; await js(`press('Another question')`); await until(`$('.big')`, 'the next'); assert.equal(seen.length, n, 'asked the AI again for saved questions'); });
  await check('every section opens, explains itself and fits', async () => { for (const s of [...SECTIONS, { key: 'menu' }]) { await open(s.key); if (s.key === 'control') await until(`/Your key works/.test($('main').textContent)`, 'the key check'); await fits(s.key); if (s.key !== 'home' && s.key !== 'menu') assert.ok((await js(`return $('.head').textContent`)).includes(s.line ?? s.soon), s.key); if (s.soon) assert.match(await js(`return $('main').textContent`), /Coming soon/); await pic('20-' + s.key); } });
  await check('the smallest phones fit too', async () => { await size(320, 568); for (const k of ['home', 'chat', 'council', 'interviews', 'settings', 'menu']) { await open(k); await fits(k + ' at 320'); } await size(375, 667); });
  await check('a setup file brings everything back on a new device, without the key', async () => {
    await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir }, null); await open('settings'); await js(`press('Save a setup file')`);
    let f; for (let i = 0; !f && i < 100; i++) { await sleep(50); f = readdirSync(dir).find(n => /^jarvis-setup-.*\.json$/.test(n)); }
    assert.ok(f, 'no file was saved'); f = join(dir, f); const text = readFileSync(f, 'utf8'); assert.ok(text.includes('I like tea')); assert.ok(!text.includes('test-key')); assert.ok(!text.includes('Is the sky green'));
    // A second browser profile stands in for the new iPhone.
    const here = session, { browserContextId } = await cdp('Target.createBrowserContext', {}, null), phone = await cdp('Target.createTarget', { url: 'about:blank', browserContextId }, null);
    session = (await cdp('Target.attachToTarget', { targetId: phone.targetId, flatten: true }, null)).sessionId;
    try {
      for (const d of ['Page', 'Runtime', 'Log']) await cdp(d + '.enable'); await size(375, 667);
      await cdp('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1' });
      await cdp('Page.navigate', { url: site.url }); await until(`/Add to Home Screen/.test($('.setup')?.textContent)`, 'the Home Screen steps an iPhone gets first'); await pic('14-iphone-welcome'); await fits('iPhone welcome');
      const { result } = await cdp('Runtime.evaluate', { expression: `document.querySelector('input[type=file]')` }); await cdp('DOM.setFileInputFiles', { files: [f], objectId: result.objectId });
      await until(`/Connect an AI/.test($('h1').textContent)`, 'the key step'); await js(`press('Back')`); await js(`press('Back')`); assert.equal(await js(`return $('.setup input').value`), 'Ada');
    } finally { session = here; }
  });
  await check('on a laptop the command center answers, jumps and keeps to-dos', async () => {
    await size(1280, 800, false); await js(`location.hash='#/'`); await until(`$('.page-center .clock')`, 'the command center'); await fits('center'); assert.match(await js(`return $('.caption').textContent`), /Ada/); assert.equal(await js(`return $$('.page-center>canvas.cloud').length`), 1, 'the particle cloud did not draw'); await sleep(900); await pic('30-center');
    await js(`type('.page-center .col form.row input[maxlength="4000"]','What is a nurse?');press('Send')`); await until(`/Open in Chat/.test($('.caption').textContent)`, 'an answer'); assert.match(await js(`return $('.caption').textContent`), /Second point/); await pic('31-center-answer'); await fits('center answer');
    await js(`type('.page-center .col form.row input[maxlength="4000"]','remind me to call Sam');press('Send')`); await until(`/call Sam/.test($('.col .list').textContent)`, 'the to-do');
    await js(`type('.page-center .col form.row input[maxlength="4000"]','open council');press('Send')`); await until(`$('#app').dataset.page==='council'`, 'the jump'); await sleep(900); await pic('32-laptop-council'); await fits('laptop council');
    for (const s of [...SECTIONS, { key: 'menu' }]) { await open(s.key); await fits('laptop ' + s.key); } await size(1000, 700, false); await js(`location.hash='#/'`); await until(`$('.page-center')`, 'the small laptop'); await fits('small laptop'); await pic('34-small-laptop'); await size(375, 667); await until(`$('#app').dataset.page==='home'`, 'the phone layout');
  });
  await check('changing country turns Gemini off', async () => { await open('settings'); assert.ok(!/only paid Gemini/.test(await js(`return $('#ai').textContent`))); await js(`type('#you select','DE')`); assert.match(await js(`return $('#ai').textContent`), /only paid Gemini/); });
  await check('it is all still there after a reload, and without internet', async () => { await until(`navigator.serviceWorker.controller||await navigator.serviceWorker.ready`, 'the offline copy'); await cdp('Page.reload'); await sleep(300); await until(`$('#app main .page')`, 'the page'); await open('memory'); assert.match(await js(`return $('.list').textContent`), /I like tea/); await cdp('Network.enable'); await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); site.close(); await cdp('Page.reload'); await sleep(500); await until(`/I like tea/.test($('.list')?.textContent)`, 'the page offline'); problems.length = 0; });
  await check('the key can be removed, and then it is gone from the browser', async () => { await open('settings'); await js(`press('Remove my key')`); await js(`press('Remove')`); await sleep(80); assert.ok(!(await js(`return JSON.stringify({...localStorage})`)).includes('test-key')); });
  await check('it fits a laptop', async () => { await size(1280, 800, false); await open('home'); await fits('laptop'); await pic('30-laptop'); await open('settings'); await pic('31-laptop-settings'); });
  await check('the browser reported no errors', () => assert.deepEqual(problems.filter(p => !/ERR_(?:INTERNET|CONNECTION|FAILED)/.test(p)), []));
  ws.close();
} catch (e) { failed++; console.log('FAIL  ' + e.message); } finally { chrome.kill(); site.close(); }
console.log(failed ? `${failed} failed` : `All passed in ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(failed ? 1 : 0);
