# Jarvis

Your own AI helper, in the browser. Ask it questions, practise for job interviews, and let it remember things for you. It works on a phone and can be added to the Home Screen.

On a laptop it opens as a command center: your numbers and to-dos on one side, voice and shortcuts on the other, and the AI that is answering in the middle.

Try it: https://jarvis-chioma.vercel.app

You bring your own free AI key. There is no account, no tracking and no server: your details stay in your browser, and your key goes only to the AI service it belongs to.

## What works

| Section | What it does |
|---|---|
| Dashboard | Your day at a glance. |
| Chat | Ask Jarvis anything, by typing or talking. |
| Council | Ask a hard question. One AI model answers, others check it, and you get one reply. |
| Speaking | Practise speaking out loud and get a score with tips. |
| Interviews | Practise real interview questions for your job. |
| Memory | Things you told Jarvis to remember. You can delete any of them. |
| Control Room | Shows what is working and what is not. |
| Settings | Change your name, job, AI model and key, or copy your setup to another device. |

Coming later: optional accounts with syncing, jobs in any field, and a place to test trading ideas with fake money.

## AI services

| Service | Good to know |
|---|---|
| OpenRouter | The easiest start. One key gives free models from several makers, so the Council works. |
| Groq | Very fast. Its agreement says it is not for consumer use, so read it first. |
| Gemini | Google allows only its paid service for people in the EEA, Switzerland and the UK, so Jarvis doesn't offer it there. |

All three are for people aged 18 or over, and each has its own terms and free limits. Free services may use what you type, so don't send anything private.

## Run it yourself

You need Node 22 or newer. There is nothing to install.

```
npm start        # the real app, at http://localhost:4173
npm run fake     # the same app with a pretend AI, at http://localhost:4174 (the key is test-key)
npm test         # quick checks
npm run smoke    # goes through the whole app in a hidden Chrome or Edge at phone and laptop size
```

`site/` is the whole website: plain HTML, CSS and JavaScript. Any static host can serve it; `vercel.json` sets the security headers on Vercel.

## Your privacy

- Your key is stored in this browser only. It is never in the setup file, and "Remove my key" deletes it.
- In Chat, your name, country, job field, way of working, memories and open to-dos go to your AI service with each question. The Council is not told your name or memories.
- Talking uses your browser's own speech service, which may send sound to its maker, such as Apple or Google.

Fonts: Fraunces and IBM Plex Sans, under the SIL Open Font License ([site/fonts/LICENSE.txt](site/fonts/LICENSE.txt)).
