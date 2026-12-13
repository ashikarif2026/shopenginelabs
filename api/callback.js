// GET /api/callback: step 2 of "Sign In with GitHub" for the admin (/admin/).
// GitHub redirects here with ?code=…; we swap it for an access token and hand the
// token to the admin window using the Decap/Sveltia popup protocol.
// Needs env vars GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.
const { checkState } = require('./_state');

function page(status, payload) {
  const message = 'authorization:github:' + status + ':' + JSON.stringify(payload);
  // Only ever post the token to this same origin (the admin lives on this site).
  return '<!doctype html><html><head><meta charset="utf-8"><title>Signing in…</title></head><body>' +
    '<p style="font:14px system-ui;padding:24px">' + (status === 'success' ? 'Signed in. You can close this window.' : 'Sign-in failed. You can close this window and try again.') + '</p>' +
    '<script>(function(){var msg=' + JSON.stringify(message).replace(/</g, '\\u003c') + ';var o=location.origin;' +
    'if(!window.opener){return;}' +
    'function receive(e){if(e.origin!==o)return;window.opener.postMessage(msg,o);window.removeEventListener("message",receive);}' +
    'window.addEventListener("message",receive,false);' +
    'window.opener.postMessage("authorizing:github",o);})();</script></body></html>';
}

function readCookie(header, name) {
  const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]+)').exec(header || '');
  return m ? m[1] : null;
}

module.exports = async (req, res) => {
  const send = (status, payload) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', 'oauth_state=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    res.end(page(status, payload));
  };

  const q = new URL(req.url, 'http://localhost').searchParams;
  const code = q.get('code'), state = q.get('state');
  if (q.get('error')) return send('error', { message: q.get('error_description') || q.get('error') });
  if (!code) return send('error', { message: 'Missing code from GitHub.' });
  const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
  if (!GITHUB_CLIENT_ID || !GITHUB_CLIENT_SECRET) return send('error', { message: 'GitHub OAuth env vars are not set on Vercel.' });

  // Random + signed + max 10 min old + must match the HttpOnly cookie set by /api/auth.
  const bad = checkState(state, readCookie(req.headers.cookie, 'oauth_state'));
  if (bad) return send('error', { message: 'Login expired or invalid (' + bad + '). Please try again.' });

  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: GITHUB_CLIENT_ID, client_secret: GITHUB_CLIENT_SECRET, code })
    });
    const data = await r.json();
    if (!data.access_token) return send('error', { message: data.error_description || 'GitHub did not return a token.' });
    return send('success', { token: data.access_token, provider: 'github' });
  } catch (e) {
    return send('error', { message: 'Could not reach GitHub.' });
  }
};
