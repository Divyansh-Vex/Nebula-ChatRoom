import { useRef, useState } from 'react';
import { Globe, KeyRound, Lock, X } from 'lucide-react';
import { api } from './api';
import { Modal, Ticket } from './ui';

export function CreateRoom({ token, onDone, onClose }) {
  const [f, setF] = useState({ name: '', description: '', isPrivate: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState(null); // private rooms show their invite ticket before opening

  async function go(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const d = await api('/api/rooms', {
        method: 'POST', token,
        body: { name: f.name.trim(), description: f.description.trim(), isPrivate: f.isPrivate },
      });
      if (d.room.isPrivate) {
        let room = d.room;
        if (!room.inviteCode) {
          try { room = (await api(`/api/rooms/${room._id}`, { token })).room; } catch { /* handled below */ }
        }
        setMade(room);
      } else onDone(d.room);
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  if (made) {
    return (
      <Modal onClose={() => onDone(made)} label="Room created">
        <h2 className="display">{made.name} is ready</h2>
        {made.inviteCode ? (
          <>
            <p className="hand sub">hand this ticket to the people you want in</p>
            <Ticket code={made.inviteCode} />
            <p className="note">Anyone who has this code can join. You can find it again any time in the room’s details.</p>
          </>
        ) : (
          <p className="note">The room was created, but the server did not return an invite code. Open the room, then use the people button and choose “Generate invite code”.</p>
        )}
        <button className="btn primary block" data-autofocus onClick={() => onDone(made)}>Open the room</button>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} label="New room">
      <button type="button" className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <h2 className="display">Start a new room</h2>
      <p className="hand sub">every room is its own page</p>
      <form onSubmit={go}>
        <label className="fld">Room name
          <input data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} minLength={3} maxLength={50} required placeholder="Weekend plans" />
        </label>
        <label className="fld">What is it for? <small>optional</small>
          <textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} placeholder="A line or two so people know what to expect" />
        </label>
        <fieldset className="kinds">
          <legend>Who can come in?</legend>
          <div className="kind-grid">
          <label className={`kind ${!f.isPrivate ? 'on' : ''}`}>
            <input type="radio" name="kind" checked={!f.isPrivate} onChange={() => setF({ ...f, isPrivate: false })} />
            <Globe size={20} /><b>Open</b><small>Anyone can find and join it</small>
          </label>
          <label className={`kind ${f.isPrivate ? 'on' : ''}`}>
            <input type="radio" name="kind" checked={f.isPrivate} onChange={() => setF({ ...f, isPrivate: true })} />
            <Lock size={20} /><b>Private</b><small>Only people with the invite code</small>
          </label>
          </div>
        </fieldset>
        <div className="err" role="alert">{err}</div>
        <button className="btn primary block" disabled={busy}>{busy ? 'Creating…' : 'Create room'}</button>
      </form>
    </Modal>
  );
}

const LEN = 8;

export function JoinByCode({ token, onDone, onClose }) {
  const [chars, setChars] = useState(Array(LEN).fill(''));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const refs = useRef([]);
  const code = chars.join('');

  const fill = (start, raw) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN - start);
    if (!clean) return;
    setChars((c) => { const n = [...c]; [...clean].forEach((ch, i) => { n[start + i] = ch; }); return n; });
    setErr('');
    refs.current[Math.min(start + clean.length, LEN - 1)]?.focus();
  };
  const onKey = (i) => (e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      setChars((c) => { const n = [...c]; if (n[i]) n[i] = ''; else if (i > 0) n[i - 1] = ''; return n; });
      if (!chars[i] && i > 0) refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < LEN - 1) refs.current[i + 1]?.focus();
  };

  async function go(e) {
    e.preventDefault();
    if (code.length < LEN) return;
    setBusy(true); setErr('');
    try {
      const d = await api('/api/rooms/join-by-code', { method: 'POST', token, body: { code } });
      onDone(d.room, d.message);
    } catch (x) { setErr(x.message); setShake((s) => s + 1); } finally { setBusy(false); }
  }

  return (
    <Modal onClose={onClose} label="Join a private room">
      <button type="button" className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <h2 className="display">Got an invite code?</h2>
      <p className="hand sub">eight characters, from your invite ticket</p>
      <form onSubmit={go}>
        <div className={`code-slots ${err ? 'bad' : ''}`} key={shake} role="group" aria-label="Invite code">
          {chars.map((c, i) => (
            <span key={i} className="slot-wrap">
              {i === 4 && <i className="dash" aria-hidden="true">·</i>}
              <input
                ref={(el) => (refs.current[i] = el)} value={c} data-autofocus={i === 0 ? '' : undefined}
                inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={2}
                aria-label={`Character ${i + 1} of ${LEN}`}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) setChars((c) => { const n = [...c]; n[i] = ''; return n; }); // soft keyboards delete via onChange
                  else fill(i, v.slice(-1));
                }}
                onPaste={(e) => { e.preventDefault(); fill(0, e.clipboardData.getData('text')); }}
                onKeyDown={onKey(i)} onFocus={(e) => e.target.select()}
              />
            </span>
          ))}
        </div>
        <div className="err" role="alert">{err}</div>
        <button className="btn primary block" disabled={busy || code.length < LEN}>
          <KeyRound size={17} />{busy ? 'Checking…' : 'Join room'}
        </button>
      </form>
    </Modal>
  );
}

export function LeaveRoom({ room, isHost, onConfirm, onClose }) {
  const alone = isHost && room.memberCount <= 1;
  return (
    <Modal onClose={onClose} label="Leave room">
      <button type="button" className="x" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <h2 className="display">Leave {room.name}?</h2>
      <p className="note lead">
        {alone
          ? 'You are the only member, so leaving will delete this room and its messages.'
          : isHost
            ? 'You are the host. The member who has been here longest will become the host.'
            : room.isPrivate
              ? 'This room is private. You will need a new invite code to get back in.'
              : 'You can join this room again any time from Discover.'}
      </p>
      <div className="two-btns">
        <button className="btn danger" data-autofocus onClick={onConfirm}>{alone ? 'Leave and delete' : 'Leave room'}</button>
        <button className="btn paper" onClick={onClose}>Stay</button>
      </div>
    </Modal>
  );
}
