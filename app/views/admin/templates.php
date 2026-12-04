<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
$count = count($data['templates']);
?>
<div class="panel-head">
  <div><h1>Templates</h1><p><?= $count ?> templates in <code>public/data/templates.json</code>, shown in this order in the editor and gallery.</p></div>
  <div class="actions"><a class="btn btn-primary btn-sm" href="<?= e(admin_link('templates', ['new' => 1])) ?>"><?= icon('plus', 'icon icon-sm') ?> New template</a></div>
</div>
<?php if (!$data['writable']): ?><div class="notice warn mb">The data folder is not writable by PHP, so templates cannot be saved here.</div><?php endif; ?>

<?php if ($data['edit']): ?>
<section class="card">
  <h2 class="card-title"><?= $data['edit']['original'] === '' ? 'New template' : 'Edit “' . e($data['edit']['original']) . '”' ?></h2>
  <form method="post" action="index.php" class="stack">
    <?= csrf_field($csrf) ?><input type="hidden" name="action" value="tpl_save"><input type="hidden" name="original_id" value="<?= e($data['edit']['original']) ?>">
    <div class="field">
      <label for="tj">Template JSON</label>
      <textarea id="tj" name="json" class="code tall" spellcheck="false" aria-describedby="tj-h"><?= e($data['edit']['json']) ?></textarea>
      <span class="help" id="tj-h">Required: <code>id</code>, <code>name</code>, <code>description</code>, <code>sections</code> (any of: <?= e(implode(', ', $data['sectionIds'])) ?>). Optional: <code>accent</code>, <code>align</code>, <code>dividers</code>, <code>header</code>, <code>headings</code>, <code>tech</code>, <code>social</code>, <code>stats</code>, <code>projectsStyle</code>, <code>starter</code>. The JSON is validated before saving.</span>
    </div>
    <div class="row-flex">
      <button class="btn btn-primary btn-sm" type="submit"<?= $data['writable'] ? '' : ' disabled' ?>>Validate &amp; save</button>
      <a class="btn btn-ghost btn-sm" href="<?= e(admin_link('templates')) ?>">Cancel</a>
    </div>
  </form>
</section>
<?php endif; ?>

<section class="card">
  <div class="table-wrap"><table class="ad-table">
    <thead><tr><th scope="col">Order</th><th scope="col">Template</th><th scope="col">Sections</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>
    <?php foreach ($data['templates'] as $n => $t): ?>
      <tr>
        <td class="row-flex nowrap">
          <?php foreach (['up' => 'chevron-up', 'down' => 'chevron-down'] as $dir => $ic):
              $disabled = ($dir === 'up' && $n === 0) || ($dir === 'down' && $n === $count - 1); ?>
            <form method="post" action="index.php"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="tpl_move"><input type="hidden" name="id" value="<?= e($t['id']) ?>"><input type="hidden" name="dir" value="<?= $dir ?>">
              <button class="btn btn-ghost btn-sm btn-icon" type="submit" aria-label="Move <?= e($t['name']) ?> <?= $dir ?>"<?= $disabled || !$data['writable'] ? ' disabled' : '' ?>><?= icon($ic, 'icon icon-sm') ?></button></form>
          <?php endforeach; ?>
        </td>
        <td><span class="swatch" data-bg="<?= e($t['accent'] ?? '#7c5cff') ?>"></span> <strong><?= e($t['name']) ?></strong><br><code class="muted"><?= e($t['id']) ?></code></td>
        <td class="muted small"><?= e(implode(' · ', $t['sections'] ?? [])) ?></td>
        <td class="row-flex nowrap">
          <a class="btn btn-ghost btn-sm" href="<?= e(admin_link('templates', ['edit' => $t['id']])) ?>">Edit</a>
          <a class="btn btn-ghost btn-sm" href="<?= e(url('editor.php?template=' . rawurlencode($t['id']))) ?>" target="_blank" rel="noopener">Preview</a>
          <form method="post" action="index.php"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="tpl_duplicate"><input type="hidden" name="id" value="<?= e($t['id']) ?>"><button class="btn btn-ghost btn-sm" type="submit"<?= $data['writable'] ? '' : ' disabled' ?>>Duplicate</button></form>
          <form method="post" action="index.php" data-confirm="Delete the template “<?= e($t['name']) ?>”?"><?= csrf_field($csrf) ?><input type="hidden" name="action" value="tpl_delete"><input type="hidden" name="id" value="<?= e($t['id']) ?>">
            <button class="btn btn-ghost btn-sm btn-danger" type="submit" aria-label="Delete <?= e($t['name']) ?>"<?= $data['writable'] && $count > 1 ? '' : ' disabled' ?>><?= icon('trash-2', 'icon icon-sm') ?></button></form>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table></div>
</section>

<?php $catalog = 'templates'; $backups = $data['backups']; require __DIR__ . '/_backups.php'; ?>
