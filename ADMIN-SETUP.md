# Admin panel setup (GitHub + Vercel)

The admin lives at `/admin/` (Sveltia CMS) and edits `content/site.json`.
Editors click **Sign In with GitHub**; every **Save** is a commit to your GitHub repo,
and Vercel redeploys the site automatically (usually under a minute).

The GitHub login runs on your own Vercel project: `api/auth.js` and `api/callback.js`.
No other services are needed.

What you can edit: brand name, suffix, logo, footer, email, website, all colors,
fonts, and every heading, paragraph, button, card, part, step and FAQ.
The live demos' internal labels (feed messages, cart products, order rows) stay in code.

---

## Try it now (no setup)

1. In this folder run `node serve.js`
2. Open `http://localhost:5173/admin/` in **Chrome or Edge**
3. Click **Work with Local Repository** and pick this folder
4. Edit, Save, then refresh `http://localhost:5173/`

This edits the files on your disk; nothing goes online.

---

## Go live (one-time, about 10 minutes)

### 1. Push the site to GitHub
Create an empty repo on github.com (e.g. `shopengine-site`), then in this folder:
```
git init -b main
git add .
git commit -m "ShopEngine Labs site + admin"
git remote add origin https://github.com/YOUR-USER/shopengine-site.git
git push -u origin main
```

### 2. Import it into Vercel
vercel.com → **Add New… → Project** → pick the repo.
- Framework preset: **Other**
- Build command: *leave empty*, Output directory: *leave empty* (repo root)

Deploy. Note the URL, e.g. `https://shopengine-site.vercel.app`
(or add your custom domain under Settings → Domains and use that).

### 3. Create a GitHub OAuth App
github.com → Settings → Developer settings → **OAuth Apps → New OAuth App**
- Homepage URL: `https://YOUR-SITE`
- Authorization callback URL: `https://YOUR-SITE/api/callback`

Create it, then **Generate a new client secret**.

### 4. Add the keys to Vercel
Vercel project → Settings → **Environment Variables** (Production):
| Name | Value |
|---|---|
| `GITHUB_CLIENT_ID` | the OAuth app's Client ID |
| `GITHUB_CLIENT_SECRET` | the client secret |
| `GITHUB_SCOPE` *(only if the repo is private)* | `repo`. Leave unset for a public repo: the default is `public_repo`. |

### 5. Point the admin at your repo and site
Edit `admin/config.yml`:
```yaml
repo: YOUR-USER/shopengine-site
base_url: https://YOUR-SITE
```
Commit and push. Vercel redeploys (this also picks up the new env vars).

### 6. Sign in
Open `https://YOUR-SITE/admin/` → **Sign In with GitHub** → approve.

**Who can edit:** anyone you add as a collaborator with write access on the GitHub repo
(repo → Settings → Collaborators). Anyone else can open `/admin/` but can't save.

---

## Notes
- If you use a custom domain, the OAuth callback URL and `base_url` must both use it.
- **Sign In Using Access Token** also works as a backup: a GitHub fine-grained token
  limited to this repo with *Contents: Read and write*.
- Served over http(s), `main.js` loads `content/site.json` before the page shows.
  Opened directly as a file, the page uses the text in `index.html` and the
  `CONFIG` defaults in `main.js`.
- The page `<title>` and social-preview tags are edited in `index.html`, not the CMS
  (link-preview bots don't run JavaScript).
- `.vercelignore` keeps `serve.js`, this guide and the original source file off the live site.
