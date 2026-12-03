import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';

// Settings → UberTicket Token (admins): paste a new UberTicket bearer token when the old one expires.
// Posts to the monitor's /monitor/api/token (D2): stored encrypted on the server, never sent back to the browser.
export const UberTicketTokenPage: React.FC = () => {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/monitor/api/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: value }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
      setValue('');
      setMsg(data.ok
        ? { kind: 'info', text: 'Saved. UberTicket accepted the new token.' }
        : { kind: 'error', text: `Saved, but UberTicket rejected it: ${data.error || 'unknown error'}` });
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-panel">
      <h2><KeyRound className="w-5 h-5" aria-hidden /> UberTicket Token</h2>
      <p>Paste a new bearer token when the old one expires. It is stored encrypted and never shown again.</p>
      <form className="ut-token-form" autoComplete="off" onSubmit={save}>
        <input
          aria-label="New UberTicket bearer token"
          type="password"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="Paste the new bearer token"
          spellCheck={false}
          autoComplete="off"
          className="ut-token-input"
        />
        <button type="submit" className="settings-btn ut-token-save" disabled={busy || !value.trim()}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
      {msg && <div className={`ut-token-alert ut-token-alert--${msg.kind}`} role="status">{msg.text}</div>}
    </div>
  );
};
