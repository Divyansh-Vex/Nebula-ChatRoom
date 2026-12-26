import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, Hash, ImagePlus, Lock, Menu, Users } from 'lucide-react';
import { ack, api } from './api';
import { Avatar, Spinner } from './ui';
import { dayLabel, sameDay, toneOf } from './utils';
import Message from './Message';
import Composer from './Composer';
import RoomInfo from './RoomInfo';
import Lightbox from './Lightbox';

const fromHist = (m) => ({ id: m._id, uid: m.sender?._id, name: m.sender?.username || '', text: m.content || '', img: m.imageUrl || null, ts: m.createdAt, edited: !!m.editedAt, deleted: m.deleted });
const fromLive = (m) => ({ id: m._id, uid: m.senderId, name: m.senderUsername, text: m.content || '', img: m.imageUrl || null, ts: m.createdAt, edited: false, deleted: false });
// Merge by id (incoming wins) and keep chronological order
const merge = (list, add) => {
  const map = new Map(list.map((m) => [m.id, m]));
  for (const m of add) map.set(m.id, { ...map.get(m.id), ...m });
  return [...map.values()].sort((a, b) => new Date(a.ts) - new Date(b.ts));
};

export default function Chat({ room, socket, live, user, token, onMenu, onLeave, onDelete, onChanged, flash }) {
  const me = user._id || user.id;
  const [msgs, setMsgs] = useState([]);
  const [more, setMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [online, setOnline] = useState([]);
  const [typing, setTyping] = useState({});
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(null);
  const [info, setInfo] = useState(false);
  const [drag, setDrag] = useState(false);
  const [away, setAway] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const [lb, setLb] = useState(null);
  const feed = useRef(), inner = useRef(), composer = useRef(), depth = useRef(0);
  const stick = useRef(true), keep = useRef(null), timers = useRef({}), loadedOnce = useRef(false);

  // Subscribe to the room, then load history. Re-runs after a reconnect (history is merged, not replaced).
  useEffect(() => {
    if (!socket || !live) return;
    let alive = true, loading = true;
    const buf = [];

    const onNew = (m) => {
      if (m.roomId !== room._id) return;
      const x = fromLive(m);
      if (loading) { buf.push(x); return; }
      if (x.uid === me) { stick.current = true; setUnseen(0); }
      else if (!stick.current) setUnseen((n) => n + 1);
      setMsgs((l) => merge(l, [x]));
    };
    const onUpd = (m) => { if (m.roomId === room._id) setMsgs((l) => l.map((x) => (x.id === m._id ? { ...x, text: m.content, edited: true } : x))); };
    const onDel = (m) => {
      if (m.roomId !== room._id) return;
      setMsgs((l) => l.map((x) => (x.id === m._id ? { ...x, deleted: true, text: '', img: null } : x)));
      setEditing((e) => (e?.id === m._id ? null : e));
      setLb((s) => (s?.id === m._id ? null : s));
    };
    const onPres = (p) => { if (p.roomId === room._id) setOnline(p.online); };
    const onTyping = (t) => {
      if (t.userId === me) return;
      clearTimeout(timers.current[t.userId]);
      setTyping((x) => { const n = { ...x }; if (t.isTyping) n[t.userId] = t.username; else delete n[t.userId]; return n; });
      if (t.isTyping) timers.current[t.userId] = setTimeout(() => setTyping((x) => { const n = { ...x }; delete n[t.userId]; return n; }), 4500);
    };
    socket.on('message:new', onNew); socket.on('message:updated', onUpd); socket.on('message:deleted', onDel);
    socket.on('presence:init', onPres); socket.on('presence:update', onPres); socket.on('typing:update', onTyping);

    (async () => {
      const a = await ack(socket, 'room:join', { roomId: room._id });
      if (!a.ok) { loading = false; flash(a.error); return; }
      try {
        const d = await api(`/api/rooms/${room._id}/messages?limit=30`, { token });
        if (!alive) return;
        // First load pins to the bottom; a reconnect keeps whatever the person was reading
        if (!loadedOnce.current) { stick.current = true; setCursor(d.nextCursor); setMore(d.hasMore); loadedOnce.current = true; }
        setMsgs((l) => merge(l, [...d.messages.map(fromHist), ...buf]));
      } catch (e) { flash(e.message); }
      loading = false; setReady(true);
    })();

    return () => {
      alive = false;
      socket.off('message:new', onNew); socket.off('message:updated', onUpd); socket.off('message:deleted', onDel);
      socket.off('presence:init', onPres); socket.off('presence:update', onPres); socket.off('typing:update', onTyping);
      if (socket.connected) socket.emit('room:leave', { roomId: room._id });
    };
  }, [socket, live, room._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll: stay pinned to the bottom, or hold place when older messages are prepended
  useLayoutEffect(() => {
    const el = feed.current; if (!el) return;
    if (keep.current != null) { el.scrollTop = el.scrollHeight - keep.current; keep.current = null; }
    else if (stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);
  // Photos finish loading after render and change the height; follow them if pinned
  useEffect(() => {
    const el = feed.current, inn = inner.current;
    if (!el || !inn || !window.ResizeObserver) return;
    const ro = new ResizeObserver(() => { if (stick.current && keep.current == null) el.scrollTop = el.scrollHeight; });
    ro.observe(inn);
    return () => ro.disconnect();
  }, []);
  const onScroll = () => {
    const el = feed.current;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    stick.current = near;
    setAway((a) => (a === !near ? a : !near));
    if (near) setUnseen(0);
  };
  const toBottom = () => { stick.current = true; setUnseen(0); feed.current.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' }); };

  async function older() {
    if (loadingOlder || !cursor) return;
    setLoadingOlder(true);
    keep.current = feed.current.scrollHeight - feed.current.scrollTop;
    try {
      const d = await api(`/api/rooms/${room._id}/messages?limit=30&before=${encodeURIComponent(cursor)}`, { token });
      setMsgs((l) => merge(l, d.messages.map(fromHist)));
      setCursor(d.nextCursor); setMore(d.hasMore);
    } catch (e) { keep.current = null; flash(e.message); }
    setLoadingOlder(false);
  }

  const startEdit = useCallback((m) => setEditing({ id: m.id, text: m.text }), []);
  const remove = async (m) => { const a = await ack(socket, 'message:delete', { messageId: m.id }); if (!a.ok) flash(a.error); };

  // Drag a photo anywhere onto the page
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const dnd = {
    onDragEnter: (e) => { if (!hasFiles(e)) return; depth.current++; setDrag(true); },
    onDragOver: (e) => { if (hasFiles(e)) e.preventDefault(); },
    onDragLeave: (e) => { if (!hasFiles(e)) return; depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDrag(false); },
    onDrop: (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth.current = 0; setDrag(false);
      const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
      if (f) composer.current?.addFile(f); else flash('Only photos can be pinned to the page.');
    },
  };

  const gallery = useMemo(() => msgs.filter((m) => m.img && !m.deleted), [msgs]);
  const lbIndex = lb ? gallery.findIndex((m) => m.id === lb.id) : -1;

  const names = Object.values(typing);
  const typingText = names.length === 1 ? `${names[0]} is writing` : names.length === 2 ? `${names.join(' and ')} are writing` : names.length ? 'Several people are writing' : '';
  let prev = null;

  return (
    <div className="chatroom">
      <section className="sheet" {...dnd}>
        <header className="head">
          <button className="icon menu" onClick={onMenu} aria-label="Open rooms"><Menu size={19} /></button>
          <span className="tile" style={{ '--c': `var(--${toneOf(room.name)})` }}>{room.isPrivate ? <Lock size={18} /> : <Hash size={18} />}</span>
          <div className="hd">
            <h1 className="display">{room.name}</h1>
            <p className="hand">{room.description || `${room.memberCount} members`}</p>
          </div>
          <div className="right">
            <span className={`status ${live ? 'live' : ''}`}><i className="dot" /><span className="lbl">{live ? 'Live' : 'Reconnecting'}</span></span>
            <button className={`people-btn ${info ? 'on' : ''}`} onClick={() => setInfo((v) => !v)} aria-pressed={info} aria-label="Room details and members">
              <span className="stack-av">
                {online.slice(0, 3).map((u) => <Avatar key={u.userId} name={u.username} size={26} />)}
              </span>
              <Users size={17} /><b>{online.length}</b><span className="lbl">here</span>
            </button>
          </div>
        </header>

        <div className="feed-wrap">
        <div className="feed" ref={feed} onScroll={onScroll} role="log" aria-live="polite" aria-label={`Messages in ${room.name}`}>
          <div className="inner" ref={inner}>
            {more && <button className="older" onClick={older} disabled={loadingOlder}>{loadingOlder ? 'Turning back…' : 'Turn back to earlier pages'}</button>}
            {!ready && <div className="loading"><Spinner label="Opening the page" /><span className="hand">opening the page…</span></div>}
            {ready && !msgs.length && (
              <div className="empty">
                <ImagePlus size={30} strokeWidth={1.6} />
                <b className="display">A clean page</b>
                <span className="hand">write the first line, or drop a photo here</span>
              </div>
            )}
            {msgs.map((m) => {
              const newDay = !prev || !sameDay(prev.ts, m.ts);
              const head = newDay || prev.deleted || prev.uid !== m.uid || new Date(m.ts) - new Date(prev.ts) > 3e5 || !!prev.img || !!m.img;
              prev = m;
              return (
                <Fragment key={m.id}>
                  {newDay && <div className="day"><span>{dayLabel(m.ts)}</span></div>}
                  <Message m={m} mine={m.uid === me} head={head} onEdit={startEdit} onDelete={remove} onOpenImage={setLb} />
                </Fragment>
              );
            })}
          </div>
        </div>
        {away && (
          <button className="jump" onClick={toBottom} aria-label={unseen ? `${unseen} new messages, jump to latest` : 'Jump to latest'}>
            <ArrowDown size={16} />{unseen ? `${unseen} new` : 'Latest'}
          </button>
        )}
        </div>

        <div className="typing" aria-live="polite">{typingText && <><s><i /><i /><i /></s><span className="hand">{typingText}</span></>}</div>

        <Composer ref={composer} room={room} socket={socket} live={live} token={token} flash={flash}
          editing={editing} onDoneEdit={() => setEditing(null)} onSending={() => { stick.current = true; }} />

        {drag && <div className="drop"><ImagePlus size={34} strokeWidth={1.6} /><b className="display">Drop to pin it up</b><span className="hand">it will be added to your next message</span></div>}
      </section>

      {info && <RoomInfo room={room} online={online} me={me} token={token} onClose={() => setInfo(false)} onLeave={onLeave} onDelete={onDelete} onChanged={onChanged} flash={flash} />}
      {lb && lbIndex >= 0 && <Lightbox items={gallery} index={lbIndex} onIndex={(i) => setLb({ id: gallery[i].id })} onClose={() => setLb(null)} />}
    </div>
  );
}
