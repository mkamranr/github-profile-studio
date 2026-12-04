<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

$tech = data_file('technologies');
$platforms = data_file('social-platforms');
$components = [
    ['profile', 'user', 'Profile header', 'Centered, left-aligned, animated typing or banner headers with optional avatar.'],
    ['about', 'book-open', 'About Me', 'Free Markdown text plus guided prompts: working on, learning, ask me about…'],
    ['tech', 'code-xml', 'Tech stack', count($tech['items'] ?? []) . ' technologies in ' . count($tech['categories'] ?? []) . ' categories as badges, icons or names.'],
    ['social', 'share-2', 'Social links', count($platforms['social'] ?? []) . ' platforms with validated links, as badges, icons or text.'],
    ['stats', 'chart-column', 'GitHub statistics', 'Stats card, top languages, streak, profile summary and activity graph.'],
    ['trophies', 'trophy', 'Trophies', 'Configurable trophy rows with themes and per-trophy filtering.'],
    ['projects', 'folder-git-2', 'Project showcase', 'Pick public repositories and show them as a list, table or pin cards.'],
    ['badges', 'badge', 'Badge builder', 'Any Shields.io badge: label, message, colours, logo and style.'],
    ['donations', 'hand-heart', 'Donation links', 'GitHub Sponsors, Buy Me a Coffee, Ko-fi, Patreon, Open Collective, PayPal.'],
    ['fun', 'smile', 'Fun components', 'Dev quotes, jokes, memes, coding animations and greetings.'],
    ['visitor', 'eye', 'Visitor counter', 'Self-hosted SVG counter with custom label, colours and style.'],
    ['custom', 'file-plus-2', 'Custom sections', 'Experience, education, certifications — any heading with raw Markdown.'],
];
page_header(['title' => 'Components', 'active' => 'components', 'description' => 'All the building blocks for your GitHub profile README.']);
?>
<main id="main" class="section">
  <div class="container">
    <div class="section-head">
      <h1>Component library</h1>
      <p>Every block can be switched on or off, reordered and restyled in the editor.</p>
    </div>
    <div class="feature-grid">
      <?php foreach ($components as [$panel, $ic, $title, $desc]): ?>
        <a class="feature" href="<?= e(url('editor.php#' . $panel)) ?>">
          <div class="ficon"><?= icon($ic) ?></div>
          <h2 class="h3"><?= e($title) ?></h2>
          <p><?= e($desc) ?></p>
        </a>
      <?php endforeach; ?>
    </div>
    <p class="notice mt-lg">Statistics, trophies, typing headers, quotes and jokes are images served by independent open-source services. Their availability and rate limits are outside this app's control; you can swap or disable any provider in the editor's Settings.</p>
  </div>
</main>
<?php
page_footer();
