// Simple in-memory sliding window rate limiter. Each limiter keeps its own count.
function rateLimiter({ maxRequests = 100, windowMs = 60000 } = {}) {
  const windows = new Map();

  // Cleanup stale entries every 5 minutes
  setInterval(() => {
    const oldest = Date.now() - windowMs;
    for (const [key, timestamps] of windows) {
      if (timestamps[timestamps.length - 1] <= oldest) windows.delete(key);
    }
  }, 300000).unref();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const timestamps = (windows.get(key) || []).filter((t) => t > now - windowMs);
    const allowed = timestamps.length < maxRequests;
    if (allowed) timestamps.push(now);
    windows.set(key, timestamps);

    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', maxRequests - timestamps.length);

    if (!allowed) {
      res.setHeader('Retry-After', Math.ceil((timestamps[0] + windowMs - now) / 1000));
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    next();
  };
}

module.exports = rateLimiter;
