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
[![Languages: 5](https://img.shields.io/badge/languages-EN%20%C2%B7%20ES%20%C2%B7%20FR%20%C2%B7%20DE%20%C2%B7%20PT--BR-0e8a16?style=flat-square)](#translations)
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
26 professionally designed layouts — from Minimal and Software Engineer to Game Developer, Web3, Cloud Architect,
QA, Embedded & IoT, DevRel, UI/UX, Freelancer, Researcher and Retro Terminal. Switching templates **keeps your
content**; only layout and styles change. Feeling indecisive? Hit **Surprise me**.

### 📥 Import your existing README
Paste your current profile README, upload the file, or fetch it straight from GitHub. Badges, devicons and
skill icons become tech-stack items, links become social and donation buttons, stats cards keep their themes,
"About me" bullets are recognised — and anything unknown is kept as a custom section, so nothing is lost.
Replace your profile or merge into it, with one-click undo.

### 🐙 GitHub integration
Enter a username and your public name, bio, location, company, website, avatar and social links are filled in
automatically — only into fields you haven't filled yourself. **Repository insights** show your stars, forks and
language mix, and add your top languages to the tech stack or your most-starred repositories to the showcase in one
click. No OAuth, no token required.

### 🔍 Auto-detect from GitHub
One click reads your public repositories and suggests your tech stack — from dependency files (`package.json`,
`requirements.txt`, `composer.json`, `go.mod`, `Cargo.toml`, `pom.xml`, Gradle, `pubspec.yaml`, Docker and Compose
files and more), root config files (`next.config.js`, `vercel.json`, `*.tf`…), main languages and topics. It also
suggests featured projects, social links found in your profile, bio and current README, and a "currently working on"
line. Every suggestion shows its evidence (*"Dependency: next (shop/package.json)"*) and a strength; you tick what you
want and apply it as one undoable step. Forks, archived repositories and anything you already filled in are left alone.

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

### ✅ Profile checklist
A live score at the top of the preview with friendly hints — "add a tagline", "your stats need a username",
"add alt text to 2 images", "fix an invalid link" — each with a **Fix** button that jumps to the right panel.

### 🔗 Shareable layouts
Share your design as a link: section order, headings, header style, badge styles and themes travel in a compact
URL. **Your name, links and text are never included.** Whoever opens it keeps their own content.

### 🌍 Five languages
English, Español, Français, Deutsch and Português (Brasil), picked from the browser or the header switcher.

### 📱 Responsive
Three columns on desktop, a slide-over preview on tablets, and a tabbed layout with a fixed action bar on phones.

</td>
</tr>
</table>

**Optional, off by default, for site owners:** *Sign in with GitHub* for richer contribution stats (commits, PRs,
reviews, streaks), **cloud-saved profiles**, and **AI writing suggestions** through any OpenAI-compatible API —
including a free local model with Ollama. None of them is required, and none needs a paid service.
[Set them up →](#optional-features)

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
deny-all `.htaccess`. Addresses stay clean (`/editor.php`, not `/public/editor.php`), and old links that still contain
`/public/` are redirected. If you set `app.url`, use the site address without `/public`. Verify that
`/config/config.php` and `/storage/` return 403 or 404.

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
| `github.scan.max_repos` | `12` (`30` with a token) | Repositories read by Auto-detect, most recently pushed first |
| `visitor.driver` | `file` | `file` (no database), `mysql` or `disabled` |
| `visitor.count_policy` | `every_request` | or `daily_unique` (salted daily hash per visitor) |
| `visitor.hash_salt` | *random per install* | Secret salt for visitor hashes |
| `rate_limits.*` | `github` 30/min · `scan` 10/10 min · `visitor` 120/min · `admin_login` 5/15 min | `[max, seconds]` per client |
| `admin.*` | disabled | See [Admin panel](#admin-panel) |
| `github_oauth.*` · `accounts.*` · `ai.*` | disabled | See [Optional features](#optional-features) |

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

## Optional features

All three are **off by default**. While off, their endpoints return 404 and the app sets no cookies at all.

### Sign in with GitHub (contribution stats)

1. Create a free OAuth app at **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
   - Homepage URL: `https://your-domain.example`
   - Authorization callback URL: `https://your-domain.example/auth/callback.php`
2. Add the credentials to `config/config.php`:

   ```php
   'github_oauth' => ['enabled' => true, 'client_id' => 'Ov23li…', 'client_secret' => '…'],
   ```

Only the `read:user` scope is requested. The access token is kept in the server-side session and never reaches the
browser. Signed-in users see a *Contribution stats* card: total contributions, commits, pull requests, reviews,
issues, current and longest streak — for the last 12 months, including private-contribution *counts* if they share
those on GitHub.

### Saved profiles

Requires GitHub sign-in. Profiles are stored per GitHub account, in `storage/profiles/` by default or in MySQL:

```php
'accounts' => ['enabled' => true, 'driver' => 'file', 'max_profiles' => 10],   // or 'driver' => 'mysql'
```

For MySQL, import `database/schema.sql` (table `saved_profiles`).

### AI writing suggestions

Adds **Suggest with AI** buttons to the tagline, introduction and About text. Works with any OpenAI-compatible
`/chat/completions` API — for a completely free setup, run a local model with [Ollama](https://ollama.com):

```php
'ai' => [
    'enabled'     => true,
    'base_url'    => 'http://localhost:11434/v1',   // or any provider's https endpoint
    'api_key'     => '',                            // if your provider needs one
    'model'       => 'llama3.1',
    'daily_limit' => 300,                           // site-wide cap per day
],
```

Requests are rate-limited per visitor and capped per day, protected by CSRF tokens and a same-origin check, and the
model only sees what the user typed (name, tagline, technologies, current text). Output is plain text, never HTML.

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
- **The server is deliberately thin.** It proxies public GitHub data (and can only ever contact `api.github.com`,
  plus `raw.githubusercontent.com` for the fixed list of dependency files Auto-detect reads),
  serves the visitor-counter SVG, and hosts the optional admin panel.
- **Auto-detect has two halves.** The server lists the root of up to 12 recently pushed repositories (one API call
  each, cached for 6 hours) and fetches only known dependency files from `raw.githubusercontent.com`, which doesn't
  count against the API limit. Recognising technologies (`public/assets/js/detect.js`) happens in the browser, and if
  the server can't help — static hosting, or a rate limit — a smaller scan of 6 repositories runs in the browser.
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
├── auth/                optional GitHub sign-in
├── api/                 JSON & SVG endpoints
├── assets/
│   ├── css/             app, editor, preview, responsive, admin
│   ├── js/              editor modules (no build step)
│   │   ├── markdown/    Markdown engine: one builder per component
│   │   └── panels/      editor panels, lazy-loaded
│   ├── vendor/          marked, DOMPurify (bundled locally)
│   └── icons/           Simple Icons, Lucide sprite
└── data/                technologies, templates, platforms, components, i18n (JSON)
app/                     PHP: config, controllers, services, repositories, middleware, helpers, views
config/                  your config.php (not in the repo)
storage/                 cache, logs, counters, admin settings (writable)
database/schema.sql      optional MySQL schema
tools/                   build-time scripts (Node): catalog, icon sprite, translations, release
tools/i18n/              translation sources (one numbered file per language)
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
| `/api/github-readme.php?username=` | The user's current profile README as Markdown (for import) |
| `/api/github-scan.php?username=` | Root files and dependency files of recent original repositories, for Auto-detect (cached 6 hours) |
| `/api/health.php` | Health status (no paths or credentials) |
| `/api/me.php` | Which optional features are on, who is signed in, CSRF token |
| `/auth/github.php` · `/auth/callback.php` | GitHub sign-in *(optional)* |
| `/api/contributions.php` | Contribution stats for the signed-in user *(optional)* |
| `/api/profiles.php` | List / load / save / delete cloud profiles — JSON + CSRF *(optional)* |
| `/api/ai-suggest.php` | AI suggestions — POST JSON + CSRF *(optional)* |

**Visitor counter options:** `label`, `color`, `label_color`, `style` (`flat`, `flat-square`, `plastic`,
`for-the-badge`), `icon=1`, `abbreviated=short`, `format=json`, `peek=1` (read without counting).
With URL rewriting enabled, `/api/views/USERNAME` is an alias.

```markdown
![Profile views](https://your-domain.example/api/visitor-counter.php?username=YOUR_NAME&style=for-the-badge)
```

## Translations

The interface is available in **English, Español, Français, Deutsch and Português (Brasil)**. The language comes
from the visitor's browser settings, and the header switcher remembers a choice in a cookie. The generated README is
never translated — it is your content.

How it works: English is the source language. `tools/i18n/keys.json` lists every interface string (plus a few
patterns such as `Fix: {x}` for messages with numbers or names), and each language has a numbered file
`tools/i18n/<lang>.txt`. `tools/build-i18n.mjs` checks every file (no missing lines, placeholders and line breaks
preserved) and writes `public/data/i18n/<lang>.json`. The page embeds the dictionary for the current language and a
tiny script translates the interface as it renders, so no code changes are needed to translate a new panel.

**Adding a language:** copy an existing `tools/i18n/<lang>.txt`, translate the text after each `|`, add the native
name to `NAMES` in `tools/build-i18n.mjs`, then run `node tools/build-i18n.mjs`. Corrections from native speakers
are very welcome — the current translations were machine-assisted. Right-to-left languages (Arabic, Urdu, Hebrew)
need layout work and are on the roadmap.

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
# Markdown engine and Auto-detect unit tests (Node 18+)
node tests/markdown-engine.test.mjs
node tests/detect.test.mjs

# Repository scan against a fake GitHub (no network needed)
php tests/github-scan.test.php

# API & security smoke tests against a running server
php -S localhost:8000 -t public public/router.php &
bash tests/api-smoke.sh http://localhost:8000
```

The engine tests cover escaping, URL safety, section ordering, empty-section handling, provider priority,
performance (a typical profile generates in well under 50 ms), the profile checklist, layout presets (including a
check that no personal data leaks into share links) and the README importer — with fixtures of the most common
real-world README styles and a full generate → import → regenerate round trip.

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
- **The importer recognises common patterns**, not every possible README. Anything it can't map is kept verbatim in a
  custom section for you to tidy up.
- **Translations are machine-assisted**, and the documentation page is English-only for now.

## Roadmap

Ideas for future versions — contributions welcome:

- [x] Import an existing GitHub README
- [x] Profile checklist with accessibility hints
- [x] Shareable layout presets
- [x] Interface translations (5 languages)
- [x] Optional GitHub sign-in for richer contribution statistics
- [x] Optional cloud-saved profiles
- [x] Optional AI writing suggestions (any OpenAI-compatible API, including free local models)
- [ ] Right-to-left languages (Arabic, Urdu, Hebrew) and more translations
- [ ] Custom theme builder and animated SVG components
- [ ] Public, community-contributed template gallery
- [ ] Compare README versions side by side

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
