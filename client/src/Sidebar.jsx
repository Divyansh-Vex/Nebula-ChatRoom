import { useMemo, useState } from 'react';
import { Compass, DoorOpen, Hash, KeyRound, Library, Lock, LogOut, Plus, Search, Users } from 'lucide-react';
import { Avatar, Logo, Spinner, Tape } from './ui';
import { tilt, toneOf } from './utils';

export default function Sidebar({ rooms, loaded, activeId, onOpen, onCreate, onJoinCode, onLeave, user, onLogout, live }) {
  const [tab, setTab] = useState('mine');
  const [q, setQ] = useState('');
  const mine = useMemo(() => rooms.filter((r) => r.isMember), [rooms]);
  const others = useMemo(() => rooms.filter((r) => !r.isMember), [rooms]);
  const list = (tab === 'mine' ? mine : others).filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <aside className="side" aria-label="Rooms">
      <Tape tone="sage" r={-6} className="tl" stripe />
      <Tape tone="rose" r={5} className="tr" />
      <div className="brand"><Logo size={40} /><span className="word">Nebula</span></div>

      <div className="actions">
        <button className="btn primary" onClick={onCreate}><Plus size={17} strokeWidth={2.6} />New room</button>
        <button className="btn paper" onClick={onJoinCode}><KeyRound size={16} />Join with code</button>
      </div>

      <div className="tabs-idx" role="tablist" aria-label="Room lists">
        <button role="tab" aria-selected={tab === 'mine'} onClick={() => setTab('mine')}><Library size={15} />Your rooms<em>{mine.length}</em></button>
        <button role="tab" aria-selected={tab === 'find'} onClick={() => setTab('find')}><Compass size={15} />Discover<em>{others.length}</em></button>
      </div>

      <label className="search">
        <Search size={15} aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rooms" aria-label="Search rooms" />
      </label>

      <div className="rooms" role="tabpanel">
        {!loaded && <div className="hint"><Spinner label="Loading rooms" /></div>}
        {loaded && !list.length && (
          <p className="hint hand">
            {q ? 'Nothing matches that.' : tab === 'mine' ? 'No pages yet. Start a room, or look in Discover.' : 'You have joined every open room. Impressive.'}
          </p>
        )}
        {list.map((r) => (
          <div key={r._id} className={`room-wrap ${r.isMember ? 'joined' : ''}`}>
          <button className={`room ${activeId === r._id ? 'on' : ''}`} onClick={() => onOpen(r)}
            style={{ '--c': `var(--${toneOf(r.name)})`, '--r': `${tilt(r._id, 0.7)}deg` }} aria-current={activeId === r._id ? 'page' : undefined}>
            <span className="tab-c" aria-hidden="true" />
            <span className="ico">{r.isPrivate ? <Lock size={16} /> : <Hash size={16} />}</span>
            <span className="t">
              <b>{r.name}</b>
              <small>{r.description || (r.isPrivate ? 'Private room' : 'Open room')}</small>
            </span>
            <span className="meta">
              {!r.isMember && <span className="joinpill">Join</span>}
              <span className="cnt"><Users size={12} />{r.memberCount}</span>
            </span>
          </button>
          {r.isMember && <button className="leave-btn" onClick={() => onLeave(r)} aria-label={`Leave ${r.name}`} title="Leave room"><DoorOpen size={15} /></button>}
          </div>
        ))}
      </div>

      <div className="me">
        <Avatar name={user.username} size={40} />
        <div className="who">
          <b>{user.username}</b>
          <span className={`status ${live ? 'live' : ''}`}><i className="dot" />{live ? 'Connected' : 'Reconnecting…'}</span>
        </div>
        <button className="icon" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
      </div>
    </aside>
  );
}
