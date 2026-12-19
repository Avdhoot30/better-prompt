export const toolDestinations = {
  ChatGPT: { url: 'https://chatgpt.com/', promptUrl: 'https://chatgpt.com/', parameter: 'q' },
  Claude: { url: 'https://claude.ai/new', promptUrl: 'https://claude.ai/new', parameter: 'q' },
  Gemini: { url: 'https://gemini.google.com/app', promptUrl: null, parameter: null },
  Midjourney: { url: 'https://www.midjourney.com/create', promptUrl: null, parameter: null },
} as const;

export function getToolHandoff(target: string, prompt: string, tryPromptLink = false) {
  if (!Object.hasOwn(toolDestinations, target) || !prompt.trim()) return null;
  const tool = toolDestinations[target as keyof typeof toolDestinations];
  let url = tool.url as string;
  let mode: 'clipboard' | 'prompt-link' = 'clipboard';
  let tooLong = false;
  if (tryPromptLink && tool.promptUrl && tool.parameter) {
    const link = new URL(tool.promptUrl);
    link.searchParams.set(tool.parameter, prompt);
    // Keep long prompts intact on the clipboard instead of truncating URL text.
    if (link.href.length <= 1800) { url = link.href; mode = 'prompt-link'; }
    else tooLong = true;
  }
  return { target, url, mode, supportsPromptLink: !!tool.promptUrl, tooLong };
}
