import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText, tilt, toneOf } from './utils';

// Strip of washi tape. Pure CSS; `tone` picks the colour, `r` the angle.
export const Tape = ({ tone = 'mustard', r = -3, className = '', stripe = false, style }) => (
  <i className={`tape ${stripe ? 'st' : ''} ${className}`} style={{ '--c': `var(--${tone})`, '--r': `${r}deg`, ...style }} aria-hidden="true" />
);

// Punched-out sticker avatar: initial on a tape-coloured disc with a white border
export const Avatar = ({ name = '?', size = 34, className = '' }) => (
  <span
    className={`avatar ${className}`}
    title={name}
    style={{ '--s': `${size}px`, '--c': `var(--${toneOf(name)})`, '--r': `${tilt(name, 6)}deg` }}
    aria-hidden="true"
  >
    {name[0]?.toUpperCase()}
  </span>
);

// Rubber-stamp planet: the little nod to the name
export const Logo = ({ size = 40 }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="1 0" />
    <circle cx="32" cy="32" r="25.5" fill="none" stroke="currentColor" strokeWidth="1" opacity=".5" />
    <path d="M12 38a24 8 0 0 1 40-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" transform="rotate(-20 32 33)" />
    <circle cx="32" cy="32" r="12" fill="var(--mustard)" stroke="currentColor" strokeWidth="2.4" />
    <path d="M20.5 33a24 8 0 0 0 23 9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" transform="rotate(-20 32 33)" />
    <path d="M12.6 40.4a24 8 0 0 0 38.8-9.3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" transform="rotate(-20 32 33)" />
    <circle cx="46" cy="14" r="1.6" fill="currentColor" />
    <circle cx="15" cy="19" r="1.1" fill="currentColor" />
  </svg>
);

export const Spinner = ({ label = 'Loading' }) => (
  <span className="spin" role="status" aria-label={label}><i /><i /><i /></span>
);

// Admit-one ticket that holds a private room's invite code
export function Ticket({ code, caption = 'Invite code', compact = false }) {
  const [done, setDone] = useState(false);
  if (!code) return null;
  const copy = async () => {
    if (await copyText(code)) { setDone(true); setTimeout(() => setDone(false), 1800); }
  };
  return (
    <div className={`ticket ${compact ? 'compact' : ''}`}>
      <div className="stub">
        <span className="cap">{caption}</span>
        <b className="code" aria-label={`Invite code ${code.split('').join(' ')}`}>
          {code.slice(0, 4)}<i aria-hidden="true">·</i>{code.slice(4)}
        </b>
      </div>
      <button type="button" className="tear" onClick={copy} aria-label="Copy invite code">
        {done ? <Check size={16} strokeWidth={2.6} /> : <Copy size={16} />}
        <span>{done ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
}

// Dialog with focus trap, Escape to close, and focus restore
export function Modal({ onClose, label, children, className = '' }) {
  const box = useRef();
  useEffect(() => {
    const prev = document.activeElement;
    const el = box.current;
    (el.querySelector('[data-autofocus]') || el.querySelector('input,textarea,button'))?.focus();
    const key = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const f = [...el.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea,a[href]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`slip-card ${className}`} role="dialog" aria-modal="true" aria-label={label} ref={box}>
        <Tape tone="mustard" r={-2} className="top" />
        {children}
      </div>
    </div>
  );
}

export const Toast = ({ text }) => (text ? <div className="toast" role="status"><Tape tone="denim" r={-4} className="top" />{text}</div> : null);

// The desk everything is pinned to
export const Backdrop = () => <div className="desk" aria-hidden="true" />;

// Hand-painted "photographs" for the sign-in collage (no network images needed)
export function Scene({ kind }) {
  if (kind === 'dusk') return (
    <svg viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Hills at dusk">
      <defs><linearGradient id="sk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6f7fa8" /><stop offset=".55" stopColor="#e7a58f" /><stop offset="1" stopColor="#f4d29a" /></linearGradient></defs>
      <rect width="240" height="180" fill="url(#sk1)" />
      <circle cx="150" cy="104" r="22" fill="#fbe7b7" opacity=".95" />
      <path d="M0 118 C40 92 80 110 120 100 S200 88 240 108 V180 H0Z" fill="#6c7aa0" opacity=".8" />
      <path d="M0 136 C50 112 90 138 140 124 S210 116 240 130 V180 H0Z" fill="#4c5b7f" />
      <path d="M0 158 C60 140 110 164 170 150 S220 146 240 152 V180 H0Z" fill="#2f3b58" />
    </svg>
  );
  if (kind === 'night') return (
    <svg viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Night sky with a ringed planet">
      <defs>
        <radialGradient id="nb1" cx=".3" cy=".4" r=".7"><stop offset="0" stopColor="#c978a8" stopOpacity=".85" /><stop offset="1" stopColor="#c978a8" stopOpacity="0" /></radialGradient>
        <radialGradient id="nb2" cx=".75" cy=".6" r=".6"><stop offset="0" stopColor="#6d86d6" stopOpacity=".8" /><stop offset="1" stopColor="#6d86d6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="240" height="180" fill="#171c33" />
      <rect width="240" height="180" fill="url(#nb1)" /><rect width="240" height="180" fill="url(#nb2)" />
      {[[20, 24], [58, 60], [92, 18], [128, 44], [170, 22], [210, 58], [30, 120], [74, 150], [196, 130], [224, 28], [110, 120], [150, 160]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.6} fill="#fff" opacity={i % 2 ? 0.7 : 0.95} />)}
      <g transform="rotate(-18 150 96)"><ellipse cx="150" cy="96" rx="44" ry="10" fill="none" stroke="#f4d9a0" strokeWidth="3" opacity=".9" /><circle cx="150" cy="96" r="21" fill="#e8bd5b" /><ellipse cx="150" cy="96" rx="44" ry="10" fill="none" stroke="#f4d9a0" strokeWidth="3" clipPath="inset(50% 0 0 0)" /></g>
    </svg>
  );
  return (
    <svg viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Sailboat on a calm sea">
      <rect width="240" height="180" fill="#cfe0e4" />
      <circle cx="68" cy="52" r="20" fill="#f7e7bd" />
      <rect y="96" width="240" height="84" fill="#7fa3b0" />
      {[104, 116, 130, 146, 164].map((y, i) => <path key={y} d={`M0 ${y} q30 ${i % 2 ? -5 : 5} 60 0 t60 0 t60 0 t60 0`} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth="2" />)}
      <path d="M126 92 L126 52 L158 90Z" fill="#fbf6e8" /><path d="M122 92 L122 62 L100 90Z" fill="#e0a49b" />
      <path d="M104 96 H162 L154 108 H112Z" fill="#3a465f" />
    </svg>
  );
}
