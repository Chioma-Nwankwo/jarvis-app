// Every section: its name, one simple sentence, and whether it works yet. `soon` is what the page says until it does.
// To add a section, add it here, and to PAGES in app.js once it works.
export const SECTIONS = [
  { key: 'home', name: 'Dashboard', icon: 'home', line: 'Your day at a glance.' },
  { key: 'chat', name: 'Chat', icon: 'message', line: 'Ask Jarvis anything, by typing or talking.' },
  { key: 'council', name: 'Council', icon: 'council', line: 'Ask a hard question. One AI model answers, others check it, and you get one reply.' },
  { key: 'speaking', name: 'Speaking', icon: 'mic', line: 'Practise speaking out loud and get a score with tips.' },
  { key: 'interviews', name: 'Interviews', icon: 'target', line: 'Practise real interview questions for your job.' },
  { key: 'jobs', name: 'Jobs', icon: 'briefcase', line: 'Finds jobs that match your field, country and way of working.' },
  { key: 'skillmap', name: 'Skill Map', icon: 'grid', line: 'Shows the skills you have and the ones to learn next.' },
  { key: 'skills', name: 'Skills', icon: 'activity', line: 'Ready-made tasks Jarvis can do for you.' },
  { key: 'documents', name: 'Documents', icon: 'file', line: 'Add a file and ask questions about it.' },
  { key: 'research', name: 'Research', icon: 'flask', line: 'Keeps track of topics you care about.' },
  { key: 'trading', name: 'Trading', icon: 'chart', line: 'Build a trading idea and test it with fake money. No real money, ever.' },
  { key: 'review', name: 'Review', icon: 'check', line: 'Look back at each practice trade and decide if it was a good one.' },
  { key: 'insights', name: 'Insights', icon: 'pulse', line: 'Charts of how you use Jarvis.' },
  { key: 'memory', name: 'Memory', icon: 'book', line: 'Things you told Jarvis to remember. You can delete any of them.' },
  { key: 'control', name: 'Control Room', icon: 'term', line: 'Shows what is working and what is not.' },
  { key: 'settings', name: 'Settings', icon: 'settings', line: 'Change your name, job, AI model and key.' },
  { key: 'map', name: 'Map', icon: 'map', line: 'Every part of Jarvis in one 3D view.' },
];
export const section = key => SECTIONS.find(s => s.key === key);
