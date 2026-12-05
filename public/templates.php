<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

$templates = data_file('templates')['templates'] ?? [];
$sectionNames = [
    'header' => 'Header', 'about' => 'About', 'tech_stack' => 'Tech stack', 'github_stats' => 'Stats', 'projects' => 'Projects',
    'social' => 'Social', 'trophies' => 'Trophies', 'visitor_counter' => 'Visitors', 'donations' => 'Donations', 'fun' => 'Fun', 'badges' => 'Badges',
];

page_header(['title' => 'Templates', 'active' => 'templates', 'description' => 'Professionally designed GitHub profile README templates. Pick one and customize everything.']);
?>
<main id="main" class="section">
  <div class="container">
    <div class="section-head">
      <h1>README templates</h1>
      <p>Each template sets the section order, headings, badge style and stats layout. Your own content is kept when you switch templates.</p>
      <a class="btn btn-primary" href="<?= e(url('editor.php?template=' . rawurlencode($templates[array_rand($templates)]['id'] ?? 'minimal-developer'))) ?>" data-random-template><?= icon('sparkles') ?> Surprise me</a>
    </div>
    <div class="tpl-grid">
      <?php foreach ($templates as $t):
          $centered = ($t['align'] ?? 'center') === 'center'; ?>
        <article class="tpl-card">
          <div class="tpl-thumb<?= $centered ? ' centered' : '' ?>" data-accent="<?= e($t['accent'] ?? '#7c5cff') ?>" aria-hidden="true">
            <div class="bar title"></div><div class="bar w70"></div>
            <div class="pills"><i></i><i></i><i></i><i></i></div>
            <div class="bar w85"></div><div class="bar w40"></div>
          </div>
          <div class="tpl-body" data-template-id="<?= e($t['id']) ?>">
            <h2 class="h3"><?= e($t['name']) ?></h2>
            <p><?= e($t['description']) ?></p>
            <div class="tpl-sections">
              <?php foreach ($t['sections'] as $s): if ($s === 'header') { continue; } ?>
                <span class="tag"><?= e($sectionNames[$s] ?? $s) ?></span>
              <?php endforeach; ?>
            </div>
            <a class="btn btn-primary btn-sm" href="<?= e(url('editor.php?template=' . rawurlencode($t['id']))) ?>">Use template <?= icon('arrow-right', 'icon icon-sm') ?></a>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</main>
<?php
page_footer();
