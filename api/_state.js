// Shared OAuth `state` helpers. The leading underscore keeps Vercel from
// exposing this file as an endpoint.
//
// state = <issued-at ms, base36>.<128-bit random hex>.<HMAC-SHA256 of the first two parts>
// It is stored in an HttpOnly cookie and must come back unchanged from GitHub.
// The callback checks: cookie === query value (constant-time), signature valid,
// and age <= MAX_AGE_S. The cookie is cleared after one use.
const crypto = require('crypto');

const MAX_AGE_S = 600; // 10 minutes

function key() {
  const secret = process.env.GITHUB_CLIENT_SECRET;
  if (!secret) throw new Error('GITHUB_CLIENT_SECRET is not set');
  return crypto.createHash('sha256').update('oauth-state:' + secret).digest();
}

function sign(body) {
  return crypto.createHmac('sha256', key()).update(body).digest('hex');
}

function createState() {
  const body = Date.now().toString(36) + '.' + crypto.randomBytes(16).toString('hex');
  return body + '.' + sign(body);
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Returns null if valid, otherwise a short reason.
function checkState(fromQuery, fromCookie) {
  if (!fromQuery || !fromCookie) return 'missing';
  if (!safeEqual(fromQuery, fromCookie)) return 'mismatch';
  const parts = fromQuery.split('.');
  if (parts.length !== 3) return 'malformed';
  const body = parts[0] + '.' + parts[1];
  if (!safeEqual(parts[2], sign(body))) return 'bad signature';
  const age = Date.now() - parseInt(parts[0], 36);
  if (!(age >= 0 && age <= MAX_AGE_S * 1000)) return 'expired';
  return null;
}

// Least privilege: public_repo unless GITHUB_SCOPE is explicitly "repo" (private repo).
function scope() {
  const s = (process.env.GITHUB_SCOPE || 'public_repo').trim();
  if (s !== 'public_repo' && s !== 'repo') throw new Error('GITHUB_SCOPE must be "public_repo" or "repo"');
  return s;
}

module.exports = { createState, checkState, scope, MAX_AGE_S };
