import { io } from 'socket.io-client';

// Empty in development: requests go to the same origin and Vite proxies them to the backend.
export const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function api(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw Object.assign(
      new Error('Cannot reach the server. Is the backend running, and does BACKEND_URL in .env point to it?'),
      { status: 0 }
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    // Zod errors arrive as "field: message"; show the first one in plain words.
    const first = data.errors?.[0];
    const msg = typeof first === 'string' ? first.replace(/^(\w+):\s*/, (_, k) => `${k[0].toUpperCase()}${k.slice(1)}: `) : null;
    throw Object.assign(new Error(msg || data.message || `Request failed (${res.status})`), { status: res.status });
  }
  return data;
}

export const connectSocket = (token) =>
  io(BASE || undefined, { auth: { token }, reconnectionDelayMax: 4000 });

// Promise wrapper around a Socket.IO emit with acknowledgement + timeout
export const ack = (socket, event, data) =>
  new Promise((resolve) =>
    socket
      .timeout(6000)
      .emit(event, data, (err, a) => resolve(err ? { ok: false, error: 'The server did not respond' } : a))
  );

// Signed direct upload to Cloudinary. The server only signs { timestamp, folder };
// the API secret never reaches the browser, and the file never touches our server.
export async function uploadImage(file, token, onProgress, signal) {
  const sig = await api('/api/uploads/signature', { token });
  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', sig.apiKey);
  fd.append('timestamp', sig.timestamp);
  fd.append('signature', sig.signature);
  fd.append('folder', sig.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let d = null;
      try { d = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300 && d?.secure_url) resolve(d);
      else reject(new Error(d?.error?.message || 'The photo could not be uploaded'));
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'));
    xhr.onabort = () => reject(Object.assign(new Error('Upload cancelled'), { aborted: true }));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(fd);
  });
}
