/** @file server/src/middleware/rateLimit.js - In-memory sliding-window rate limiter for Express routes. @owner A @explain Protects authentication, upload, AI, and general API endpoints from abuse without adding external dependencies. @dependsOn none @usedBy server/src/app.js @contract Agent Guide F15 @status real */
export function createRateLimiter({ windowMs, max, keyPrefix = 'api', message = 'Too many requests. Please wait and try again.' }) {
  const buckets = new Map();

  function clientKey(request) {
    const forwarded = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ip = forwarded || request.ip || request.socket?.remoteAddress || 'unknown';
    return `${keyPrefix}:${ip}`;
  }

  return function rateLimit(request, response, next) {
    if (process.env.NODE_ENV === 'test' && request.headers['x-test-rate-limit'] !== '1') {
      return next();
    }
    const now = Date.now();
    const cutoff = now - windowMs;
    const key = clientKey(request);
    const history = (buckets.get(key) || []).filter((timestamp) => timestamp > cutoff);

    if (history.length >= max) {
      const oldest = history[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      response.set('Retry-After', String(retryAfterSec));
      return response.status(429).json({
        error: { code: 'RATE_LIMITED', message, retryAfterSec },
      });
    }

    history.push(now);
    buckets.set(key, history);

    // Opportunistic pruning so long-running processes do not retain stale IPs.
    if (buckets.size > 1000) {
      for (const [entryKey, timestamps] of buckets.entries()) {
        if (!timestamps.length || timestamps[timestamps.length - 1] <= cutoff) {
          buckets.delete(entryKey);
        }
      }
    }

    return next();
  };
}
