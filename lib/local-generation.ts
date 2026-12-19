import { type Category, type Decision, type GenerationRequest } from './contracts';

export function detectCategory(idea: string): Category {
  if (/\b(video|film|reel|animation)\b/i.test(idea)) return 'Video';
  if (/\b(image|photo|photograph|illustration|picture|poster|logo)\b/i.test(idea)) return 'Images';
  if (/\b(app|website|code|software|dashboard|palindrome|anagram|function|python|javascript)\b/i.test(idea)) return 'Code';
  if (/\b(research|compare|analysis|sources)\b/i.test(idea)) return 'Research';
  if (/\b(email|essay|write|writing|letter|blog)\b/i.test(idea)) return 'Writing';
  return 'Anything';
}

// Deliberately deterministic: this is a guided fallback, not offline AI.
export function generateLocally(request: GenerationRequest): Decision {
  const { idea, preferences: p } = request;
  const category = request.category === 'Anything' ? detectCategory(idea) : request.category;
  const palindrome = /\bpalindrome\b/i.test(idea);
  const anagram = /\banagrams?\b/i.test(idea);
  const languageInRequest = /\b(python|javascript|typescript|java|c\+\+|ruby|rust|go|swift|kotlin|c#)\b/i.test(idea);
  const languageAnswer = request.answers.find(a => /language/i.test(a.question))?.answer;
  if ((palindrome || anagram) && !languageInRequest && !languageAnswer && p.codeLanguage === 'Ask when needed' && !request.finalize && p.clarification === 'Ask when essential') {
    return { status: 'clarify', category: 'Code', intent: `Write ${palindrome ? 'a palindrome checker' : 'an anagram checker'}.`, prompt: '', questions: [{ id: 'language', question: 'Which programming language should the code use?', reason: 'The language determines the implementation and examples.', options: ['Python', 'JavaScript', 'Java', 'C++'] }], assumptions: [], improvements: [] };
  }
  const direction: Record<Category, string> = {
    Anything: 'Identify the requested deliverable and provide a clear structure, practical steps, and relevant success criteria.',
    Writing: 'Organize the draft around its purpose. Preserve supplied facts, use natural wording, and mark missing factual details as placeholders.',
    Images: 'Describe the subject, composition, lighting, palette, textures, and mood as a coherent scene. Treat unspecified creative choices as suggestions.',
    Video: 'Provide an opening hook, shot sequence, framing, motion, transitions, and ending. Use placeholders for unspecified duration and aspect ratio.',
    Code: 'Focus on the requested algorithm, feature, or application. Define input/output behavior, handle relevant edge cases, and explain how to run it. Do not expand an algorithm into a full application.',
    Research: 'Define scope, separate evidence from interpretation, acknowledge uncertainty, and verify sources. Never invent citations or statistics.',
  };
  const assumptions = ['Generated using local rules; unfamiliar requests may need more manual detail.'];
  let specific = direction[category];
  if (palindrome || anagram) {
    const language = languageInRequest ? 'the language specified in the request' : languageAnswer && languageAnswer !== 'Choose for me' ? languageAnswer : p.codeLanguage !== 'Ask when needed' ? p.codeLanguage : 'Python';
    if (!languageInRequest && !languageAnswer && p.codeLanguage === 'Ask when needed') assumptions.push('Python is a suggested default; change it if needed.');
    specific = palindrome
      ? `Write a ${language} palindrome-checking function. Define whether the input is a string or a number based on the request; otherwise state your choice. Return a boolean. Explain how spaces, punctuation, capitalization, empty inputs and single characters are handled. Include true and false examples such as "racecar" and "hello". Let explicit user requirements override suggested normalization choices.`
      : `Write a ${language} function that checks whether two inputs are anagrams. Define handling of case, whitespace, punctuation and repeated characters. Include positive and negative examples and empty-input behavior. Preserve any explicit input constraints.`;
  }
  const details = p.depth === 'Concise' ? 'Keep this prompt and the requested result focused on essentials.' : p.depth === 'Detailed' ? 'Include concrete examples, relevant constraints and a clear verification checklist.' : 'Use enough detail to be actionable without unnecessary sections.';
  const context = [`Tone: ${p.tone}.`, `Detail: ${p.depth}.`, p.audience !== 'Choose for me' ? `Audience: ${p.audience}.` : '', p.language !== 'Auto' ? `Output language: ${p.language}.` : 'Follow the language of the request.', p.target !== 'Any AI tool' ? `Destination: ${p.target}; avoid unsupported tool-specific syntax.` : '', category === 'Code' && !languageInRequest && !palindrome && !anagram && p.codeLanguage !== 'Ask when needed' ? `Preferred language: ${p.codeLanguage}; explicit request takes priority.` : ''].filter(Boolean).join('\n');
  return { status: 'ready', category, intent: idea, questions: [], assumptions, improvements: [palindrome || anagram ? 'Added algorithm behavior, examples and edge cases.' : `Added ${category.toLowerCase()} guidance using local rules.`], prompt: `${idea}\n\nApply the following defaults only where they do not conflict with my explicit request.\n${context}\n\n${specific}${category === 'Code' && p.tests && !/\b(no tests|without tests)\b/i.test(idea) ? '\nInclude relevant tests for normal and edge cases.' : ''}${request.answers.length ? '\n\nClarifications:\n' + request.answers.map(a => `${a.question} ${a.answer}`).join('\n') : ''}\n\n${details}\nDo not invent facts. State important assumptions and use editable placeholders for missing information.` };
}
