<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

use App\Helpers\Security;

$self = Security::baseUrl();
page_header(['title' => 'Documentation', 'active' => 'docs', 'description' => 'How to create, publish and self-host your GitHub profile README.']);
?>
<main id="main" class="container doc-layout">
  <nav class="doc-toc" aria-label="On this page">
    <a href="#quick-start">Quick start</a>
    <a href="#publish">Publish on GitHub</a>
    <a href="#editor">Using the editor</a>
    <a href="#import">Importing a README</a>
    <a href="#autodetect">Auto-detect from GitHub</a>
    <a href="#sharing">Sharing a layout</a>
    <a href="#optional">Optional features</a>
    <a href="#languages">Languages</a>
    <a href="#providers">Stats providers</a>
    <a href="#visitor-counter">Visitor counter</a>
    <a href="#preview">About the preview</a>
    <a href="#privacy">Privacy</a>
    <a href="#self-hosting">Self-hosting</a>
  </nav>
  <article class="doc-content" data-no-i18n>
    <h1>Documentation</h1>
    <p>GitHub Profile Studio generates the Markdown for a GitHub profile README. Everything runs in your browser; the server is only used to fetch public GitHub data and to serve the optional visitor counter.</p>

    <h2 id="quick-start">Quick start</h2>
    <ol>
      <li>Open the <a href="<?= e(url('editor.php')) ?>">editor</a> and type your GitHub username in the top bar, then press <strong>Fetch Profile</strong>.</li>
      <li>Pick a template under <strong>Templates</strong>. Your content is kept; only layout and styles change.</li>
      <li>Fill in the sections you want and switch the rest off under <strong>Sections</strong>.</li>
      <li>Press <strong>Copy</strong> or <strong>Download</strong>.</li>
    </ol>

    <h2 id="publish">Publish on GitHub</h2>
    <p>GitHub shows a README on your profile when it lives in a public repository with exactly the same name as your username.</p>
    <ol>
      <li>Create a new <strong>public</strong> repository named <code>your-username</code>.</li>
      <li>Add a file called <code>README.md</code> at the root and paste the generated Markdown (or upload the downloaded file).</li>
      <li>Commit. Your profile page now shows the README.</li>
    </ol>

    <h2 id="editor">Using the editor</h2>
    <ul>
      <li><strong>Autosave:</strong> every change is saved in this browser (localStorage). Reloading restores your work.</li>
      <li><strong>Undo / redo:</strong> buttons in the top bar, or <kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> when you are not typing in a field.</li>
      <li><strong>Reordering:</strong> drag items by the handle, or use the arrow buttons (keyboard and touch friendly).</li>
      <li><strong>Backup:</strong> Settings → Export configuration saves <code>profile-config.json</code>; Import restores it on any device.</li>
      <li><strong>Markdown:</strong> text fields accept Markdown — <code>**bold**</code>, <code>[links](https://…)</code>, lists and more.</li>
    </ul>

    <h2 id="import">Importing a README</h2>
    <p>Already have a profile README? Open <strong>Import README</strong> in the editor and either fetch it from GitHub, upload the file or paste the Markdown. Press <strong>Analyse</strong> to see what was recognised — header, About bullets, tech stack, social and donation links, stats and trophies, projects and badges — untick anything you don't want, then choose <strong>Replace my profile</strong> or <strong>Merge into my profile</strong>.</p>
    <p>Anything the importer can't map (free text, unusual images) is kept as a custom section, so nothing is lost. Every import can be undone.</p>

    <h2 id="autodetect">Auto-detect from GitHub</h2>
    <p>Enter your username, press <strong>Fetch Profile</strong>, then choose <strong>Auto-detect</strong> (in the message that appears, or at the top of the <strong>Tech Stack</strong> panel). The app reads your most recently updated public repositories — forks and archived ones are skipped — and looks at:</p>
    <ul>
      <li><strong>Dependency files</strong> such as <code>package.json</code>, <code>requirements.txt</code>, <code>pyproject.toml</code>, <code>composer.json</code>, <code>go.mod</code>, <code>Cargo.toml</code>, <code>Gemfile</code>, <code>pom.xml</code>, Gradle files, <code>pubspec.yaml</code>, <code>Dockerfile</code> and Compose files.</li>
      <li><strong>Config files</strong> in the repository root, for example <code>next.config.js</code>, <code>tsconfig.json</code>, <code>vercel.json</code> or Terraform files.</li>
      <li>Each repository's <strong>main language</strong> and <strong>topics</strong>, and the tech already listed in your current profile README.</li>
    </ul>
    <p>You get a list of suggestions, each with its evidence and a strength (<em>Strong match</em>, <em>Likely</em>, <em>Weak match</em>). Strong and likely matches start ticked; build tools such as ESLint need more evidence and appear under <em>Weaker matches</em>. The same dialog suggests featured projects, social links from your profile, bio and README, and a "currently working on" line. Untick anything you don't want and press <strong>Apply selected</strong> — it is one step you can undo. Fields you have already filled in are never overwritten.</p>
    <p>Only public data is read. Your repositories' code is not downloaded — just the root file list and the dependency files above.</p>

    <h2 id="sharing">Sharing a layout</h2>
    <p>Under <strong>Templates → Share your layout</strong> you can create a link to your current design: section order, headings, header style, badge styles and themes. Your name, links, text and username are never part of the link. Whoever opens it is asked before anything changes, and their own content is kept.</p>
    <p>The <strong>profile checklist</strong> at the top of the preview lists what is missing or broken, with a <strong>Fix</strong> button for each item.</p>

    <h2 id="optional">Optional features (for site owners)</h2>
    <p>These are off by default and need configuration in <code>config/config.php</code>:</p>
    <ul>
      <li><strong>Sign in with GitHub</strong> — contribution statistics for the signed-in user (commits, pull requests, reviews, streaks). Requires a free GitHub OAuth app with the callback URL <code><?= e($self) ?>/auth/callback.php</code>.</li>
      <li><strong>Saved profiles</strong> — store profiles on the server per GitHub account (files or MySQL).</li>
      <li><strong>AI writing suggestions</strong> — any OpenAI-compatible API, such as a free local model with Ollama.</li>
    </ul>
    <p>The GitHub access token stays in the server session and is never sent to the browser. See <code>README.md</code> for setup.</p>

    <h2 id="languages">Languages</h2>
    <p>The interface is available in English, Español, Français, Deutsch and Português (Brasil). It follows your browser's language; use the switcher in the header to change it. Your README itself is never translated.</p>

    <h2 id="providers">Statistics providers</h2>
    <p>Stats cards, trophies, streaks, typing headers, quotes and jokes are images rendered by independent open-source services. The generated README just links to them, so they load when someone views your profile.</p>
    <table>
      <thead><tr><th>Component</th><th>Default provider</th></tr></thead>
      <tbody>
        <tr><td>Stats, top languages, pin cards</td><td>github-readme-stats</td></tr>
        <tr><td>Contribution streak</td><td>GitHub Readme Streak Stats</td></tr>
        <tr><td>Activity graph</td><td>GitHub Readme Activity Graph</td></tr>
        <tr><td>Profile summary</td><td>GitHub Profile Summary Cards</td></tr>
        <tr><td>Trophies</td><td>GitHub Profile Trophy</td></tr>
        <tr><td>Typing header / banner</td><td>Readme Typing SVG / capsule-render</td></tr>
      </tbody>
    </table>
    <p>Public instances can be rate-limited or go offline. If a card stops showing, deploy your own instance of that project and paste its URL under <strong>Settings → Providers</strong>. Numbers come from those services and may not include private contributions.</p>

    <h2 id="visitor-counter">Visitor counter</h2>
    <p>This server can render a profile-views badge:</p>
    <pre><code>![Profile views](<?= e($self) ?>/api/visitor-counter.php?username=YOUR_NAME)</code></pre>
    <p>Options: <code>label</code>, <code>color</code>, <code>label_color</code>, <code>style</code> (flat, flat-square, plastic, for-the-badge), <code>icon=1</code>, <code>abbreviated=short</code>, and <code>format=json</code>. With URL rewriting enabled, <code>/api/views/YOUR_NAME</code> works too.</p>
    <p>GitHub loads README images through its own image proxy and other caches may sit in between, so the number counts image requests, not guaranteed unique people.</p>

    <h2 id="preview">About the preview</h2>
    <p>The live preview approximates GitHub's renderer. GitHub sanitises HTML differently and supports a few extras (such as <code>:emoji:</code> shortcodes), so small differences are expected. Images that cannot load are shown as a placeholder instead of breaking the layout.</p>

    <h2 id="privacy">Privacy</h2>
    <ul>
      <li>No accounts, no analytics, no third-party tracking scripts.</li>
      <li>Your README content stays in your browser and is never sent to this server.</li>
      <li>Fetching a profile sends only the username to this server, which asks GitHub's public API. Auto-detect works the same way and reads only public file lists and dependency files.</li>
      <li>The visitor counter stores a number per username. If daily de-duplication is enabled, it stores a salted one-way hash per day — never a raw IP address.</li>
      <li>The preview loads images (badges, stats cards) from the providers your README uses, as GitHub itself would.</li>
      <li>If the site owner enabled GitHub sign-in, a session cookie is set only after you sign in or use an optional feature; your GitHub token stays on the server. If AI suggestions are enabled, only the text you choose to improve is sent to the configured AI service.</li>
    </ul>

    <h2 id="self-hosting">Self-hosting</h2>
    <p>Requires PHP 8.2+ with cURL and JSON, Apache or LiteSpeed. No Node.js, Docker or database needed. See <code>README.md</code> in the project for full deployment steps.</p>
    <p>Health check: <a href="<?= e(url('api/health.php')) ?>"><code>/api/health.php</code></a></p>
  </article>
</main>
<?php
page_footer();
