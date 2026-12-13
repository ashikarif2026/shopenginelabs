// GET /api/auth: step 1 of "Sign In with GitHub" for the admin (/admin/).
// Sends the editor to GitHub's consent screen. Runs as a Vercel serverless function.
// Env vars: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET (used to sign `state`),
// optional GITHUB_SCOPE = "public_repo" (default, public repo) or "repo" (private repo only).
const { createState, scope, MAX_AGE_S } = require('./_state');

module.exports = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  let state, sc;
  try {
    if (!clientId) throw new Error('GITHUB_CLIENT_ID is not set');
    state = createState();
    sc = scope(); // the scope the CMS asks for in the URL is ignored on purpose
  } catch (e) {
    res.statusCode = 500;
    return res.end('Admin login is not configured: ' + e.message);
  }
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = proto + '://' + req.headers.host;
  const url = 'https://github.com/login/oauth/authorize?' + new URLSearchParams({
    client_id: clientId,
    redirect_uri: origin + '/api/callback',
    scope: sc,
    state
  });
  // The state cookie protects the callback against forged login responses (CSRF).
  res.setHeader('Set-Cookie', 'oauth_state=' + state + '; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=' + MAX_AGE_S);
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 302;
  res.setHeader('Location', url);
  res.end();
};
