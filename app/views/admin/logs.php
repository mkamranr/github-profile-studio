<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
?>
<div class="panel-head">
  <div><h1>Error log</h1><p>Newest first · last 200 lines of <code>storage/logs/php-error.log</code> (<?= e(bytes($data['bytes'])) ?>).</p></div>
  <?php if ($data['lines']): ?>
  <div class="actions"><form method="post" action="index.php" data-confirm="Clear the error log?"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="logs_clear"><button class="btn btn-outline btn-sm" type="submit"><?= icon('trash-2', 'icon icon-sm') ?> Clear log</button></form></div>
  <?php endif; ?>
</div>
<section class="card">
  <?php if (!$data['lines']): ?>
    <div class="empty">No errors logged. 🎉</div>
  <?php else: ?>
    <pre class="log" tabindex="0" aria-label="Error log"><?php foreach ($data['lines'] as $l) { echo e($l), "\n"; } ?></pre>
  <?php endif; ?>
</section>
