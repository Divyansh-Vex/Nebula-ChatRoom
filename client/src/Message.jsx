import { Fragment, useEffect, useState } from 'react';
import { ImageOff, Pencil, Scissors, Trash2 } from 'lucide-react';
import { Avatar, Tape } from './ui';
import { cld, clock, linkify, tilt, toneOf, TONES } from './utils';

const Text = ({ text }) => (
  <>
    {linkify(text).map((p, i) =>
      typeof p === 'string'
        ? <Fragment key={i}>{p}</Fragment>
        : <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow">{p.href}</a>
    )}
  </>
);

// A photo, taped to the page. The caption (if any) is written on the white border.
function Polaroid({ m, mine, onOpen }) {
  const [state, setState] = useState('loading'); // loading | ready | broken
  const rot = tilt(m.id, 2.4);
  const tape = TONES[(TONES.indexOf(toneOf(m.name)) + 2) % TONES.length];
  return (
    <figure className={`pola ${state} ${mine ? 'mine' : ''}`} style={{ '--r': `${rot}deg` }}>
      <Tape tone={tape} r={rot > 0 ? -4 : 4} className="top" stripe={m.id.charCodeAt(m.id.length - 1) % 2 === 0} />
      {state === 'broken' ? (
        <span className="ph broken"><ImageOff size={26} />Photo unavailable</span>
      ) : (
        <button type="button" className="ph" onClick={() => onOpen(m)} aria-label={`Open photo from ${m.name}`}>
          <img src={cld(m.img, 'w_720,c_limit,q_auto,f_auto')} alt={m.text || `Photo from ${m.name}`} decoding="async"
            onLoad={() => setState('ready')} onError={() => setState('broken')} />
        </button>
      )}
      <figcaption>
        {m.text && <span className="txt"><Text text={m.text} /></span>}
        <span className="time">{m.edited && <i>edited</i>}<time dateTime={new Date(m.ts).toISOString()}>{clock(m.ts)}</time></span>
      </figcaption>
    </figure>
  );
}

export default function Message({ m, mine, head, onEdit, onDelete, onOpenImage }) {
  const [open, setOpen] = useState(false); // tap to reveal actions on touch screens
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 2600); return () => clearTimeout(t); }, [armed]);
  useEffect(() => { if (!open) setArmed(false); }, [open]);

  if (m.deleted) return <div className="torn"><Scissors size={13} />a note was torn out here</div>;

  return (
    <div className={`msg ${mine ? 'mine' : 'theirs'} ${head ? 'first' : ''} ${open ? 'open' : ''} ${m.img ? 'has-img' : ''}`}
      style={{ '--r': `${tilt(m.id, 0.6)}deg`, '--c': `var(--${mine ? 'denim' : toneOf(m.name)})` }}>
      {!mine && (head ? <Avatar name={m.name} size={36} className="av" /> : <span className="gap" />)}
      <div className="col">
        {head && !mine && <b className="who">{m.name}</b>}
        <div className="row">
          {mine && (
            <div className="acts" role="group" aria-label="Message actions">
              <button onClick={() => { onEdit(m); setOpen(false); }} aria-label={m.img ? 'Edit caption' : 'Edit message'}><Pencil size={14} /></button>
              <button className={armed ? 'danger' : ''} onClick={() => (armed ? onDelete(m) : setArmed(true))} aria-label={armed ? 'Confirm delete' : 'Delete message'}>
                {armed ? 'Delete?' : <Trash2 size={14} />}
              </button>
            </div>
          )}
          {m.img ? (
            <Polaroid m={m} mine={mine} onOpen={onOpenImage} />
          ) : (
            <div className="slip" onClick={() => mine && setOpen((o) => !o)}>
              {head && <Tape tone={mine ? 'sage' : toneOf(m.name)} r={mine ? 3 : -3} className="corner" />}
              <span className="txt"><Text text={m.text} /></span>
              <span className="time">{m.edited && <i>edited</i>}<time dateTime={new Date(m.ts).toISOString()}>{clock(m.ts)}</time></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
