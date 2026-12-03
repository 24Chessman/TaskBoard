// Rate limits for POST /api/auth/login and /register only: per client IP, 15-minute window.
//   loginLimiter    counts FAILED logins only (successful ones are given back)
//   registerLimiter counts every request
// The limit is AUTH_RATE_LIMIT_MAX (default 20). It is read per request because server.js loads server/.env after
// the imports have run. In production app.js sets "trust proxy" 1, so the IP is the one the proxy reports.
// shortcut: counters live in this process's memory (reset on restart), use a shared store if there is more than one instance.
import rateLimit from 'express-rate-limit';

const DEFAULT_MAX = 20;
const maxAttempts = () => {
  const value = Number(process.env.AUTH_RATE_LIMIT_MAX);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_MAX;
};

const createLimiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
    ...options,
  });

export const loginLimiter = createLimiter({ skipSuccessfulRequests: true });
export const registerLimiter = createLimiter({});
