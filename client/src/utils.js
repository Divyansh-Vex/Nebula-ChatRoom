// Small pure helpers shared across the app.

export const hash = (s) => {
  let k = 7;
  for (const c of String(s)) k = (k * 31 + c.charCodeAt(0)) >>> 0;
  return k;
};

// Every person / room gets a stable washi-tape colour (see --sage etc. in index.css)
export const TONES = ['sage', 'rose', 'mustard', 'denim', 'lilac'];
export const toneOf = (s) => TONES[hash(s) % TONES.length];
// A stable little tilt in degrees, so every scrap of paper sits at its own angle
export const tilt = (s, max = 1) => ((hash(`${s}~`) % 2001) / 1000 - 1) * max;

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export { sameDay };
export const clock = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const longDate = (ts) => new Date(ts).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
export const dayLabel = (ts) => {
  if (sameDay(ts, Date.now())) return 'Today';
  if (sameDay(ts, Date.now() - 864e5)) return 'Yesterday';
  return new Date(ts).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
};

// Cloudinary delivers resized, auto-format images when a transformation is inserted into the URL.
// The original URL is what gets stored in the message; only the display URL is transformed.
export const cld = (url, t) =>
  typeof url === 'string' && url.includes('/image/upload/') ? url.replace('/image/upload/', `/image/upload/${t}/`) : url;

// Turn plain text into text + link tokens. Never uses innerHTML, so it is XSS-safe by construction.
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
export function linkify(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ href: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    } catch { return false; }
  }
}

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // Cloudinary's free-plan image limit

// Validate, and shrink big photos before upload: phone photos are often 5 to 12 MB,
// which is slow on mobile data and unnecessary for a chat bubble.
export async function prepareImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Only images can be pinned to the page');
  const keep = file.type === 'image/gif' || file.type === 'image/svg+xml';
  const MAX_EDGE = 2000;

  if (!keep && typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
      if (scale < 1 || file.size > 1.5 * 1024 * 1024) {
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * scale);
        c.height = Math.round(bmp.height * scale);
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close?.();
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
        if (blob && blob.size < file.size) {
          file = new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
        }
      } else bmp.close?.();
    } catch { /* format the browser cannot decode (e.g. HEIC): upload as is */ }
  }
  if (file.size > MAX_IMAGE_BYTES) throw new Error('That photo is over 10 MB. Try a smaller one.');
  return file;
}
