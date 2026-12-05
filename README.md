<div align="center">

<img src="public/assets/images/logo.svg" alt="GitHub Profile Studio logo" width="88" height="88">

# GitHub Profile Studio

**Design a beautiful GitHub profile README in minutes — no Markdown, no sign-up, no API keys.**

Pick a template, fetch your public GitHub info, add your tech stack, stats and links,
watch the live preview, then copy the Markdown or download `README.md`.

[![PHP 8.2–8.4](https://img.shields.io/badge/PHP-8.2%20%E2%80%93%208.4-777BB4?style=flat-square&logo=php&logoColor=white)](#requirements)
[![Vanilla JS](https://img.shields.io/badge/JavaScript-vanilla%20ES%20modules-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](#how-it-works)
[![No build step](https://img.shields.io/badge/build%20step-none-2ea043?style=flat-square)](#how-it-works)
[![Database optional](https://img.shields.io/badge/database-optional-0969da?style=flat-square&logo=mysql&logoColor=white)](#configuration)
[![WCAG 2.1 AA](https://img.shields.io/badge/accessibility-WCAG%202.1%20AA-6d4aff?style=flat-square)](#accessibility)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

[Features](#features) · [Quick start](#quick-start) · [Deploy](#deploy-on-shared-hosting) · [Configuration](#configuration) · [Admin panel](#admin-panel) · [API](#api) · [Contributing](#contributing)

<br>

<img src="docs/screenshots/editor.png" alt="The editor: section navigation on the left, the Tech Stack panel in the middle and a live README preview on the right" width="100%">

</div>

---

## Why GitHub Profile Studio?

Most profile generators are either a long form that spits out Markdown you can't preview, or a heavy SPA that needs a
Node server. GitHub Profile Studio is different:

- **⚡ Instant and lightweight** — the editor loads in about **90 KB gzipped**. No framework, no CDN, no build step.
- **🏠 Runs anywhere PHP runs** — designed for cheap shared hosting and cPanel. No Node.js, Docker, Redis or workers.
- **🔒 Private by design** — your README is generated in your browser and never sent to the server. No accounts, no analytics.
- **👀 Real live preview** — a GitHub-style renderer updates as you type, in light and dark mode.
- **🧩 Everything optional** — every section can be switched off, reordered and restyled.

## Features

<table>
<tr>
<td width="50%" valign="top">

### 🎨 Templates
15 professionally designed layouts — Minimal, Software Engineer, AI/ML, Full Stack, Backend, Frontend, DevOps,
Data Scientist, Open Source, Cybersecurity, Student, Creative, Modern Dark, Minimalist and Statistics-Focused.
Switching templates **keeps your content**; only layout and styles change.

### 🐙 GitHub integration
Enter a username and your public name, bio, location, company, website, avatar and social links are filled in
automatically — only into fields you haven't filled yourself. **Repository insights** show your stars, forks and
language mix, and add your top languages to the tech stack or your most-starred repositories to the showcase in one
click. No OAuth, no token required.

### 🛠️ Tech stack — 460+ technologies
Searchable catalog across 9 categories (languages, frontend, backend, AI/ML & data, databases, cloud & DevOps,
mobile, testing, tools) with local icons, popular and recent lists, drag-and-drop ordering, and three display
styles: Shields.io badges, icons or plain names. Optionally grouped by category.

### 📊 Statistics & trophies
Stats card, top languages, contribution streak, profile summary, activity graph and GitHub trophies — with themes,
layouts and per-trophy filtering. Every provider URL is configurable.

</td>
<td width="50%" valign="top">

### 🌐 Social & donation links
26 social platforms and 7 donation platforms. Type a username or a URL — it is turned into a validated link and
shown as badges, icons or text.

### 🏷️ Badges, projects & more
- Shields.io **badge builder** with an instant local preview (works offline) and presets
- **Project showcase** as a list, table or repository pin cards
- **Fun components**: typing header, dev quotes, jokes, memes, coding GIFs, greetings
- **Visitor counter** served by your own server
- Unlimited **custom sections** in raw Markdown (experience, education, certifications…)

### ✍️ Editor
Undo/redo · autosave in the browser · section enable/disable and reordering · per-section and full reset ·
JSON export/import of your configuration · one-click copy (with fallbacks) · `README.md` download ·
raw Markdown view · keyboard shortcuts.

### 📱 Responsive
Three columns on desktop, a slide-over preview on tablets, and a tabbed layout with a fixed action bar on phones.

</td>
</tr>
</table>

## Screenshots

| Homepage | Templates |
|:---:|:---:|
| <img src="docs/screenshots/home.png" alt="Homepage with hero section and example profile card" width="100%"> | <img src="docs/screenshots/templates.png" alt="Template picker inside the editor" width="100%"> |
| **Mobile editor & preview** | **Admin dashboard** |
| <img src="docs/screenshots/mobile.png" alt="Editor and live preview on a phone" width="100%"> | <img src="docs/screenshots/admin.png" alt="Optional admin dashboard with system checks" width="100%"> |

> Screenshots were taken offline, so external images (badges, stats cards) are shown as stand-ins.

## Quick start

You only need PHP 8.2 or newer.

```bash
git clone https://github.com/YOUR_USERNAME/github-profile-studio.git
cd github-profile-studio
php -S localhost:8000 -t public public/router.php
```

Open **http://localhost:8000** and click **Start Creating**.

> `public/router.php` mirrors the `.htaccess` rewrite rules for PHP's built-in server. Apache and LiteSpeed use
> `.htaccess` directly.

### Publishing your profile README

GitHub shows a README on your profile when it lives in a **public repository named exactly like your username**:

1. Create a public repository called `your-username`.
2. Add a `README.md` at its root with the generated Markdown (or upload the downloaded file).
3. Commit — your profile page now shows it.

## Requirements

| | |
|---|---|
| **PHP** | 8.2, 8.3 or 8.4 with `curl`, `json`, `mbstring` (on older PHP the site shows a clear "needs PHP 8.2" message) |
| **Web server** | Apache or LiteSpeed (`mod_rewrite` recommended, not required) |
| **Storage** | A writable `storage/` directory |
| **Database** | *Optional* — MySQL 8 / MariaDB with `pdo_mysql`, only to keep visitor counts in a database |

## Deploy on shared hosting

> **Tip:** deploy a [release build](#release-build) — it is the same app with minified JavaScript and CSS, and without
> the development files (`tests/`, `tools/`, `docs/`).

### Option A — point a domain at `public/` (recommended)

1. **PHP version** — in cPanel open *MultiPHP Manager* (or *Select PHP Version*) and choose 8.2+.
2. **Upload** — extract the project **next to** `public_html` (not inside it), e.g. `~/github-profile-studio/`.
3. **Document root** — set your domain or subdomain's document root to `github-profile-studio/public`.
4. **Config** — copy `config.example.php` to `config/config.php` and set at least `app.url` and `visitor.hash_salt`.
5. **Permissions** — make `storage/` and its subfolders writable by PHP (usually `755`, or `775` if needed — never `777`).
6. **HTTPS** — enable SSL (e.g. *AutoSSL*), then uncomment the `Strict-Transport-Security` header in `public/.htaccess`.
7. **Check** — open `/api/health.php`. You should see `"status": "ok"`.

### Option B — everything inside `public_html`

If you can't change the document root, extract the project's contents directly into `public_html/`. The root
`.htaccess` routes every request into `public/`, and `app/`, `storage/`, `config/` and `database/` each carry a
deny-all `.htaccess`. Pages will be served under `/public/…`. Verify that `/config/config.php` and `/storage/`
return 403 or 404.

### Recommended: a GitHub token

Unauthenticated GitHub API calls are limited to **60 per hour per IP**, and shared hosting IPs are often shared.
Create a fine-grained token with **no permissions** (public data needs none) and add it to `config/config.php`:

```php
'github' => ['token' => 'github_pat_…'],
```

The token stays on the server and is never sent to browsers. If the server proxy is unavailable or rate-limited,
the editor automatically falls back to calling the GitHub API from the visitor's browser.

### Updating

Upload the new version over the old one, keeping `config/config.php` and the `storage/` directory.

> **cPanel users:** MultiPHP Manager saves your PHP version as a *cPanel-generated handler* block inside the
> `.htaccess` of your document root. Extracting an update replaces that file, and the site silently falls back to the
> server's default PHP — often 7.x, which breaks the app. After every update, open **MultiPHP Manager**, select PHP
> 8.2+ for the domain again and click **Apply** (or keep a copy of that block and paste it back).

## Configuration

All settings live in `config/config.php` (copied from [`config.example.php`](config.example.php)). Every key is
optional — the app runs with no config file at all.

| Key | Default | Description |
|---|---|---|
| `app.name` | `GitHub Profile Studio` | Site name shown in the header and titles |
| `app.url` | *auto-detected* | Public base URL, used in visitor-counter links |
| `app.env` | `production` | `development` shows PHP errors; `production` only logs them |
| `github.token` | *empty* | Optional server-side token: 60 → 5,000 API requests/hour |
| `visitor.driver` | `file` | `file` (no database), `mysql` or `disabled` |
| `visitor.count_policy` | `every_request` | or `daily_unique` (salted daily hash per visitor) |
| `visitor.hash_salt` | *random per install* | Secret salt for visitor hashes |
| `rate_limits.*` | `github` 30/min · `visitor` 120/min · `admin_login` 5/15 min | `[max, seconds]` per client |
| `admin.*` | disabled | See [Admin panel](#admin-panel) |

### Optional: MySQL for the visitor counter

```bash
mysql -u USER -p DATABASE < database/schema.sql
```

Then set `'visitor' => ['driver' => 'mysql']` and fill in the `'database'` section.

### External providers

Stats cards, trophies, typing headers, banners, quotes and jokes are images rendered by independent open-source
services; the generated README simply links to them.

| Component | Default provider |
|---|---|
| Stats, top languages, pin cards | github-readme-stats |
| Contribution streak | GitHub Readme Streak Stats |
| Activity graph | GitHub Readme Activity Graph |
| Profile summary | GitHub Profile Summary Cards |
| Trophies | GitHub Profile Trophy |
| Typing header · Banner | Readme Typing SVG · capsule-render |
| Badges · Icons | Shields.io · Simple Icons CDN |

Public instances can be slow or rate-limited. You can set **server-wide defaults** in the admin panel, and every user
can override any provider in *Editor → Settings → External providers*. Priority: user setting → server default → built-in.

## Admin panel

An optional admin area at `/admin/`. It is **disabled by default** — every admin URL returns 404 until you enable it —
and the editor never depends on it.

1. Set `'admin' => ['enabled' => true]` in `config/config.php`.
2. Open `/admin/login.php`. With no password set yet, it offers to turn a password of your choice (12+ characters)
   into a secure hash. Nothing is stored on the server.
3. Paste the `'password_hash' => '…'` line it shows into the `'admin'` section of your config and sign in.
4. Recommended: restrict access with `'allowed_ips' => ['203.0.113.7']`.

| Page | What you can do |
|---|---|
| **Dashboard** | System checks, counter/catalog/cache figures, configuration warnings |
| **Visitor counters** | Search, set (e.g. when migrating from another service) and delete counters |
| **Technologies** | Add, edit and delete catalog entries |
| **Templates** | Edit template JSON with validation; add, duplicate, reorder, delete |
| **Settings & providers** | Site name and URLs, counter driver and policy, rate limits, default provider URLs |
| **Cache · Error log** | Inspect and clear |

Catalog and template edits are written to `public/data/*.json` (which must be writable) with automatic backups and
one-click restore. Admin settings are stored in `storage/admin/settings.json`; secrets such as the database password,
GitHub token and admin password can only be changed in `config.php`.

## How it works

```text
 Browser                                               Server (PHP)
┌──────────────────────────────────────────┐        ┌───────────────────────────────┐
│ Editor panels ──► State store            │        │ /api/github-*  ──► api.github.com
│   (undo/redo, autosave to localStorage)  │ fetch  │   file cache + ETag, rate limit│
│                    │                     │ ─────► │                               │
│                    ▼                     │        │ /api/visitor-counter ─► SVG    │
│ Markdown engine (one builder per section)│        │   file or MySQL storage        │
│        │                     │           │        │                               │
│        ▼                     ▼           │        │ /admin (optional)             │
│ Live preview          Copy / README.md   │        └───────────────────────────────┘
│ (marked + DOMPurify)                     │
└──────────────────────────────────────────┘
```

- **The README is built entirely in the browser.** Each section (header, about, tech stack, stats…) has its own small
  builder that returns a Markdown string; the engine joins enabled sections in your chosen order and skips empty ones.
- **The server is deliberately thin.** It proxies public GitHub data (and can only ever contact `api.github.com`),
  serves the visitor-counter SVG, and hosts the optional admin panel.
- **No build step.** Plain ES modules loaded by the browser; editor panels are lazy-loaded with `import()`.
  Node.js is used only by optional build-time scripts in `tools/`.
- **Static catalogs.** Technologies, templates and platforms are JSON files in `public/data/` — no database queries.

## Project structure

```text
public/                  web root
├── index.php            homepage
├── editor.php           the editor
├── templates.php        template gallery
├── components.php       component overview
├── documentation.php    user documentation
├── admin/               optional admin panel
├── api/                 JSON & SVG endpoints
├── assets/
│   ├── css/             app, editor, preview, responsive, admin
│   ├── js/              editor modules (no build step)
│   │   ├── markdown/    Markdown engine: one builder per component
│   │   └── panels/      editor panels, lazy-loaded
│   ├── vendor/          marked, DOMPurify (bundled locally)
│   └── icons/           Simple Icons, Lucide sprite
└── data/                technologies, templates, platforms, components (JSON)
app/                     PHP: config, controllers, services, repositories, middleware, helpers, views
config/                  your config.php (not in the repo)
storage/                 cache, logs, counters, admin settings (writable)
database/schema.sql      optional MySQL schema
tools/                   build-time scripts (Node): catalog & icon sprite
tests/                   Markdown engine tests (Node) and API smoke tests (bash)
docs/screenshots/        images used in this README
```

## API

All endpoints are `GET`-only, validate every parameter, reject request bodies, and are rate-limited per client.

| Endpoint | Description |
|---|---|
| `/api/github-profile.php?username=` | Normalised public profile (cached 15 minutes) |
| `/api/github-repositories.php?username=&page=&sort=` | Public repositories, 100 per page |
| `/api/statistics.php?username=` | Totals from public, non-forked repositories |
| `/api/visitor-counter.php?username=` | Profile-views badge (SVG) — see below |
| `/api/icon.php?slug=&color=` | Bundled Simple Icons SVG, recoloured |
| `/api/health.php` | Health status (no paths or credentials) |

**Visitor counter options:** `label`, `color`, `label_color`, `style` (`flat`, `flat-square`, `plastic`,
`for-the-badge`), `icon=1`, `abbreviated=short`, `format=json`, `peek=1` (read without counting).
With URL rewriting enabled, `/api/views/USERNAME` is an alias.

```markdown
![Profile views](https://your-domain.example/api/visitor-counter.php?username=YOUR_NAME&style=for-the-badge)
```

## Extending

| To add… | Do this |
|---|---|
| A template | Add an object to `public/data/templates.json` (or use the admin panel) |
| A technology | Add it in the admin panel, or add its slug to `tools/build-catalog.mjs` and rebuild |
| A social platform | Add an entry to `public/data/social-platforms.json` |
| A section type | Write a builder in `public/assets/js/markdown/`, register it in `markdown-engine.js` (or call `registerBuilder(id, fn)`), add it to `SECTION_META` in `state-defaults.js`, and add a panel in `assets/js/panels/` |

Rebuilding the catalog and icon sprite (build time only):

```bash
npm install simple-icons lucide-static --prefix /tmp/gps-build
node tools/build-catalog.mjs /tmp/gps-build/node_modules/simple-icons
node tools/build-sprite.mjs  /tmp/gps-build/node_modules/lucide-static
```

## Release build

The repository keeps readable source. To produce a smaller production package with every JS and CSS file minified
(about 21% less JavaScript and 11% less CSS after gzip):

```bash
npm install esbuild --prefix /tmp/gps-build
node tools/build-release.mjs /tmp/gps-build/node_modules/esbuild
# → release/github-profile-studio/ and release/github-profile-studio.zip
```

Each file is minified on its own, so module imports and paths are unchanged and no bundler is involved. Local config,
runtime data and development folders are left out.

## Testing

```bash
# Markdown engine unit tests (Node 18+)
node tests/markdown-engine.test.mjs

# API & security smoke tests against a running server
php -S localhost:8000 -t public public/router.php &
bash tests/api-smoke.sh http://localhost:8000
```

The engine tests cover escaping, URL safety, section ordering, empty-section handling, provider priority and
performance (a typical profile generates in well under 50 ms).

PHP compatibility is checked with [PHPCompatibility](https://github.com/PHPCompatibility/PHPCompatibility):

```bash
phpcs --standard=PHPCompatibility --runtime-set testVersion 8.2- --extensions=php app public config.example.php
```

## Privacy & security

**Privacy**
- No accounts, analytics or third-party tracking scripts.
- README content stays in your browser; it is never sent to the server.
- Fetching a profile sends only the username, which the server passes to GitHub's public API.
- The visitor counter stores one number per username. With daily de-duplication it stores a salted one-way hash per
  day — never a raw IP address.

**Security**
- User Markdown is rendered with a bundled `marked` and sanitised with a bundled DOMPurify — no scripts, event
  handlers, inline styles, iframes, forms or `javascript:` URLs reach the preview.
- Generated links are restricted to `http(s)` and `mailto`.
- Strict Content-Security-Policy on every page (`script-src 'self'`, no inline scripts or styles).
- No generic URL fetcher: the server only calls GitHub API paths it builds itself (no SSRF).
- SVG output is XML-escaped and served with a sandboxing CSP.
- PDO prepared statements; errors are logged, never displayed in production.
- Admin: password hash in config only, hardened `HttpOnly` / `SameSite=Strict` session cookie, session ID
  regeneration, idle and absolute timeouts, CSRF tokens on every form, sign-in throttling, optional IP allow-list.

### Accessibility

Audited with axe-core against WCAG 2.1 AA in light and dark themes — every page, editor panel and admin page passes
with zero violations. The editor is fully keyboard-operable (skip link, visible focus, keyboard reordering, Escape to
close dialogs) and respects `prefers-reduced-motion`.

## Known limitations

- **The preview is an approximation** of GitHub's renderer; small differences are expected (for example, GitHub
  supports `:emoji:` shortcodes).
- **Stats and trophies come from external services.** Their numbers may be cached and may not include private
  contributions; availability is outside this project's control.
- **The visitor counter counts image requests**, not unique people — GitHub serves README images through its own
  image proxy, and caches may sit in between.
- **Some brand logos are missing** (e.g. Java, C#, AWS, Azure, VS Code, LinkedIn) because Simple Icons removed them
  for trademark reasons. Those items fall back to text badges.

## Roadmap

Ideas for future versions — contributions welcome:

- [ ] Import an existing GitHub README
- [ ] Optional GitHub OAuth for richer contribution statistics
- [ ] Optional accounts and cloud-saved profiles
- [ ] Custom theme builder and animated SVG components
- [ ] Profile completeness and Markdown accessibility checks
- [ ] Public, community-contributed template gallery
- [ ] Compare README versions side by side
- [ ] Optional AI writing suggestions (never a required paid dependency)

## Contributing

Contributions of all sizes are welcome — bug reports, new templates, technologies, translations and features.

1. Fork the repository and create a branch for your change.
2. Keep to the project's principles: **no frontend frameworks, no runtime Node.js, no required database, no
   external CDNs for essential assets**, and keep the editor fast.
3. Run `node tests/markdown-engine.test.mjs` and `bash tests/api-smoke.sh` before opening a pull request.
4. Describe what changed and why, with a screenshot for UI changes.

Found a security issue? Please report it privately rather than opening a public issue.

## License

Released under the [MIT License](LICENSE).

### Third-party software

| Library | Use | License |
|---|---|---|
| [marked](https://github.com/markedjs/marked) | Markdown parsing for the live preview | MIT |
| [DOMPurify](https://github.com/cure53/DOMPurify) | HTML sanitising for the live preview | Apache-2.0 / MPL-2.0 |
| [Simple Icons](https://simpleicons.org) | Technology and social icons | CC0-1.0 |
| [Lucide](https://lucide.dev) | Interface icons | ISC |

Brand names and logos belong to their respective owners. This project is not affiliated with or endorsed by GitHub.

<div align="center">
<br>
<sub>Made for developers who'd rather be coding than writing Markdown.</sub>
</div>
