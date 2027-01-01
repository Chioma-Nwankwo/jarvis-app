// Goes through the whole app in a real, hidden Chrome or Edge at iPhone size, with the pretend AI. No extra packages needed.
//   npm run smoke                 check everything
//   npm run smoke -- <folder>     also save a picture of each page there
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { serve } from './serve.mjs';
import { seen } from './fake-ai.mjs';
import { SECTIONS } from '../site/js/sections.js';
// The checks are split in two halves, each with its own browser and server, that run side by side.
const HALF = process.env.SMOKE_HALF;
if (!HALF) {
  const t = Date.now(), run = half => new Promise(ok => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { env: { ...process.env, SMOKE_HALF: half }, stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', d => { s += d; }); c.on('close', code => { process.stdout.write(s); ok(code); }); });
  const codes = await Promise.all([run('first'), run('second')]); console.log(codes.some(Boolean) ? 'Some checks failed' : `All passed in ${Math.round((Date.now() - t) / 1000)} s`); process.exit(codes.some(Boolean) ? 1 : 0);
}
let half = 'both';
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
  const until = async (code, what, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) if (await js(`return !!(${code})`)) return; throw Error('Waited too long for: ' + what + '. On screen: ' + (await js(`return $('main')?.innerText??''`)).replace(/\s+/g, ' ').slice(-300) + ' | ' + problems.join(' | ').slice(0, 300)); };
  const pic = async name => { if (!out) return; await sleep(200); writeFileSync(join(out, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).data, 'base64')); };
  const open = async key => { await js(`location.hash='#/${key}'`); await until(`$('#app').dataset.page==='${key.split('/')[0]}'`, key); await sleep(40); };
  const check = async (name, f) => { if (half !== 'both' && half !== HALF) return; try { await f(); console.log('ok    ' + name); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`); } };
  // Nothing may stick out sideways, be too small to tap, or make an iPhone zoom in.
  const fits = async where => { const bad = await js(`const W=innerWidth,r=[];if(document.documentElement.scrollWidth>W||$('main').scrollWidth>$('main').clientWidth+1)r.push('wider than the screen');
    for(const e of $$('main *'))if(e.getClientRects().length&&!e.closest('.sr,pre,table,.scene')&&e.getBoundingClientRect().right>W+1)r.push('sticks out: '+e.tagName+'.'+e.className);
    for(const w=document.createTreeWalker($('main'),NodeFilter.SHOW_TEXT);w.nextNode();){const t=w.currentNode.textContent.trim();if(/^(false|undefined|null|NaN)$|\\[object /.test(t))r.push('not words: '+t.slice(0,40))}
    if(W<1000)for(const e of $$('main button,main a.btn,main summary,main select,main input:not([type=checkbox],[type=radio],[type=file]),.tabs a'))if(e.offsetParent&&e.getBoundingClientRect().height<43.5)r.push('too small to tap: '+(e.textContent||e.placeholder).slice(0,30));
    if(W<1000)for(const e of $$('main input,main select,main textarea'))if(parseFloat(getComputedStyle(e).fontSize)<16)r.push('zooms on iPhone: '+e.tagName);return [...new Set(r)].slice(0,4)`); assert.ok(!bad.length, where + ': ' + bad.join(' | ')); };

  await size(375, 667); await cdp('Page.navigate', { url: site.url }); await until(`$('.setup h1')`, 'setup');
  await check('a new visitor is set up, a wrong key is refused, a right one works', async () => {
    await pic('01-welcome'); await fits('welcome'); await js(`press('Set up Jarvis')`); await js(`type('.setup input','Ada');type('.setup select','GH')`); await pic('02-you'); await fits('you'); await js(`press('Next')`);
    await js(`type('.setup input','Nursing');$$('.pick input')[1].click()`); await pic('03-work'); await fits('work'); await js(`press('Next')`); await pic('04-ai'); await fits('ai');
    await js(`press('Set up OpenRouter');type('input[type=password]','bad-key');press('Check and save')`); assert.match(await js(`return $('.svc form .small').textContent`), /Tick the box/);
    await js(`$('.svc form input[type=checkbox]').click();press('Check and save')`); await until(`/did not accept/.test($('.svc form .small').textContent)`, 'the refusal'); await pic('05-key');
    await js(`type('input[type=password]','test-key');press('Check and save')`); await until(`/ready, Ada/.test($('h1').textContent)`, 'ready'); await js(`press('Show me around')`); await until(`$('dialog.tour')`, 'tour'); await pic('06-tour');
    for (let i = 0; i < 5; i++) await js(`press('Next')`); await js(`press('Start using Jarvis')`); await until(`!$('dialog')`, 'the tour to close'); assert.equal(await js(`return $$('[data-tour]').length`), 0, 'still offers the tour');
  });
  half = 'first';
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
  await check('every section opens, explains itself and fits', async () => { for (const s of [...SECTIONS, { key: 'menu' }]) { await open(s.key); if (s.key === 'control') await until(`/Your key works/.test($('main').textContent)`, 'the key check'); await fits(s.key); if (!['home', 'menu', 'map'].includes(s.key)) assert.ok((await js(`return $('.head').textContent`)).includes(s.line ?? s.soon), s.key); if (s.soon) assert.match(await js(`return $('main').textContent`), /Coming soon/); await pic('20-' + s.key); } });
  await check('the smallest phones fit too', async () => { await size(320, 568); for (const k of ['home', 'chat', 'council', 'interviews', 'jobs', 'trading', 'trading/new', 'documents', 'research', 'insights', 'skills', 'skillmap', 'settings', 'menu', 'privacy']) { await open(k); await fits(k + ' at 320'); } await size(375, 667); });
  half = 'second';
  await check('the 3D map draws, looks around and opens a section', async () => {
    await open('map'); await until(`$('canvas.world')`, 'the map'); await sleep(2200); await pic('40-map'); const near = `$$('.beacon:not(.away)').filter(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}).map(e=>e.textContent)`, a = await js(`return ${near}`); assert.ok(a.length >= 1, 'no labels in view');
    const drag = async (type, x) => cdp('Input.dispatchMouseEvent', { type, x, y: 300, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await drag('mousePressed', 320); for (let x = 300; x > 20; x -= 20) { await drag('mouseMoved', x); await sleep(16); } await drag('mouseReleased', 20); await sleep(900); const b = await js(`return ${near}`); assert.notDeepEqual(a, b, 'dragging did not look around'); await pic('41-map-turned');
    await js(`$$('.beacon').find(e=>/Jobs/.test(e.textContent)).click()`); await until(`$('#app').dataset.page==='jobs'`, 'the jump');
  });
  await check('Jobs finds, filters, picks and saves, with dates', async () => {
    await open('jobs'); assert.equal(await js(`return $('main form input').value`), 'Nursing'); await js(`type('main form input','nurse');type('main form select','GB');press('Find jobs')`); await until(`/more jobs are not hybrid/.test($('main').textContent)`, 'the hidden jobs'); await js(`press('Show them too')`); await until(`$('.job')`, 'jobs'); await pic('42-jobs'); await fits('jobs found'); const text = await js(`return $('main').textContent`); assert.match(text, /Posted .* \((in the last|yesterday|\d)/); assert.match(text, /1 older one/); assert.ok(!/Old Nurse Job/.test(text));
    await js(`press('Pick the best for me')`); await until(`/Best for you/.test($('main').textContent)`, 'the picks'); await js(`$('.job button').click()`); await open('jobs/saved'); await js(`type('.job select','applied')`); await until(`/Applied \\(1\\)/.test($('main').textContent)`, 'the new step'); await pic('43-jobs-saved'); await fits('saved jobs');
  });
  await check('Trading tests an idea, practises it, and Review shows the trade', async () => {
    await open('trading/new'); await fits('trade editor'); await pic('44-trade-editor'); await open('trading'); await js(`press('Buy the dip')`); await until(`/Test on past prices/.test($('main').textContent)`, 'the idea'); await js(`press('Test on past prices')`); await until(`$('.chart svg')`, 'the result', 15000); await pic('45-trading'); await fits('trade result'); await size(1280, 800, false); await js(`$('.chart').scrollIntoView({block:'center'})`); await pic('45-trading-laptop'); await fits('laptop trade result'); await size(375, 667); await js(`$('.chart').scrollIntoView({block:'center'})`); await pic('45-trading-chart'); assert.match(await js(`return $('main').textContent`), /Fake money only/);
    await js(`press('Practise on new prices')`); await js(`press('Start')`); await until(`/Practising now/.test($('main').textContent)&&!$('.wait')`, 'the practice run'); assert.ok(!(await js(`return $$('button').some(b=>b.textContent==='Edit')`)), 'rules can be changed while it runs');
    await open('review'); await until(`$('.shots svg rect')`, 'a picture in the list'); await pic('46-review-list'); await fits('review list'); await js(`$('.shots a').click()`); await until(`$('.strip svg rect')`, 'the candles'); await pic('46-review'); await fits('review'); await js(`$('.pick input').click();type('textarea','I waited for the rule.');press('Save')`); await open('review'); await until(`/1 reviewed: 1 good/.test($('main').textContent)`, 'the review');
  });
  await check('Order flow: an idea, its pictures, the footprint, and changing the rules', async () => {
    await open('trading'); await js(`$$('.chip').find(b=>/VWAP/.test(b.textContent)).click()`); await until(`/Test on past prices/.test($('main').textContent)`, 'the idea'); await js(`press('Test on past prices')`); await until(`$('.chart svg')`, 'the result', 15000); await js(`$$('a').find(a=>/See pictures/.test(a.textContent)).click()`);
    await until(`$$('.shots svg polyline').length`, 'a picture with the VWAP'); await js(`$$('.shots a').find(a=>/VWAP pullback/.test(a.textContent)).click()`); await until(`$('.levels')&&$$('.strip svg').length===2`, 'the order flow pictures'); await fits('order flow review'); await pic('47-flow-review');
    await js(`press('Open up the signal candle')`); await until(`$('.prints tbody tr')`, 'the footprint'); await fits('footprint'); await js(`$('.prints').scrollIntoView({block:'center'})`); await pic('47-footprint'); await size(1280, 900, false); await js(`$('.candles').scrollIntoView({block:'start'})`); await pic('47-flow-laptop'); await fits('laptop order flow'); await size(320, 568); await fits('order flow at 320'); await size(375, 667);
    await js(`$('.pick input').click();type('textarea','Sellers were still pushing.');press('Save')`); await open('trading'); await js(`$$('a.card').find(a=>/VWAP pullback/.test(a.textContent)).click()`); await until(`/Sellers were still pushing/.test($('main').textContent)`, 'the note beside the rules');
    await js(`press('Edit')`); await until(`$('.rule')`, 'the editor'); await js(`press('Add another rule')`); await pic('47-flow-editor'); await fits('order flow editor'); await js(`press('Save')`); await until(`/Test on past prices/.test($('main').textContent)&&!$('.rule')`, 'the saved idea'); await js(`press('Test on past prices')`); await until(`/Before you changed the rules/.test($('main').textContent)`, 'the old result', 15000); await fits('the old result');
  });
  await check('Documents reads a PDF here and answers from it', async () => {
    const s = 'BT /F1 18 Tf 40 700 Td (You can return an item within 30 days of delivery.) Tj ET', o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 600 800]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${s.length}>>stream\n${s}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']; let p = '%PDF-1.4\n'; const at = o.map((x, i) => { const n = p.length; p += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), x = p.length;
    p += `xref\n0 6\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`; const f = join(dir, 'returns.pdf'); writeFileSync(f, p);
    await open('documents'); await fits('documents'); const { result } = await cdp('Runtime.evaluate', { expression: `document.querySelector('input[type=file]')` }); await cdp('DOM.setFileInputFiles', { files: [f], objectId: result.objectId }); await until(`/returns.pdf/.test($('.card h2')?.textContent)`, 'the PDF', 15000); assert.match(await js(`return $('.reading').textContent`), /within 30 days of delivery/);
    await js(`type('.card form input','How long do I have?');press('Ask')`); await until(`/See the parts/.test($('main').textContent)`, 'the answer'); await pic('47-document'); await fits('document');
  });
  await check('Research, Skills, Skill Map and Insights work', async () => {
    await open('research'); await js(`type('main form input','solar energy');press('Add topic')`); await until(`$('.found a')`, 'the news'); assert.ok(!(await js(`return $('.found').innerHTML`)).includes('javascript:')); await js(`press('Studies')`); await until(`/Journal of Things/.test($('.found')?.textContent)`, 'the studies'); await js(`press('News')`); await until(`$('.found')`, 'the news'); await js(`press('Sum it up for me')`); await until(`/titles/.test($('main .card .small')?.textContent)`, 'the summary'); await pic('48-research'); await fits('research topic');
    await open('skills/notes'); await js(`type('textarea','Meeting: email clinic by Fri, book room');press('Do it')`); await until(`$('input[type=checkbox][value^=Email]')`, 'the tasks'); await pic('49-skills'); await fits('a task'); await js(`press('Add these to my to-dos')`); await until(`/Email the clinic/.test($('.list')?.textContent)`, 'the to-dos');
    await open('skillmap'); await js(`press('Make my map for Nursing')`); await until(`$('.abil')`, 'the map'); await js(`type('.abil select','have')`); await until(`/You have 1 of 16/.test($('main').textContent)`, 'the count'); await pic('50-skillmap'); await fits('skill map'); await open('insights'); await until(`$('.chart svg')`, 'the charts'); await js(`$('.chart').scrollIntoView({block:'center'})`); await pic('51-insights'); await fits('insights');
  });
  await check('an account keeps two devices the same, and never gets the key', async () => {
    await open('settings'); await js(`press('Make an account');type('#account input[type=email]','ada@example.test');type('#account input[type=password]','short');press('Make my account')`); assert.match(await js(`return $('#account').textContent`), /at least 10/); await js(`type('#account input[type=password]','three random words');press('Make my account')`); await until(`/Up to date/.test($('#account').textContent)`, 'the first sync'); await js(`$('#account').scrollIntoView()`); await pic('52-account'); await fits('account'); await open('privacy'); await fits('privacy'); await pic('53-privacy');
    const here = session, { browserContextId } = await cdp('Target.createBrowserContext', {}, null), other = await cdp('Target.createTarget', { url: 'about:blank', browserContextId }, null); session = (await cdp('Target.attachToTarget', { targetId: other.targetId, flatten: true }, null)).sessionId;
    try { for (const d of ['Page', 'Runtime', 'Log']) await cdp(d + '.enable'); await size(375, 667); await cdp('Page.navigate', { url: site.url }); await until(`$('.setup h1')`, 'setup'); await js(`press('I have an account')`); await until(`$('#account')`, 'the account card'); await js(`type('#account input[type=email]','ada@example.test');type('#account input[type=password]','three random words');press('Sign in')`); await until(`/Up to date/.test($('#account').textContent)`, 'the sync'); await open('home'); assert.match(await js(`return $('main').textContent`), /Ada/); assert.match(await js(`return $('main').textContent`), /Email the clinic/); assert.ok(!(await js(`return JSON.stringify({...localStorage})`)).includes('test-key')); } finally { session = here; }
  });
  half = 'first';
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
    for (const s of [...SECTIONS, { key: 'menu' }]) { await open(s.key); await fits('laptop ' + s.key); if (s.key === 'map') { await sleep(2200); await pic('33-laptop-map'); } } await size(1000, 700, false); await js(`location.hash='#/'`); await until(`$('.page-center')`, 'the small laptop'); await fits('small laptop'); await pic('34-small-laptop'); await size(375, 667); await until(`$('#app').dataset.page==='home'`, 'the phone layout');
  });
  await check('changing country turns Gemini off', async () => { await open('settings'); assert.ok(!/only paid Gemini/.test(await js(`return $('#ai').textContent`))); await js(`type('#you select','DE')`); assert.match(await js(`return $('#ai').textContent`), /only paid Gemini/); });
  await check('it is all still there after a reload, and without internet', async () => { await until(`navigator.serviceWorker.controller||await navigator.serviceWorker.ready`, 'the offline copy'); await cdp('Page.reload'); await sleep(300); await until(`$('#app main .page')`, 'the page'); await open('memory'); assert.match(await js(`return $('.list').textContent`), /I like tea/); await cdp('Network.enable'); await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); site.close(); await cdp('Page.reload'); await sleep(500); await until(`/I like tea/.test($('.list')?.textContent)`, 'the page offline'); problems.length = 0; });
  await check('the key can be removed, and then it is gone from the browser', async () => { await open('settings'); await js(`press('Remove my key')`); await js(`press('Remove')`); await sleep(80); assert.ok(!(await js(`return JSON.stringify({...localStorage})`)).includes('test-key')); });
  await check('it fits a laptop', async () => { await size(1280, 800, false); await open('home'); await fits('laptop'); await pic('30-laptop'); await open('settings'); await pic('31-laptop-settings'); });
  half = 'both';
  await check('the browser reported no errors', () => { const l = problems.filter(p => !/ERR_(?:INTERNET|CONNECTION|FAILED)/.test(p)); assert.equal(l.length, 0, l.join(' | ').replace(/\s*\n\s*/g, ' < ').slice(0, 600)); });
  ws.close();
} catch (e) { failed++; console.log('FAIL  ' + e.message); } finally { chrome.kill(); site.close(); }
console.log(`      ${HALF} half: ${failed} failed, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(failed ? 1 : 0);
