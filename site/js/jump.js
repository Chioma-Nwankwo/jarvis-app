// "open council" or just "council" goes to that page. Anything else is a question.
import { SECTIONS } from './sections.js';
export function jump(text) { const t = text.toLowerCase().trim().replace(/^(?:go to|open|show(?: me)?)\s+(?:the\s+)?/, '').replace(/[.!?]+$/, ''); return SECTIONS.find(s => s.key === t || s.name.toLowerCase() === t)?.key ?? null; }
