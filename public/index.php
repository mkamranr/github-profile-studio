<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

page_header(['active' => 'home']);

// Deterministic "contribution" pattern for the demo card (no external images).
$cells = '';
for ($i = 0; $i < 7 * 32; $i++) {
    $n = (($i * 37) ^ ($i >> 2) * 11 + ($i % 7) * 5) % 13;
    $lvl = $n > 10 ? 4 : ($n > 8 ? 3 : ($n > 5 ? 2 : ($n > 3 ? 1 : 0)));
    $cells .= '<i class="l' . $lvl . '"></i>';
}
$chips = [['python', 'Python', '#3776AB'], ['react', 'React', '#087EA4'], ['docker', 'Docker', '#2496ED'], ['typescript', 'TypeScript', '#3178C6'], ['githubactions', 'Actions', '#2088FF']];
?>
<main id="main">
  <section class="hero">
    <div class="container inner">
      <div>
        <span class="eyebrow"><span class="dot"></span> Free forever · No sign-up · No API key</span>
        <h1>Create Your Perfect<br><span class="grad-text">GitHub Profile README</span></h1>
        <p class="lead">Build a stunning GitHub profile in minutes. Customize your profile, add statistics, showcase your tech stack, and generate your README for free.</p>
        <div class="cta">
          <a class="btn btn-primary btn-lg" href="<?= e(url('editor.php')) ?>"><?= icon('rocket') ?> Start Creating <?= icon('arrow-right') ?></a>
          <a class="btn btn-outline btn-lg" href="<?= e(url('templates.php')) ?>"><?= icon('layout-template') ?> Explore Templates</a>
        </div>
        <ul class="hero-points">
          <li><?= icon('zap') ?><div><strong>Lightning fast</strong><span>Create in seconds</span></div></li>
          <li><?= icon('chart-column') ?><div><strong>Rich stats</strong><span>Show your achievements</span></div></li>
          <li><?= icon('blocks') ?><div><strong>450+ technologies</strong><span>Showcase your skills</span></div></li>
          <li><?= icon('heart') ?><div><strong>Free forever</strong><span>No registration</span></div></li>
        </ul>
      </div>
      <div class="demo-card" aria-label="Example of a generated profile">
        <div class="row">
          <div class="demo-avatar" aria-hidden="true">AR</div>
          <div>
            <p class="demo-name">Alex Rivera</p>
            <p class="demo-role">AI Engineer | Full Stack Developer</p>
          </div>
        </div>
        <div class="demo-chips">
          <?php foreach ($chips as [$slug, $label, $color]): ?>
            <span class="chip" data-chip="<?= e($color) ?>"><img src="<?= e(asset("assets/icons/technologies/$slug.svg")) ?>" alt="" width="13" height="13"><?= e($label) ?></span>
          <?php endforeach; ?>
        </div>
        <div class="demo-stats">
          <div class="demo-stat"><b>1.2k</b><span>Stars</span></div>
          <div class="demo-stat"><b>250</b><span>Forks</span></div>
          <div class="demo-stat"><b>420</b><span>Contributions</span></div>
        </div>
        <div class="contrib-title">Contributions in the last year</div>
        <div class="contrib" aria-hidden="true"><?= $cells ?></div>
      </div>
    </div>
  </section>

  <section class="section" id="features">
    <div class="container">
      <div class="section-head">
        <h2>Everything a great profile needs</h2>
        <p>Pick a template, fill in a few fields, and get clean GitHub-compatible Markdown you can paste straight into your profile repository.</p>
      </div>
      <div class="feature-grid">
        <?php foreach ([
            ['layout-template', 'Professional templates', '26 ready-made layouts for engineers, designers, researchers, students and more.'],
            ['chart-column', 'GitHub statistics', 'Stats cards, top languages, contribution streaks and activity graphs.'],
            ['code-xml', 'Tech stack', 'Search 450+ languages, frameworks and tools. Badges, icons or plain text.'],
            ['share-2', 'Social links', '25+ platforms with validated links and matching badges.'],
            ['zap', 'Contribution streaks', 'Show off your current and longest streak with configurable themes.'],
            ['trophy', 'GitHub trophies', 'Trophy rows with themes, sizes and per-trophy filtering.'],
            ['smile', 'Dynamic widgets', 'Typing headers, dev quotes, jokes, visitor counters and more.'],
            ['download', 'One-click export', 'Copy the Markdown or download README.md. Export your settings as JSON.'],
        ] as [$ic, $t, $d]): ?>
          <article class="feature"><div class="ficon"><?= icon($ic) ?></div><h3><?= e($t) ?></h3><p><?= e($d) ?></p></article>
        <?php endforeach; ?>
      </div>
    </div>
  </section>

  <section class="section section-alt">
    <div class="container">
      <div class="section-head"><h2>From zero to README in under a minute</h2></div>
      <ol class="steps">
        <li><h3>Enter your username</h3><p>We fetch your public GitHub profile and fill in the basics.</p></li>
        <li><h3>Choose a template</h3><p>Start from a layout that matches your role. Change anything later.</p></li>
        <li><h3>Customize</h3><p>Add your stack, stats and links. The preview updates as you type.</p></li>
        <li><h3>Copy or download</h3><p>Paste into the README of the repository named after your username.</p></li>
      </ol>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="cta-band">
        <h2>Create an amazing GitHub profile today</h2>
        <p class="muted">Your work is saved in this browser only. Nothing is uploaded unless you fetch public GitHub data.</p>
        <a class="btn btn-primary btn-lg" href="<?= e(url('editor.php')) ?>"><?= icon('rocket') ?> Get Started</a>
      </div>
    </div>
  </section>
</main>
<?php
page_footer(['assets/js/app.js', 'assets/js/home.js']);
