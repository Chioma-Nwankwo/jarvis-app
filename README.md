# Jarvis

Your own AI helper, in the browser. Ask it questions, practise for job interviews, and let it remember things for you. It works on a phone and can be added to the Home Screen.

On a laptop it opens as a command center: your numbers and to-dos on one side, voice and shortcuts on the other, and the AI that is answering in the middle.

Try it: https://jarvis-chioma.vercel.app

You bring your own free AI key. There is no tracking. Your details stay in your browser unless you make an account, and your key goes only to the AI service it belongs to.

## What works

| Section | What it does |
|---|---|
| Dashboard | Your day at a glance: a spoken briefing, the weather, your calendar and your to-dos. |
| Chat | Ask Jarvis anything, by typing or talking. Hands-free: say "Jarvis", then your question, on any page. |
| Council | Ask a hard question. One AI model answers, others check it, and you get one reply. |
| Speaking | Practise speaking out loud and get a score with tips. |
| Interviews | Practise real interview questions for your job, and see your score for each topic. |
| Jobs | Finds jobs in any field, with the date each was posted, and keeps track of the ones you apply for. |
| Skill Map | The skills your job asks for: the ones you have, and what to learn next. |
| Skills | Ready-made tasks, such as a cover letter or a plan for the day, and your own. Some can run on a timetable while Jarvis is open. |
| Documents | Add a PDF, Word or text file and ask questions about it. The file stays on your device. |
| Research | News, studies and tech talk about a topic, with dates and links. Also popular new GitHub projects, and small YouTube channels that do well. |
| Trading | Build a trading idea and test it on real past prices with fake money. Or trade past prices yourself, one candle at a time, and see what costs do to the result. Shows when big US news comes out. Never real money, and not advice. |
| Review | Look back at each practice trade on a chart and say if it was a good one. |
| Insights | Charts of how you use Jarvis and how your scores change. |
| Map | Everything in Jarvis, in 3D. |
| Memory | Things you told Jarvis to remember. You can delete any of them. |
| Control Room | Shows what is working and what is not. |
| Settings | Change your name, job, AI model and key, make an account, or copy your setup to another device. |

## Where the information comes from

| For | From | Key needed |
|---|---|---|
| Jobs | [Himalayas](https://himalayas.app/jobs) (remote, worldwide), [Arbeitnow](https://www.arbeitnow.com) (Germany, UK, France, Netherlands, Switzerland), [Arbetsförmedlingen](https://arbetsformedlingen.se) (Sweden) | No |
| More on-site jobs | [Adzuna](https://developer.adzuna.com), if `ADZUNA_ID` and `ADZUNA_KEY` are set on the server | Free key |
| Prices | [Binance public market data](https://data-api.binance.vision) | No |
| Weather | [Open-Meteo](https://open-meteo.com), for a town you type | No |
| US news dates | The calendars of the [BLS](https://www.bls.gov/schedule/2027/home.htm), [BEA](https://www.bea.gov/news/schedule) and [Federal Reserve](https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm), typed into `site/js/usnews.js` for 2027 | No |
| Popular projects | [GitHub's public search](https://docs.github.com/en/rest/search/search), through `api/trending.js` | No |
| Calendar | Your own Google Calendar, read only, through `api/calendar.js`, which keeps nothing | Its secret address |
| YouTube channels | [YouTube Data API](https://developers.google.com/youtube/v3) | Your own free key |
| Research | [GDELT](https://www.gdeltproject.org), [Crossref](https://www.crossref.org), [Hacker News search](https://hn.algolia.com) | No |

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
npm run fake     # the same app with a pretend AI and pretend services, at http://localhost:4174 (the key is test-key)
npm test         # quick checks
npm run smoke    # goes through the whole app in a hidden Chrome or Edge at phone and laptop size
```

`site/` is the whole website: plain HTML, CSS and JavaScript. Any static host can serve it, except for the job search, which is one small function in `api/jobs.js`. `vercel.json` sets the security headers on Vercel. `supabase/schema.sql` is the whole database behind accounts.

## Your privacy

The app's own [privacy page](https://jarvis-chioma.vercel.app/#/privacy) has the full list.

- An account is optional. It syncs your details, memories, to-dos, scores, saved jobs, skills, topics, trading ideas and reviews through Supabase, in Ireland. AI keys, chats, council answers and documents are never synced. You can delete the account and everything in it from Settings.
- Your key is stored in this browser only. It is never in the setup file, and "Remove my key" deletes it.
- In Chat, your name, country, job field, way of working, memories and open to-dos go to your AI service with each question. The Council is not told your name or memories.
- A YouTube key and a calendar's secret address are kept like the AI key. The calendar address passes through this website each time, because Google doesn't let a web page ask directly; no copy is kept.
- Hands-free listens only while it is on and Jarvis is open in front of you. Words before its name are thrown away.
- Talking uses your browser's own speech service, which may send sound to its maker, such as Apple or Google.

Fonts: Fraunces and IBM Plex Sans, under the SIL Open Font License ([site/fonts/LICENSE.txt](site/fonts/LICENSE.txt)). PDF reading: Mozilla's PDF.js 6.5.438, under the Apache License 2.0 ([site/vendor/LICENSE.txt](site/vendor/LICENSE.txt)).
