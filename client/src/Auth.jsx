import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from './api';
import { Logo, Scene, Tape, Ticket } from './ui';

export default function Auth({ onAuth, notice }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ username: '', email: '', password: '' });
  const [err, setErr] = useState(notice || '');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const switchTo = (m) => { setMode(m); setErr(''); };

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const body = mode === 'login'
        ? { email: f.email.trim(), password: f.password }
        : { username: f.username.trim(), email: f.email.trim(), password: f.password };
      const d = await api(`/api/auth/${mode}`, { method: 'POST', body });
      onAuth(d.token, d.user);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth">
      <section className="hero">
        <div className="brand lg"><Logo size={52} /><span className="word">Nebula</span></div>
        <h1>A shared page for every conversation.</h1>
        <p className="hand">rooms, photos and private invite codes, pinned up the moment they happen</p>

        <div className="collage" aria-hidden="true">
          <figure className="pola c1">
            <Tape tone="sage" r={-5} className="top" />
            <span className="ph"><Scene kind="dusk" /></span>
            <figcaption>golden hour, finally</figcaption>
          </figure>
          <figure className="pola c2">
            <Tape tone="rose" r={4} className="top" stripe />
            <span className="ph"><Scene kind="night" /></span>
            <figcaption>the view from room 4</figcaption>
          </figure>
          <figure className="pola c3">
            <Tape tone="denim" r={-3} className="top" />
            <span className="ph"><Scene kind="sea" /></span>
            <figcaption>day two</figcaption>
          </figure>
          <div className="slip s1"><b className="who">Maya</b>Did anyone bring the film camera?</div>
          <div className="slip s2">Packed it. Printing everything tonight.</div>
          <div className="c-ticket"><Ticket code="K7M2Q9XA" caption="Admit one" compact /></div>
        </div>
      </section>

      <form className="auth-card slip-card" onSubmit={submit}>
        <Tape tone="mustard" r={-2} className="top" />
        <div className="tabs" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={mode === 'login'} onClick={() => switchTo('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'register'} onClick={() => switchTo('register')}>Create account</button>
        </div>
        <h2 className="display">{mode === 'login' ? 'Welcome back' : 'Start your first page'}</h2>
        <p className="hand sub">{mode === 'login' ? 'your rooms are right where you left them' : 'it takes about ten seconds'}</p>

        {mode === 'register' && (
          <label className="fld">Username
            <input value={f.username} onChange={set('username')} minLength={3} maxLength={30} required autoComplete="username" placeholder="How people will see you" />
          </label>
        )}
        <label className="fld">Email
          <input type="email" value={f.email} onChange={set('email')} required autoComplete="email" placeholder="you@example.com" />
        </label>
        <label className="fld">Password
          <span className="pw">
            <input type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} minLength={6} required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'register' ? 'At least 6 characters' : ''} />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        <div className="err" role="alert">{err}</div>
        <button className="btn primary block" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
    </div>
  );
}
