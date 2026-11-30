// Two name fields (English + Gujarati). Typing in one suggests the other via POST /api/translate
// (600 ms debounce or on blur). The other field is only filled when it is empty or was itself auto-filled.
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { normSpace } from '../lib/text.js';

export default function BiNameFields({ value, onChange, kind = 'name', required = true, idPrefix = 'nm', enLabel = 'Name (English)', guLabel = 'નામ (ગુજરાતી)' }) {
  // auto[field] = true when that field's current text came from a suggestion
  const [auto, setAuto] = useState({ name: false, name_gu: false });
  const timer = useRef(null);
  const seq = useRef(0);
  const latest = useRef(value); latest.current = value;
  const autoRef = useRef(auto); autoRef.current = auto;
  useEffect(() => () => clearTimeout(timer.current), []);

  async function suggest(from) {
    clearTimeout(timer.current);
    const to = from === 'name' ? 'name_gu' : 'name';
    const text = normSpace(latest.current[from] || '');
    const target = latest.current[to] || '';
    if (target && !autoRef.current[to]) return; // user typed the other field: leave it alone
    if (!text) { if (autoRef.current[to]) { onChange({ ...latest.current, [to]: '' }); setAuto(a => ({ ...a, [to]: false })); } return; }
    const n = ++seq.current;
    try {
      const r = await api('/api/translate', { method: 'POST', body: { text, to: to === 'name_gu' ? 'gu' : 'en', kind } });
      const s = r?.suggestions?.[0];
      if (n !== seq.current || !s) return;
      const cur = latest.current;
      if (normSpace(cur[from] || '') !== text) return; // input changed meanwhile
      if (cur[to] && !autoRef.current[to]) return;
      onChange({ ...cur, [to]: s });
      setAuto(a => ({ ...a, [to]: true }));
    } catch { /* suggestion is optional */ }
  }

  const edit = field => e => {
    onChange({ ...latest.current, [field]: e.target.value });
    setAuto(a => ({ ...a, [field]: false }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => suggest(field), 600);
  };
  const blur = field => () => { if (!autoRef.current[field]) suggest(field); };

  return (
    <>
      <label className="field"><span>{enLabel}{required && ' *'}{auto.name && <span className="bi-hint">suggested</span>}</span>
        <input id={`${idPrefix}-en`} value={value.name || ''} onChange={edit('name')} onBlur={blur('name')} lang="en" autoComplete="off" /></label>
      <label className="field"><span lang="gu">{guLabel}{auto.name_gu && <span className="bi-hint">સૂચન · suggested</span>}</span>
        <input id={`${idPrefix}-gu`} value={value.name_gu || ''} onChange={edit('name_gu')} onBlur={blur('name_gu')} lang="gu" autoComplete="off" /></label>
    </>
  );
}
