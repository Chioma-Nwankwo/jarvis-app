# Jarvis (public app): rules for coding sessions

A static website anyone can use with their own AI key. Plain ES modules in `site/`: no framework, no build step, no dependencies. `README.md` says how to run it.

## Before and after every change
1. `git status` first. If there are changes you didn't make, stop and ask.
2. `npm test` and `npm run smoke` must pass. Add a test for each bug you fix.
3. Before every push: `npm run scan -- <private names file>`. Keep that file outside this folder. This repo is public, history included.

## Never
- Put a real key, email, folder path or private name in code, tests, commits or screenshots. Test with `npm run fake`, or let the person type their own key into the page.
- Send a person's AI key anywhere but the service it belongs to. Never log it, put it in a URL, export it or sync it.
- Add a third-party script, inline script or inline style, use `innerHTML`, or loosen the Content-Security-Policy. It is in `site/index.html` and `vercel.json`: keep them the same. AI text goes through `markdown.js`.
- Use a paid model by default. On OpenRouter only ids ending in `:free` (and `openrouter/free`) are allowed.
- Show made-up data. A part that isn't ready says "Coming soon".

## How it fits together
- `js/store.js` is the only file that saves anything. Every record has an `id` and `updated`, and deletions leave a marker, so accounts and syncing can be added there later.
- `js/ai.js` is the only file that talks to AI services. Recheck their terms and limits in the official docs before changing what the page says about them. Google allows only its paid service for people in the EEA, Switzerland and the UK (`countries.js`).
- `js/sections.js` lists every section and its one sentence. `js/pages/` has one file per page.
- From 1000 px wide, `#/` is the command center (`pages/center.js`) and every other page is a panel beside the menu. Narrower screens start on the Dashboard with the tab bar. `js/cloud.js` draws the particles with WebGL and falls back to the ring in `js/orb.js`. `js/today.js` has the numbers, calendar and to-do list that both first screens share.
- A new file in `site/` must be added to the list in `sw.js`. A test checks.

## Design
Every colour is a variable in `site/css/theme.css`; never write one anywhere else. Phone first: check 320 and 375 px, then 1000 and 1280 px, tap sizes of 44 px, and text boxes of at least 16 px. Typing must always work where talking does. Words are short and plain.
