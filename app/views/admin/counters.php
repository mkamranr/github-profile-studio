<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
?>
<div class="panel-head"><div><h1>Visitor counters</h1><p>Counts are stored per GitHub username<?= isset($data['driver']) ? ' (driver: ' . e($data['driver']) . ')' : '' ?>.</p></div></div>

<?php if (!empty($data['disabled'])): ?>
  <div class="notice">The visitor counter is disabled. Enable it under <a href="<?= e(admin_link('settings')) ?>">Settings</a>.</div>
<?php else: ?>
  <?php if (!empty($data['error'])): ?><div class="notice warn mb"><?= e($data['error']) ?></div><?php endif; ?>
  <section class="card">
    <form method="get" action="index.php" class="row-flex">
      <input type="hidden" name="page" value="counters">
      <label class="sr-only" for="cq">Search usernames</label>
      <input id="cq" type="search" name="q" value="<?= e($data['q']) ?>" placeholder="Search usernames…" class="grow-input">
      <button class="btn btn-outline btn-sm" type="submit"><?= icon('search', 'icon icon-sm') ?> Search</button>
    </form>
  </section>

  <section class="card">
    <h2 class="card-title">Counters <span class="muted">(<?= number_format($data['total']) ?>)</span></h2>
    <?php if (!$data['items']): ?>
      <div class="empty">No counters<?= $data['q'] !== '' ? ' match your search' : ' yet' ?>.</div>
    <?php else: ?>
    <div class="table-wrap"><table class="ad-table">
      <thead><tr><th scope="col">Username</th><th scope="col">Views</th><th scope="col">Last update</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
      <?php foreach ($data['items'] as $row): $legacy = str_starts_with($row['username'], '('); ?>
        <tr>
          <td><?= $legacy ? e($row['username']) : '<a href="https://github.com/' . e($row['username']) . '" rel="noopener noreferrer" target="_blank">' . e($row['username']) . '</a>' ?></td>
          <td>
            <?php if ($legacy): echo number_format($row['total']); else: ?>
            <form method="post" action="index.php" class="row-flex nowrap">
              <?= csrf_field($csrf) ?><input type="hidden" name="action" value="counter_set"><input type="hidden" name="username" value="<?= e($row['username']) ?>"><input type="hidden" name="q" value="<?= e($data['q']) ?>">
              <label class="sr-only" for="t-<?= e($row['username']) ?>">Views for <?= e($row['username']) ?></label>
              <input id="t-<?= e($row['username']) ?>" type="number" name="total" min="0" value="<?= (int) $row['total'] ?>" class="num-input">
              <button class="btn btn-ghost btn-sm" type="submit">Set</button>
            </form>
            <?php endif; ?>
          </td>
          <td class="muted"><?= e($row['updated_at'] ? date('Y-m-d H:i', strtotime($row['updated_at'])) : '—') ?></td>
          <td>
            <?php if (!$legacy): ?>
            <form method="post" action="index.php" data-confirm="Delete the counter for <?= e($row['username']) ?>? This cannot be undone.">
              <?= csrf_field($csrf) ?><input type="hidden" name="action" value="counter_delete"><input type="hidden" name="username" value="<?= e($row['username']) ?>"><input type="hidden" name="q" value="<?= e($data['q']) ?>">
              <button class="btn btn-ghost btn-sm btn-danger" type="submit" aria-label="Delete counter for <?= e($row['username']) ?>"><?= icon('trash-2', 'icon icon-sm') ?></button>
            </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table></div>
    <?php $pages = (int) ceil($data['total'] / 50); if ($pages > 1): ?>
      <nav class="pager" aria-label="Pages">
        <?php for ($i = 1; $i <= min($pages, 50); $i++): ?>
          <a class="btn btn-sm <?= $i === $data['p'] ? 'btn-primary' : 'btn-ghost' ?>" href="<?= e(admin_link('counters', ['q' => $data['q'], 'p' => $i])) ?>"<?= $i === $data['p'] ? ' aria-current="page"' : '' ?>><?= $i ?></a>
        <?php endfor; ?>
      </nav>
    <?php endif; ?>
    <?php endif; ?>
  </section>

  <section class="card">
    <h2 class="card-title">Set a counter</h2>
    <form method="post" action="index.php" class="grid-3">
      <?= csrf_field($csrf) ?><input type="hidden" name="action" value="counter_set">
      <div class="field"><label for="nu">GitHub username</label><input id="nu" name="username" type="text" maxlength="39" required pattern="[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}"></div>
      <div class="field"><label for="nt">Views</label><input id="nt" name="total" type="number" min="0" required></div>
      <div class="field"><span class="field-label">&nbsp;</span><button class="btn btn-primary" type="submit">Save</button></div>
    </form>
    <p class="help muted">Useful when migrating from another counter service.</p>
  </section>
<?php endif; ?>
