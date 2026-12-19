'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { type Preferences } from '../lib/contracts';
import { getToolHandoff } from '../lib/tool-handoff';

export function ToolHandoff({ prompt, target, onTargetChange, disabled }: {
  prompt: string; target: Preferences['target']; onTargetChange: (target: Preferences['target']) => void; disabled: boolean;
}) {
  const [tryLink, setTryLink] = useState(false);
  const [copyState, setCopyState] = useState<'idle'|'copied'|'failed'>('idle');
  const handoff = getToolHandoff(target, prompt, tryLink);
  useEffect(() => { setCopyState('idle'); }, [prompt, target]);
  useEffect(() => { setTryLink(false); }, [target]);
  function copyForHandoff() {
    setCopyState('idle');
    if (!navigator.clipboard?.writeText) { setCopyState('failed'); return; }
    void navigator.clipboard.writeText(prompt).then(() => setCopyState('copied')).catch(() => setCopyState('failed'));
  }
  return <section className="tool-handoff" aria-label="Use this prompt in an AI tool">
    <div className="handoff-title"><span className="mini-spark" aria-hidden="true">✳</span><div><h2>Take it for a spin.</h2><p>Your prompt, ready for its next stop.</p></div></div>
    <div className="handoff-controls"><label>Open with<select aria-label="Open prompt with" value={target} disabled={disabled} onChange={event => onTargetChange(event.target.value as Preferences['target'])}>{['Any AI tool', 'ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'Other'].map(option => <option key={option} value={option}>{option === 'Any AI tool' ? 'Choose a tool' : option}</option>)}</select></label>
    {handoff && !disabled ? <a className="primary handoff-link" href={handoff.url} target="_blank" rel="noopener noreferrer" onClick={copyForHandoff}>{handoff.mode === 'prompt-link' ? `Open prompt in ${target}` : `Copy & open ${target}`}<ArrowUpRight size={16}/></a> : <button className="primary" disabled>{target === 'Other' ? 'Use Copy prompt above' : 'Choose a tool to continue'}<ArrowUpRight size={16}/></button>}</div>
    {handoff?.supportsPromptLink && <label className="handoff-link-option"><input type="checkbox" checked={tryLink} disabled={disabled} onChange={event => setTryLink(event.target.checked)}/> Try a direct prompt link</label>}
    <p className="handoff-help">{handoff?.tooLong ? 'This prompt is too long for a reliable link. We’ll copy the full text and open the tool so you can paste it.' : handoff?.mode === 'prompt-link' ? 'The prompt is included in the link and browser history. Tool support and sign-in can affect prefill; ChatGPT may send it automatically. A clipboard copy is attempted as backup.' : handoff ? `Copies your latest edits and opens ${target} in a new tab. Paste into its prompt box to continue; sign in if needed.` : target === 'Other' ? 'Use Copy prompt, then paste into the tool you prefer.' : 'Choose a destination. Your saved tool preference is used automatically.'}</p>
    {copyState !== 'idle' && <p className={`handoff-feedback ${copyState}`} role="status">{copyState === 'copied' ? <><Check size={14}/> Prompt copied. Paste in the opened tool if it isn’t prefilled.</> : <><Copy size={14}/> Clipboard access was blocked. Return here and select the prompt text to copy it manually.</>}</p>}
  </section>;
}
