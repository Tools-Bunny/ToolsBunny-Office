'use client';
import { useEffect, useState } from 'react';
import { AuthError, configured, restore, signIn, signOut } from '../lib/auth';
import { loadOffice, NoOffice, shellHtml } from '../lib/data';

type Phase = 'start' | 'login' | 'loading' | 'ready' | 'error';

export default function Page() {
  const [phase, setPhase] = useState<Phase>('start');
  const [msg, setMsg] = useState('');
  const [html, setHtml] = useState('');

  async function boot() {
    setPhase('loading'); setMsg('');
    try {
      const wanted = new URLSearchParams(location.search).get('org');
      const { org, user } = await loadOffice(wanted);
      setHtml(shellHtml(org, user)); setPhase('ready');
    } catch (e: any) {
      if (e instanceof AuthError) { setPhase('login'); return; }
      if (e instanceof NoOffice) { signOut(); setMsg(e.message); setPhase('login'); return; }
      setMsg(e instanceof NoOffice ? e.message : e?.message || 'Could not load your office.');
      setPhase('error');
    }
  }

  useEffect(() => {
    if (!configured()) { setMsg('This portal is not configured yet (config.js).'); setPhase('error'); return; }
    restore() ? boot() : setPhase('login');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The screens are drawn by the original render engine once the markup is on the page.
  useEffect(() => {
    if (phase !== 'ready') return;
    const s = document.createElement('script');
    s.src = '/engine.js?v=' + Date.now();
    document.body.appendChild(s);
    return () => { s.remove(); };
  }, [phase]);

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    setMsg('Working…');
    try { await signIn(String(f.get('email')).trim(), String(f.get('password'))); await boot(); }
    catch (e: any) { setMsg(e?.message || 'Could not sign in.'); }
  }

  if (phase === 'ready') return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div className="tb-login">
      <img src="/img/logo.svg" alt="ToolsBunny" />
      <p className="tag">HIRE DIGITAL EMPLOYEES. RUN YOUR BUSINESS SMARTER.</p>
      <h1>Your digital office</h1>
      {phase === 'login' ? (
        <form onSubmit={submit}>
          <input name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="username" required />
          <input name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
          <button className="go">Sign in</button>
        </form>
      ) : <p className="note">{phase === 'error' ? '' : 'Loading…'}</p>}
      <p className="err" role="status">{msg}</p>
    </div>
  );
}
