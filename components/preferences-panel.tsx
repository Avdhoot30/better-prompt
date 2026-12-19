'use client';

import { type Category, type Preferences } from '../lib/contracts';

export function PreferencesPanel({ value, onChange, category, temporary, onTemporary, onReset, status }: {
  value: Preferences; onChange: (value: Preferences) => void; category: Category;
  temporary: boolean; onTemporary: (value: boolean) => void; onReset: () => void; status: string;
}) {
  const select = <K extends keyof Preferences>(key: K, label: string, options: readonly string[]) => <label>{label}<select aria-label={label} value={String(value[key])} onChange={event => onChange({ ...value, [key]: event.target.value })}>{options.map(option => <option key={option}>{option}</option>)}</select></label>;
  return <div className="preferences expanded-preferences">
    <div className="preferences-status"><span role="status">{status}</span><button type="button" onClick={onReset}>Reset defaults</button></div>
    <div className="preference-grid">
      {select('tone', 'Tone', ['Natural', 'Friendly', 'Professional', 'Direct', 'Creative'])}
      {select('depth', 'Prompt detail', ['Concise', 'Balanced', 'Detailed'])}
      {select('target', 'Target AI tool', ['Any AI tool', 'ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'Other'])}
      {select('language', 'Prompt language', ['Auto', 'English', 'Hindi', 'Spanish', 'French', 'German'])}
      {select('audience', 'Usual audience', ['Choose for me', 'Myself', 'Customers', 'My team', 'Students', 'A general audience'])}
      {select('clarification', 'Missing details', ['Ask when essential', 'Use reasonable assumptions'])}
      {category === 'Code' && select('codeLanguage', 'Preferred code language', ['Ask when needed', 'Python', 'JavaScript', 'TypeScript', 'Java', 'C++'])}
    </div>
    <div className="preference-toggles">
      <label><input type="checkbox" checked={value.explanation} onChange={event => onChange({ ...value, explanation: event.target.checked })}/> Show what improved</label>
      {category === 'Code' && <label><input type="checkbox" checked={value.tests} onChange={event => onChange({ ...value, tests: event.target.checked })}/> Request code tests</label>}
      <label><input type="checkbox" checked={temporary} onChange={event => onTemporary(event.target.checked)}/> For this prompt only</label>
    </div>
    <p className="preferences-help">Defaults apply unless your request says otherwise. Your choices save automatically.</p>
  </div>;
}
