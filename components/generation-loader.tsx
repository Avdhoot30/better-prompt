'use client';

import { useEffect, useState } from 'react';
import { Sparkles, X, ArrowRight } from 'lucide-react';

const messages = ['A little clarity goes a long way.', 'Good prompts leave less to guess.', 'Big ideas deserve the right words.', 'Making room for the details that matter.', 'Your next good idea starts with a better ask.'];
export function GenerationLoader({ refining, onCancel, onLocal }: { refining: boolean; onCancel: () => void; onLocal?: () => void }) {
  const [tick, setTick] = useState(0);
  useEffect(() => { const timer = setInterval(() => setTick(value => value + 1), 3500); return () => clearInterval(timer); }, []);
  return <section className="generation-loader" aria-label="Prompt generation in progress">
    <div className="loader-art" aria-hidden="true"><span className="loader-orbit"/><span className="loader-center"><Sparkles size={27}/></span><span className="loader-spark">✳</span></div>
    <div className="loader-copy"><span className="loader-eyebrow" role="status">{refining ? 'REFINING YOUR PROMPT' : 'SHAPING YOUR NEXT BEGINNING'}</span><h2>{refining ? 'A little more polish.' : 'Good words are on their way.'}<span className="loader-dots" aria-hidden="true"><i/><i/><i/></span></h2><p key={tick} className="loader-message" aria-hidden="true">{messages[tick % messages.length]}</p>{tick >= 3 && <p className="loader-patience">Some free models take a little longer. You can keep waiting or use local guidance.</p>}</div>
    <div className="loader-actions">{onLocal && tick >= 2 && <button onClick={onLocal}>Use local guidance <ArrowRight size={14}/></button>}<button className="loader-cancel" onClick={onCancel}><X size={14}/> Cancel</button></div>
  </section>;
}
