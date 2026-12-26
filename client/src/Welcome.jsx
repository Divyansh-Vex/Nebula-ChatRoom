import { KeyRound, Plus } from 'lucide-react';
import { Logo, Scene, Tape } from './ui';

export default function Welcome({ user, live, onCreate, onJoinCode }) {
  return (
    <div className="welcome">
      <figure className="pola hero-pola">
        <Tape tone="mustard" r={-4} className="top" />
        <span className="ph"><Scene kind="night" /></span>
        <figcaption><span className="txt">hello, {user.username}</span></figcaption>
      </figure>
      <div className="w-copy">
        <Logo size={44} />
        <h2 className="display">Pick a page to write on</h2>
        <p>Choose a room from the list, or start one of your own. Photos you send land on the page as pinned-up prints.</p>
        <div className="w-actions">
          <button className="btn primary" onClick={onCreate}><Plus size={17} strokeWidth={2.6} />New room</button>
          <button className="btn paper" onClick={onJoinCode}><KeyRound size={16} />Join with code</button>
        </div>
        <span className={`status ${live ? 'live' : ''}`}><i className="dot" />{live ? 'Connected' : 'Connecting…'}</span>
      </div>
    </div>
  );
}
