import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { cld, clock, longDate } from './utils';

export default function Lightbox({ items, index, onIndex, onClose }) {
  const m = items[index];
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      else if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
    };
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [index, items.length, onClose, onIndex]);
  if (!m) return null;

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lb-bar">
        <span className="hand">{items.length > 1 ? `${index + 1} of ${items.length} in this room` : 'Photo'}</span>
        <a className="icon" href={m.img} target="_blank" rel="noopener noreferrer" aria-label="Open original in a new tab"><ExternalLink size={18} /></a>
        <button className="icon" onClick={onClose} aria-label="Close viewer" data-autofocus autoFocus><X size={20} /></button>
      </div>
      {index > 0 && <button className="lb-nav prev" onClick={() => onIndex(index - 1)} aria-label="Previous photo"><ChevronLeft size={26} /></button>}
      {index < items.length - 1 && <button className="lb-nav next" onClick={() => onIndex(index + 1)} aria-label="Next photo"><ChevronRight size={26} /></button>}
      <figure className="pola big" key={m.id}>
        <span className="ph"><img src={cld(m.img, 'w_1800,c_limit,q_auto,f_auto')} alt={m.text || `Photo from ${m.name}`} /></span>
        <figcaption>
          <span className="txt">{m.text}</span>
          <small>{m.name} · {longDate(m.ts)}, {clock(m.ts)}</small>
        </figcaption>
      </figure>
    </div>
  );
}
