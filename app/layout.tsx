import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Better Prompt — A little clarity. A lot more possibility.', description: 'Turn your rough ideas into thoughtful prompts. Your creative starting point for anything.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html: `try{var t=localStorage.getItem('bp-theme');document.documentElement.dataset.theme=t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}`}}/></head><body>{children}</body></html>;
}
