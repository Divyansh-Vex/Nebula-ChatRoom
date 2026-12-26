import { useCallback, useEffect, useRef, useState } from 'react';
import { api, connectSocket } from './api';
import { Backdrop, Toast } from './ui';
import Auth from './Auth';
import Sidebar from './Sidebar';
import Chat from './Chat';
import Welcome from './Welcome';
import { CreateRoom, JoinByCode, LeaveRoom } from './Modals';

const KEY = 'nebula.session';
const loadSession = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
// Rooms live in the URL hash (#/r/<id>) so the browser Back button and deep links work, including on phones
const parseHash = () => (location.hash.match(/^#\/r\/([a-f0-9]{24})$/i) || [])[1] || null;

export default function App() {
  const [session, setSession] = useState(loadSession);
  const [notice, setNotice] = useState('');
  const [socket, setSocket] = useState(null);
  const [live, setLive] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [activeId, setActiveId] = useState(parseHash);
  const [nav, setNav] = useState(false);
  const [dlg, setDlg] = useState(null); // 'create' | 'code' | null
  const [leaving, setLeaving] = useState(null); // room being left from the list
  const [toast, setToast] = useState('');
  const joining = useRef(new Set());
  const token = session?.token;

  const flash = useCallback((m) => { setToast(m); setTimeout(() => setToast((t) => (t === m ? '' : t)), 4200); }, []);
  const go = useCallback((id) => {
    if (id) location.hash = `#/r/${id}`;
    else { history.pushState(null, '', location.pathname + location.search); setActiveId(null); }
  }, []);
  useEffect(() => {
    const f = () => setActiveId(parseHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  const logout = useCallback((msg) => {
    localStorage.removeItem(KEY); setSession(null); setRooms([]); setLoaded(false);
    history.replaceState(null, '', location.pathname + location.search); setActiveId(null);
    setNotice(typeof msg === 'string' ? msg : '');
  }, []);
  const onAuth = (t, user) => {
    localStorage.setItem(KEY, JSON.stringify({ token: t, user }));
    setSession({ token: t, user }); setNotice('');
  };

  // Confirm the stored token is still good (and refresh the user record)
  useEffect(() => {
    if (!token) return;
    api('/api/auth/me', { token })
      .then((d) => setSession((s) => { if (!s) return s; const n = { ...s, user: d.user }; localStorage.setItem(KEY, JSON.stringify(n)); return n; }))
      .catch((e) => { if (e.status === 401) logout('Your session expired. Please sign in again.'); });
  }, [token, logout]);

  useEffect(() => {
    if (!token) return;
    const s = connectSocket(token);
    setSocket(s);
    s.on('connect', () => setLive(true));
    s.on('disconnect', () => setLive(false));
    s.on('connect_error', (e) => { setLive(false); if (/Unauthorized/.test(e.message)) logout('Your session expired. Please sign in again.'); });
    return () => { s.disconnect(); setSocket(null); setLive(false); };
  }, [token, logout]);

  const loadRooms = useCallback(async () => {
    try {
      let page = 1, all = [];
      for (;;) {
        const d = await api(`/api/rooms?limit=50&page=${page}`, { token });
        all = all.concat(d.rooms);
        if (page >= d.pagination.totalPages || page >= 6) break;
        page++;
      }
      setRooms(all); setLoaded(true);
      return all;
    } catch (e) {
      if (e.status === 401) logout('Your session expired. Please sign in again.'); else { flash(e.message); setLoaded(true); }
      return [];
    }
  }, [token, logout, flash]);
  useEffect(() => { if (token) loadRooms(); }, [token, loadRooms]);
  // Pick up new open rooms and member counts when the tab regains focus
  useEffect(() => {
    if (!token) return;
    const f = () => document.visibilityState === 'visible' && loadRooms();
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [token, loadRooms]);

  const room = rooms.find((r) => r._id === activeId) || null;

  // Opening an open room you have not joined joins it (this also covers deep links)
  useEffect(() => {
    if (!room || room.isMember || room.isPrivate || joining.current.has(room._id)) return;
    joining.current.add(room._id);
    api(`/api/rooms/${room._id}/join`, { method: 'POST', token })
      .then(() => setRooms((rs) => rs.map((x) => (x._id === room._id ? { ...x, isMember: true, memberCount: x.memberCount + 1 } : x))))
      .catch((e) => { flash(e.message); go(null); })
      .finally(() => joining.current.delete(room._id));
  }, [room, token, flash, go]);

  // A link to a room you cannot see
  useEffect(() => {
    if (loaded && activeId && !room) { flash('That room is not available to you.'); go(null); }
  }, [loaded, activeId, room, flash, go]);

  const openRoom = (r) => { go(r._id); setNav(false); };
  const enterRoom = async (r) => { setDlg(null); await loadRooms(); go(r._id); setNav(false); };

  async function leave(r) {
    try {
      const d = await api(`/api/rooms/${r._id}/leave`, { method: 'POST', token });
      go(null);
      flash(d.deleted ? `${r.name} was deleted.` : `You left ${r.name}.`);
      loadRooms();
    } catch (e) { flash(e.message); }
  }
  async function destroy(r) {
    try {
      await api(`/api/rooms/${r._id}`, { method: 'DELETE', token });
      go(null);
      flash(`${r.name} was deleted.`);
      loadRooms();
    } catch (e) { flash(/Route not found/.test(e.message) ? 'The server needs the host-controls update (see server-patch).' : e.message); }
  }

  // The host removed you, or deleted the room, while you were looking at it
  useEffect(() => {
    if (!socket) return;
    const gone = (msg) => ({ roomId, name }) => {
      if (parseHash() === roomId) { go(null); flash(`${msg} ${name || 'the room'}.`); }
      loadRooms();
    };
    const removed = gone('You were removed from'), deleted = gone('The host deleted');
    socket.on('room:removed', removed); socket.on('room:deleted', deleted);
    return () => { socket.off('room:removed', removed); socket.off('room:deleted', deleted); };
  }, [socket, go, flash, loadRooms]);

  if (!session) return <><Backdrop /><Auth onAuth={onAuth} notice={notice} /></>;

  const user = session.user;
  const inRoom = !!room?.isMember;

  return (
    <div className={`app ${inRoom ? 'in-room' : 'no-room'} ${nav ? 'nav' : ''}`}>
      <Backdrop />
      <Sidebar rooms={rooms} loaded={loaded} activeId={activeId} onOpen={openRoom} user={user} live={live} onLogout={() => logout()}
        onCreate={() => setDlg('create')} onJoinCode={() => setDlg('code')} onLeave={setLeaving} />
      <div className="scrim" onClick={() => setNav(false)} />

      <main className="page">
        {inRoom ? (
          <Chat key={room._id} room={room} socket={socket} live={live} user={user} token={token}
            onMenu={() => setNav(true)} onLeave={leave} onDelete={destroy} onChanged={loadRooms} flash={flash} />
        ) : (
          <Welcome user={user} live={live} onCreate={() => setDlg('create')} onJoinCode={() => setDlg('code')} />
        )}
      </main>

      <Toast text={toast} />
      {leaving && <LeaveRoom room={leaving} isHost={(leaving.createdBy?._id || leaving.createdBy) === user._id} onClose={() => setLeaving(null)} onConfirm={() => { const r = leaving; setLeaving(null); leave(r); }} />}
      {dlg === 'create' && <CreateRoom token={token} onClose={() => setDlg(null)} onDone={enterRoom} />}
      {dlg === 'code' && <JoinByCode token={token} onClose={() => setDlg(null)} onDone={(r, msg) => { if (msg === 'Already a member') flash('You are already in that room.'); enterRoom(r); }} />}
    </div>
  );
}
