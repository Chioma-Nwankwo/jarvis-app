# Jarvis (public app): rules for coding sessions

A static website anyone can use with their own AI key. Plain ES modules in `site/`, three small server functions in `api/`: no framework, no build step, no packages to install. `README.md` says how to run it.

## Before and after every change
1. `git status` first. If there are changes you didn't make, stop and ask.
2. `npm test` and `npm run smoke` must pass. Add a test for each bug you fix.
3. Before every push: `npm run scan -- <private names file>`. Keep that file outside this folder. This repo is public, history included.

## Never
- Put a real key, email, folder path or private name in code, tests, commits or screenshots. Test with `npm run fake`, or let the person type their own key into the page.
- Send a person's AI key anywhere but the service it belongs to. Never log it, put it in a URL, export it or sync it.
- Add a third-party script, inline script or inline style, use `innerHTML`, or loosen the Content-Security-Policy. The one exception is Mozilla's PDF.js in `site/vendor/`, unchanged from its release and loaded only when someone adds a PDF. It is in `site/index.html` and `vercel.json`: keep them the same. AI text goes through `markdown.js`.
- Use a paid model by default. On OpenRouter only ids ending in `:free` (and `openrouter/free`) are allowed.
- Show made-up data. A part that isn't ready says "Coming soon".
- Sync or export AI keys, chats, council answers, documents or the sign-in itself.
- Use real money, or call anything in Trading advice. Every job shows when it was posted and links to its source.

## How it fits together
- `js/store.js` is the only file that saves anything. Every record has an `id` and `updated`, and deletions leave a marker. `SYNCED` names the collections that go to an account.
- `js/ai.js` is the only file that talks to AI services. Recheck their terms and limits in the official docs before changing what the page says about them. Google allows only its paid service for people in the EEA, Switzerland and the UK (`countries.js`).
- `js/places.js` lists every other outside address. The Content-Security-Policy must name the same ones; a test checks.
- `js/sync.js` keeps an account in step: pull what is new, then push what changed, newest wins. `supabase/schema.sql` is the database: change it there as a migration first. People can only read their own rows and can only write through `push`.
- `js/trade.js` is the practice-trading engine. It acts on closed candles and enters at the next open. The tests prove it never looks ahead: keep them.
- `js/replay.js` has the sums for trades taken by hand (`pages/replay.js`). It offers only prices up to the end of 2024, so that newer ones stay unseen for testing rules. `COSTS` in `trade.js` has the kinds of cost; the exchange fee is the default.
- `js/hands.js` is hands-free. Words heard before the name must never be kept, shown or sent; a check in the smoke run proves it.
- A YouTube key and a calendar's secret address are secrets like the AI keys: `store.setKey`, never a setting. `api/calendar.js` may reach only Google Calendar. YouTube's rules forbid working out new numbers from its data or keeping it.
- `js/usnews.js` has typed-in dates for one year. Add the next year from the official pages it links to.
- `js/schedule.js` runs tasks on a timetable, only while the app is open.
- `js/flow.js` has the order flow sums (delta, CVD, VWAP, value area, footprint), from the buy and sell volumes in the public candles. A rule compares a candle with the day's levels from before it.
- `js/world.js` is the 3D map. Without WebGL the page is a plain list.
- In pages use `add()` and `fill()` from `js/ui.js`, not the browser's `append` and `replaceChildren`, which write lists and `false` out as text.
- `js/sections.js` lists every section and its one sentence. `js/pages/` has one file per page.
- From 1000 px wide, `#/` is the command center (`pages/center.js`) and every other page is a panel beside the menu. Narrower screens start on the Dashboard with the tab bar. `js/cloud.js` draws the particles with WebGL and falls back to the ring in `js/orb.js`. `js/today.js` has the numbers, calendar and to-do list that both first screens share.
- A new file in `site/` must be added to the list in `sw.js`. A test checks.

## Design
Every colour is a variable in `site/css/theme.css`; never write one anywhere else. Phone first: check 320 and 375 px, then 1000 and 1280 px, tap sizes of 44 px, and text boxes of at least 16 px. Typing must always work where talking does. Words are short and plain.
