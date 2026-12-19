'use client';

import { useEffect, useRef, useState } from 'react';
import { defaultPreferences, preferenceSchema, type Preferences } from './contracts';

const KEY = 'bp-preferences-v1';
export function usePreferences() {
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [temporary, setTemporary] = useState(false);
  const [status, setStatus] = useState('Preferences save on this device');
  const stored = useRef<Preferences>(defaultPreferences);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); const parsed = preferenceSchema.safeParse(raw ? JSON.parse(raw) : {}); if (parsed.success) { stored.current = parsed.data; setPreferences(parsed.data); } }
    catch { setStatus('Storage unavailable — preferences last for this session'); }
  }, []);
  function update(value: Preferences) {
    setPreferences(value);
    if (temporary) { setStatus('For this prompt only — saved defaults unchanged'); return; }
    stored.current = value;
    try { localStorage.setItem(KEY, JSON.stringify(value)); setStatus('Preferences saved on this device'); }
    catch { setStatus('Could not save — preferences last for this session'); }
  }
  function changeTemporary(value: boolean) {
    setTemporary(value);
    if (!value) setPreferences(stored.current);
    setStatus(value ? 'For this prompt only — saved defaults unchanged' : 'Using saved defaults');
  }
  function reset() {
    setTemporary(false); setPreferences(defaultPreferences); stored.current = defaultPreferences;
    try { localStorage.setItem(KEY, JSON.stringify(defaultPreferences)); setStatus('Default preferences restored'); }
    catch { setStatus('Defaults restored for this session only'); }
  }
  function restoreSaved() { setPreferences(stored.current); setTemporary(false); }
  return { preferences, update, temporary, changeTemporary, reset, status, restoreSaved };
}
