'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { AI_GENERATION_ENABLED } from '../lib/features';

type Status = 'checking' | 'connected' | 'ready' | 'unavailable' | 'offline' | 'disabled';
export function AIStatus() {
  const [status, setStatus] = useState<Status>('checking');
  const [message, setMessage] = useState('Checking the AI connection without generating content.');
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const check = useCallback(async () => {
    controller.current?.abort();
    if (!AI_GENERATION_ENABLED) { setStatus('disabled'); setMessage('AI is paused. Local guidance is available.'); return; }
    if (!navigator.onLine) { setStatus('offline'); setMessage('You are offline. You can still use local guidance.'); return; }
    const current = new AbortController(); controller.current = current;
    setStatus('checking'); setMessage('Checking the AI connection without generating content.');
    const timeout = setTimeout(() => current.abort(), 12000);
    try {
      const response = await fetch('/api/ai-status', { cache: 'no-store', signal: current.signal });
      const data = await response.json();
      if (controller.current !== current) return;
      if (!response.ok || !['connected', 'unavailable', 'disabled'].includes(data.status)) throw new Error();
      setStatus(data.status); setMessage(data.message);
    } catch { if (controller.current === current) { setStatus(navigator.onLine ? 'unavailable' : 'offline'); setMessage('The AI connection could not be verified. You can retry or use local guidance.'); } }
    finally { clearTimeout(timeout); }
  }, []);
  useEffect(() => {
    void check();
    const update = (event: Event) => {
      const detail = (event as CustomEvent<{ ok: boolean }>).detail;
      controller.current?.abort(); controller.current = null;
      setStatus(detail.ok ? 'ready' : 'unavailable');
      setMessage(detail.ok ? 'Your latest prompt was generated successfully. The AI connection is working.' : 'The latest AI request could not be completed. Retry when ready, or use local guidance.');
    };
    window.addEventListener('online', check); window.addEventListener('offline', check); window.addEventListener('bp-ai-result', update);
    return () => { controller.current?.abort(); window.removeEventListener('online', check); window.removeEventListener('offline', check); window.removeEventListener('bp-ai-result', update); };
  }, [check]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!container.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); container.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const label: Record<Status, string> = { checking: 'Checking AI', connected: 'AI connected', ready: 'AI ready', unavailable: 'AI unavailable', offline: 'Offline', disabled: 'AI paused' };
  return <div className="ai-status" ref={container}>
    <button className={`ai-status-button ${status}`} aria-label={`AI status: ${label[status]}`} aria-expanded={open} aria-controls="ai-status-details" onClick={() => setOpen(!open)}><span className="ai-status-dot" aria-hidden="true"/><span>{label[status]}</span></button>
    {open && <div className="ai-status-popover" id="ai-status-details"><div><strong>{label[status]}</strong><button aria-label="Close AI status" onClick={() => setOpen(false)}><X size={15}/></button></div><p>{message}</p><small>Startup checks use no generation tokens. They cannot guarantee future provider capacity or credits.</small><button className="ai-recheck" disabled={status === 'checking' || status === 'offline' || status === 'disabled'} onClick={() => void check()}><RefreshCw size={13}/> Check again</button></div>}
  </div>;
}
