// Simple sliding-window limiter, scoped per-socket. Good enough for a
// single-process demo; a multi-instance deployment would need this in
// Redis instead, same scaling note as presence.
//
// Usage: const limiter = createRateLimiter(5, 3000); // 5 actions per 3s
//        if (!limiter.allow(socket.id)) { ...reject... }
function createRateLimiter(maxActions, windowMs) {
  const hits = new Map(); // key -> array of timestamps within the window

  function allow(key) {
    const now = Date.now();
    const timestamps = (hits.get(key) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= maxActions) {
      hits.set(key, timestamps); // keep pruned array even on rejection
      return false;
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    return true;
  }

  function clear(key) {
    hits.delete(key);
  }

  return { allow, clear };
}

module.exports = createRateLimiter;