import { z } from 'zod';

export const categorySchema = z.enum(['Anything', 'Writing', 'Images', 'Video', 'Code', 'Research']);
export type Category = z.infer<typeof categorySchema>;
export const preferenceSchema = z.object({
  audience: z.string().trim().max(100).default('Choose for me'),
  tone: z.enum(['Natural', 'Professional', 'Creative', 'Friendly', 'Direct']).default('Natural'),
  depth: z.enum(['Concise', 'Balanced', 'Detailed']).default('Balanced'),
  target: z.enum(['Any AI tool', 'ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'Other']).default('Any AI tool'),
  language: z.enum(['Auto', 'English', 'Hindi', 'Spanish', 'French', 'German']).default('Auto'),
  clarification: z.enum(['Ask when essential', 'Use reasonable assumptions']).default('Ask when essential'),
  explanation: z.boolean().default(true),
  codeLanguage: z.enum(['Ask when needed', 'Python', 'JavaScript', 'TypeScript', 'Java', 'C++']).default('Ask when needed'),
  tests: z.boolean().default(true),
});
export type Preferences = z.infer<typeof preferenceSchema>;
export const defaultPreferences = preferenceSchema.parse({});

export const questionSchema = z.object({
  id: z.string().min(1).max(50),
  question: z.string().min(1).max(300),
  reason: z.string().max(300),
  options: z.array(z.string().min(1).max(120)).max(5),
});
export type Question = z.infer<typeof questionSchema>;
// One fixed schema for both paths keeps provider output predictable.
export const decisionSchema = z.object({
  status: z.enum(['ready', 'clarify']),
  category: categorySchema,
  intent: z.string().min(1).max(500),
  prompt: z.string().max(18000),
  questions: z.array(questionSchema).max(3),
  assumptions: z.array(z.string().max(400)).max(6),
  improvements: z.array(z.string().max(300)).max(5),
});
export type Decision = z.infer<typeof decisionSchema>;
export const answerSchema = z.object({ question: z.string().min(1).max(300), answer: z.string().min(1).max(500) });
export const requestSchema = z.object({
  idea: z.string().trim().min(1).max(6000),
  category: categorySchema.default('Anything'),
  preferences: preferenceSchema.default(defaultPreferences),
  answers: z.array(answerSchema).max(3).default([]),
  finalize: z.boolean().default(false),
  refinement: z.enum(['Shorter', 'Detailed', 'Improve']).optional(),
  currentPrompt: z.string().max(18000).optional(),
}).refine(value => !value.refinement || !!value.currentPrompt?.trim(), { message: 'A refinement needs a current prompt.' });
export type GenerationRequest = z.infer<typeof requestSchema>;
export type GenerationResult = Decision & { source: 'openai' | 'openrouter' | 'local'; model?: string; usage?: { inputTokens: number; outputTokens: number }; preferences?: Preferences };

export function validateDecision(value: unknown, request: GenerationRequest): Decision {
  const result = decisionSchema.parse(value);
  if (result.status === 'ready' && (!result.prompt.trim() || result.questions.length)) throw new Error('Invalid ready response');
  if (result.status === 'clarify' && (!result.questions.length || result.prompt.trim() || request.finalize || request.refinement || request.preferences.clarification === 'Use reasonable assumptions')) throw new Error('Invalid clarification response');
  if (new Set(result.questions.map(q => q.id)).size !== result.questions.length) throw new Error('Duplicate question identifiers');
  return result;
}
