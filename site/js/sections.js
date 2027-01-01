// Every section: its name, one simple sentence, and whether it works yet. `soon` is what the page says until it does.
// To add a section, add it here, and to PAGES in app.js once it works.
export const SECTIONS = [
  { key: 'home', name: 'Dashboard', icon: 'home', line: 'Your day at a glance.' },
  { key: 'chat', name: 'Chat', icon: 'message', line: 'Ask Jarvis anything, by typing or talking.' },
  { key: 'council', name: 'Council', icon: 'council', line: 'Ask a hard question. One AI model answers, others check it, and you get one reply.' },
  { key: 'speaking', name: 'Speaking', icon: 'mic', line: 'Practise speaking out loud and get a score with tips.' },
  { key: 'interviews', name: 'Interviews', icon: 'target', line: 'Practise real interview questions for your job.' },
  { key: 'memory', name: 'Memory', icon: 'book', line: 'Things you told Jarvis to remember. You can delete any of them.' },
  { key: 'control', name: 'Control Room', icon: 'term', line: 'Shows what is working and what is not.' },
  { key: 'settings', name: 'Settings', icon: 'settings', line: 'Change your name, job, AI model and key.' },
  { key: 'jobs', name: 'Jobs', icon: 'briefcase', soon: 'Will find jobs that match your field, country and way of working.' },
  { key: 'trading', name: 'Trading', icon: 'chart', soon: 'Will let you build a trading idea and test it with fake money. No real money, ever.' },
  { key: 'review', name: 'Review', icon: 'check', soon: 'Will let you look back at each practice trade and decide if it was a good one.' },
  { key: 'documents', name: 'Documents', icon: 'file', soon: 'Will let you add a file and ask questions about it.' },
  { key: 'insights', name: 'Insights', icon: 'pulse', soon: 'Will show charts of how you use Jarvis.' },
  { key: 'research', name: 'Research', icon: 'flask', soon: 'Will keep track of topics you care about.' },
  { key: 'skills', name: 'Skills', icon: 'activity', soon: 'Will have ready-made tasks Jarvis can do for you.' },
  { key: 'skillmap', name: 'Skill Map', icon: 'grid', soon: 'Will show the skills you have and the ones to learn next.' },
];
export const section = key => SECTIONS.find(s => s.key === key);
