<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
$labels = ['github' => 'GitHub API responses', 'statistics' => 'Repository statistics', 'ratelimit' => 'Rate-limit counters'];
?>
<div class="panel-head"><div><h1>Cache</h1><p>File cache in <code>storage/cache</code>. Clearing is always safe; entries are rebuilt on demand.</p></div></div>
<section class="card">
  <?php if (!$data['stats']): ?>
    <div class="empty">The cache is empty.</div>
  <?php else: ?>
  <table class="ad-table">
    <thead><tr><th scope="col">Namespace</th><th scope="col">Files</th><th scope="col">Size</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>
    <?php foreach ($data['stats'] as $ns => $s): ?>
      <tr><td><?= e($labels[$ns] ?? $ns) ?> <code class="muted"><?= e($ns) ?></code></td><td><?= number_format($s['files']) ?></td><td><?= e(bytes($s['bytes'])) ?></td>
        <td><form method="post" action="index.php"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="cache_clear"><input type="hidden" name="namespace" value="<?= e($ns) ?>"><button class="btn btn-ghost btn-sm" type="submit">Clear</button></form></td></tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <form method="post" action="index.php" class="mt" data-confirm="Clear the entire cache?"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="cache_clear"><input type="hidden" name="namespace" value="all"><button class="btn btn-outline btn-sm" type="submit"><?= icon('trash-2', 'icon icon-sm') ?> Clear everything</button></form>
  <?php endif; ?>
</section>
