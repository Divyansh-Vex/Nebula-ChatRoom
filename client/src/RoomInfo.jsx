import { useEffect, useMemo, useState } from 'react';
import { DoorOpen, KeyRound, RefreshCw, Trash2, UserMinus, X } from 'lucide-react';
import { api } from './api';
import { Avatar, Spinner, Tape, Ticket } from './ui';
import { longDate } from './utils';

const idOf = (x) => (x && typeof x === 'object' ? x._id : x);

export default function RoomInfo({ room, online, me, token, onClose, onLeave, onDelete, onChanged, flash }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [mode, setMode] = useState(null); // null | 'leave' | 'delete'
  const [rm, setRm] = useState(null); // member id awaiting remove confirmation
  const [busy, setBusy] = useState(false);
  const [renew, setRenew] = useState(false);
  const onlineIds = useMemo(() => new Set(online.map((u) => u.userId)), [online]);
  const key = online.map((u) => u.userId).sort().join(',');

  // Fetch full details (member list, invite code). Refresh when people come or go.
  useEffect(() => {
    let on = true;
    api(`/api/rooms/${room._id}`, { token })
      .then((r) => on && setD(r.room))
      .catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [room._id, token, key]);

  async function makeCode() {
    setBusy(true); setErr('');
    try {
      const x = await api(`/api/rooms/${room._id}/invite`, { method: 'POST', token });
      setD((p) => ({ ...p, inviteCode: x.inviteCode })); setRenew(false);
    } catch (e) {
      setErr(/Route not found/.test(e.message) ? 'The server needs the invite-code update (see server-patch). Restart it after copying the two files.' : e.message);
    } finally { setBusy(false); }
  }

  async function kick(m) {
    try {
      await api(`/api/rooms/${room._id}/members/${m._id}`, { method: 'DELETE', token });
      setD((p) => ({ ...p, members: p.members.filter((x) => x._id !== m._id) }));
      setRm(null); flash?.(`${m.username} was removed.`); onChanged?.();
    } catch (e) {
      setRm(null);
      flash?.(/Route not found/.test(e.message) ? 'The server needs the host-controls update (see server-patch).' : e.message);
    }
  }

  const owner = idOf(d?.createdBy ?? room.createdBy);
  const isOwner = owner === me;
  const members = useMemo(
    () => [...(d?.members || [])].sort((a, b) => (onlineIds.has(b._id) - onlineIds.has(a._id)) || a.username.localeCompare(b.username)),
    [d, onlineIds]
  );
  const nextHost = d?.members?.find((m) => m._id !== me)?.username;
  const host = d?.members?.find((m) => m._id === owner)?.username || room.createdBy?.username;

  return (
    <aside className="info" aria-label="Room details">
      <Tape tone="lilac" r={-3} className="top" stripe />
      <div className="info-head">
        <h2 className="display">About this room</h2>
        <button className="icon sm" onClick={onClose} aria-label="Close details"><X size={18} /></button>
      </div>

      <div className="info-scroll">
        <p className="desc hand">{room.description || 'No description yet.'}</p>
        <p className="by">
          {isOwner ? 'You started this room' : host ? `Started by ${host}` : 'Room'}{room.createdAt ? ` on ${longDate(room.createdAt)}` : ''}
        </p>

        {room.isPrivate && (
          <section>
            <h3>Invite code</h3>
            {!d && !err && <Spinner label="Loading code" />}
            {d?.inviteCode && <Ticket code={d.inviteCode} />}
            {d && !d.inviteCode && (
              isOwner ? (
                <>
                  <p className="note">This private room has no invite code yet. Generate one to let people in.</p>
                  <button className="btn primary block" onClick={makeCode} disabled={busy}><KeyRound size={16} />{busy ? 'Generating…' : 'Generate invite code'}</button>
                </>
              ) : <p className="note">The host has not created an invite code for this room yet.</p>
            )}
            {d?.inviteCode && <p className="note">Share it only with people you want in. Anyone with the code can join.</p>}
            {d?.inviteCode && isOwner && (renew ? (
              <div className="confirm"><span>Replace the code? The old one stops working.</span>
                <button className="btn danger" onClick={makeCode} disabled={busy}>{busy ? 'Working…' : 'Replace'}</button>
                <button className="btn paper" onClick={() => setRenew(false)}>Keep it</button></div>
            ) : <button className="linkbtn" onClick={() => setRenew(true)}><RefreshCw size={13} />Make a new code</button>)}
          </section>
        )}

        <section>
          <h3>Members <em>{d ? d.members.length : room.memberCount}</em></h3>
          {err && <p className="err">{err}</p>}
          {!d && !err && <Spinner label="Loading members" />}
          <ul className="people">
            {members.map((m) => (
              <li key={m._id}>
                <Avatar name={m.username} size={34} />
                <span className="nm">{m.username}{m._id === me && <small> (you)</small>}</span>
                {m._id === owner && <span className="badge">host</span>}
                {rm === m._id ? (
                  <span className="kick-confirm">
                    <button className="mini-btn danger" onClick={() => kick(m)}>Remove</button>
                    <button className="mini-btn" onClick={() => setRm(null)}>Cancel</button>
                  </span>
                ) : (
                  <>
                    <span className={`pres ${onlineIds.has(m._id) ? 'on' : ''}`}>{onlineIds.has(m._id) ? 'here now' : 'away'}</span>
                    {isOwner && m._id !== me && (
                      <button className="icon sm kick" onClick={() => setRm(m._id)} aria-label={`Remove ${m.username} from the room`} title="Remove from room"><UserMinus size={16} /></button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="info-foot">
        {mode === 'leave' && (
          <div className="confirm">
            <span>{!isOwner ? `Leave ${room.name}?` : nextHost ? `Leave ${room.name}? ${nextHost} becomes the host.` : `You are the only member, so leaving deletes ${room.name} and its messages.`}</span>
            <button className="btn danger" onClick={() => onLeave(room)}>{isOwner && !nextHost ? 'Leave and delete' : 'Yes, leave'}</button>
            <button className="btn paper" onClick={() => setMode(null)}>Stay</button>
          </div>
        )}
        {mode === 'delete' && (
          <div className="confirm">
            <span>Delete {room.name} for everyone? All its messages go too. This cannot be undone.</span>
            <button className="btn danger" onClick={() => onDelete(room)}>Delete room</button>
            <button className="btn paper" onClick={() => setMode(null)}>Keep it</button>
          </div>
        )}
        {!mode && (
          <div className="foot-btns">
            <button className="btn paper block" onClick={() => setMode('leave')}><DoorOpen size={17} />Leave room</button>
            {isOwner && nextHost && <button className="btn outline-danger block" onClick={() => setMode('delete')}><Trash2 size={16} />Delete room</button>}
          </div>
        )}
      </div>
    </aside>
  );
}
