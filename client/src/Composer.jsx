import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Paperclip, Pencil, RotateCw, Send, X } from 'lucide-react';
import { ack, uploadImage } from './api';
import { Tape } from './ui';
import { prepareImage } from './utils';

const Composer = forwardRef(function Composer({ room, socket, live, token, flash, editing, onDoneEdit, onSending }, ref) {
  const [text, setText] = useState('');
  const [att, setAtt] = useState(null); // { preview, file, progress, status: uploading|done|error, url, error, ctrl }
  const [busy, setBusy] = useState(false);
  const ta = useRef(), pick = useRef(), lastTyping = useRef(0), seq = useRef(0), attRef = useRef(null);
  const coarse = useMemo(() => window.matchMedia?.('(pointer: coarse)').matches, []);
  attRef.current = att;

  // Grow the textarea with its content
  useEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [text]);

  // Entering edit mode loads the message into the field
  useEffect(() => {
    if (editing) { setText(editing.text); ta.current?.focus(); }
  }, [editing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dropAtt = useCallback(() => {
    seq.current++;
    const a = attRef.current;
    if (a) { a.ctrl?.abort(); URL.revokeObjectURL(a.preview); }
    setAtt(null);
  }, []);
  useEffect(() => () => { const a = attRef.current; if (a) { a.ctrl?.abort(); URL.revokeObjectURL(a.preview); } }, []);

  const begin = useCallback(async (file, preview) => {
    const id = ++seq.current;
    const ctrl = new AbortController();
    setAtt({ preview, file, progress: 0, status: 'uploading', ctrl });
    try {
      const r = await uploadImage(file, token, (p) => id === seq.current && setAtt((a) => a && { ...a, progress: p }), ctrl.signal);
      if (id !== seq.current) return;
      setAtt((a) => a && { ...a, progress: 1, status: 'done', url: r.secure_url });
    } catch (e) {
      if (e.aborted || id !== seq.current) return;
      setAtt((a) => a && { ...a, status: 'error', error: e.message });
      flash(e.message);
    }
  }, [token, flash]);

  const addFile = useCallback(async (f) => {
    if (editing) { flash('Finish editing first, then add a photo.'); return; }
    let ready;
    try { ready = await prepareImage(f); } catch (e) { flash(e.message); return; }
    const old = attRef.current;
    if (old) { old.ctrl?.abort(); URL.revokeObjectURL(old.preview); }
    begin(ready, URL.createObjectURL(ready));
  }, [begin, editing, flash]);
  useImperativeHandle(ref, () => ({ addFile, focus: () => ta.current?.focus() }), [addFile]);

  const stopTyping = () => { if (lastTyping.current) socket?.emit('typing:stop', { roomId: room._id }); lastTyping.current = 0; };
  const onChange = (e) => {
    const v = e.target.value; setText(v);
    if (v && !editing && live && Date.now() - lastTyping.current > 2000) {
      lastTyping.current = Date.now();
      socket.emit('typing:start', { roomId: room._id });
    }
  };
  const cancelEdit = () => { onDoneEdit(); setText(''); };

  async function submit(e) {
    e?.preventDefault();
    if (busy) return;
    const t = text.trim();

    if (editing) {
      if (!t) return;
      if (!live) { flash('Reconnecting. Try again in a moment.'); return; }
      setBusy(true);
      const a = await ack(socket, 'message:edit', { messageId: editing.id, content: t });
      setBusy(false);
      if (a.ok) { onDoneEdit(); setText(''); } else flash(a.error || 'Could not save the edit');
      return;
    }

    const hasImg = att?.status === 'done';
    if (att?.status === 'uploading') { flash('Your photo is still developing. One moment.'); return; }
    if (att?.status === 'error') { flash('The photo did not upload. Retry it or remove it.'); return; }
    if (!t && !hasImg) return;
    if (!live) { flash('Reconnecting. Try again in a moment.'); return; }

    stopTyping(); setBusy(true); onSending?.(); setText('');
    const a = await ack(socket, 'message:send', { roomId: room._id, content: t, ...(hasImg && { imageUrl: att.url }) });
    setBusy(false);
    if (a.ok) { if (hasImg) dropAtt(); ta.current?.focus(); }
    else { setText((x) => x || t); flash(a.error || 'Could not send'); }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && editing) cancelEdit();
    else if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  };
  const onPaste = (e) => {
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); addFile(f); }
  };

  const canSend = !busy && (editing ? !!text.trim() : (!!text.trim() || att?.status === 'done') && att?.status !== 'uploading');
  const pct = Math.round((att?.progress || 0) * 100);

  return (
    <form className="composer" onSubmit={submit}>
      {editing && (
        <div className="edit-bar"><Pencil size={13} />Editing your message
          <button type="button" onClick={cancelEdit} aria-label="Cancel edit"><X size={14} /></button>
        </div>
      )}

      {att && (
        <div className={`attach ${att.status}`} style={{ '--p': att.progress }}>
          <figure className="pola mini">
            <Tape tone="mustard" r={-5} className="top" />
            <img src={att.preview} alt="Photo ready to send" />
          </figure>
          <div className="att-txt">
            {att.status === 'uploading' && <><b>Developing…</b><small>{pct}% uploaded</small></>}
            {att.status === 'done' && <><b>Ready to pin up</b><small>Add a caption, or just send it</small></>}
            {att.status === 'error' && <><b>Did not upload</b><small>{att.error}</small></>}
          </div>
          {att.status === 'error' && <button type="button" className="mini-btn" onClick={() => begin(att.file, att.preview)}><RotateCw size={14} />Retry</button>}
          <button type="button" className="icon sm" onClick={dropAtt} aria-label="Remove photo"><X size={16} /></button>
        </div>
      )}

      <div className="field">
        <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addFile(f); }} />
        <button type="button" className="icon attach-btn" onClick={() => pick.current.click()} disabled={!!editing} aria-label="Attach a photo" title="Attach a photo">
          <Paperclip size={20} />
        </button>
        <textarea ref={ta} rows={1} value={text} onChange={onChange} onBlur={stopTyping} onKeyDown={onKeyDown} onPaste={onPaste}
          placeholder={editing ? 'Edit your message' : att ? 'Add a caption' : `Write on this page`} maxLength={2000} aria-label="Message" />
        {text.length > 1700 && <span className="count" aria-live="polite">{text.length}/2000</span>}
        <button className="send" disabled={!canSend} aria-label={editing ? 'Save edit' : 'Send message'}><Send size={18} /></button>
      </div>
    </form>
  );
});

export default Composer;
