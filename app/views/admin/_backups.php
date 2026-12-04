<?php
/** Backup list for a catalog. Variables: $catalog, $backups, $csrf. */
declare(strict_types=1);
if (!$backups) {
    return;
}
?>
<details class="card collapsible">
  <summary>Backups</summary>
  <p class="help muted">A copy is saved automatically before every change (the 20 most recent are kept in <code>storage/backups</code>).</p>
  <table class="ad-table">
    <tbody>
    <?php foreach ($backups as $b): ?>
      <tr>
        <td><code><?= e($b['file']) ?></code></td>
        <td class="muted"><?= e(date('Y-m-d H:i:s', $b['time'])) ?></td>
        <td class="muted"><?= e(bytes($b['bytes'])) ?></td>
        <td>
          <form method="post" action="index.php" data-confirm="Restore this backup? The current version will be backed up first.">
            <?= csrf_field($csrf) ?><input type="hidden" name="action" value="restore"><input type="hidden" name="catalog" value="<?= e($catalog) ?>"><input type="hidden" name="file" value="<?= e($b['file']) ?>">
            <button class="btn btn-ghost btn-sm" type="submit">Restore</button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
</details>
