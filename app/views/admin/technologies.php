<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
$cats = array_column($data['categories'], 'name', 'id');
?>
<div class="panel-head">
  <div><h1>Technologies</h1><p><?= number_format($data['all']) ?> items in <code>public/data/technologies.json</code>. Changes apply to the editor immediately.</p></div>
  <div class="actions"><a class="btn btn-primary btn-sm" href="<?= e(admin_link('technologies', ['new' => 1, 'cat' => $data['cat']])) ?>"><?= icon('plus', 'icon icon-sm') ?> Add technology</a></div>
</div>
<?php if (!$data['writable']): ?><div class="notice warn mb">The data folder is not writable by PHP, so changes cannot be saved. Make <code>public/data</code> writable to edit the catalog here.</div><?php endif; ?>

<?php if ($data['edit']): $t = $data['edit']; $isNew = !empty($t['_new']); ?>
<section class="card">
  <h2 class="card-title"><?= $isNew ? 'New technology' : 'Edit ' . e($t['name']) ?></h2>
  <form method="post" action="index.php" class="stack">
    <?= csrf_field($csrf) ?><input type="hidden" name="action" value="tech_save"><input type="hidden" name="original_id" value="<?= e($isNew ? '' : $t['id']) ?>">
    <div class="grid-2">
      <div class="field"><label for="tn">Name</label><input id="tn" name="name" type="text" maxlength="60" required value="<?= e($t['name']) ?>"></div>
      <div class="field"><label for="ti">ID</label><input id="ti" name="id" type="text" maxlength="60" required pattern="[a-z0-9][a-z0-9\-]*" value="<?= e($t['id']) ?>" aria-describedby="ti-h"><span class="help" id="ti-h">Lowercase, unique. Saved READMEs reference technologies by name, so changing this is safe.</span></div>
      <div class="field"><label for="tc">Category</label><select id="tc" name="category"><?php foreach ($cats as $id => $name): ?><option value="<?= e($id) ?>"<?= $id === $t['category'] ? ' selected' : '' ?>><?= e($name) ?></option><?php endforeach; ?></select></div>
      <div class="field"><label for="tco">Brand colour (hex)</label><div class="color-input"><input type="color" value="<?= e($t['color']) ?>" data-sync="tco" aria-label="Colour picker"><input id="tco" name="color" type="text" maxlength="7" required value="<?= e(ltrim($t['color'], '#')) ?>"></div></div>
      <div class="field"><label for="tl">Simple Icons slug</label><input id="tl" name="logo" type="text" maxlength="60" value="<?= e((string) ($t['logo'] ?? '')) ?>" aria-describedby="tl-h"><span class="help" id="tl-h">Used for Shields.io logos and the icon CDN (see simpleicons.org). A bundled icon is used when one exists.</span></div>
      <div class="field"><span class="field-label">Options</span><label class="check"><input type="checkbox" name="popular" value="1"<?= !empty($t['popular']) ? ' checked' : '' ?>> Show under “Popular”</label></div>
    </div>
    <div class="row-flex">
      <button class="btn btn-primary btn-sm" type="submit"<?= $data['writable'] ? '' : ' disabled' ?>>Save</button>
      <a class="btn btn-ghost btn-sm" href="<?= e(admin_link('technologies', ['q' => $data['q'], 'cat' => $data['cat']])) ?>">Cancel</a>
    </div>
  </form>
</section>
<?php endif; ?>

<section class="card">
  <form method="get" action="index.php" class="row-flex">
    <input type="hidden" name="page" value="technologies">
    <label class="sr-only" for="tq">Search technologies</label>
    <input id="tq" type="search" name="q" value="<?= e($data['q']) ?>" placeholder="Search name or ID…" class="grow-input">
    <label class="sr-only" for="tcat">Category</label>
    <select id="tcat" name="cat" class="auto-width"><option value="">All categories</option><?php foreach ($cats as $id => $name): ?><option value="<?= e($id) ?>"<?= $id === $data['cat'] ? ' selected' : '' ?>><?= e($name) ?></option><?php endforeach; ?></select>
    <button class="btn btn-outline btn-sm" type="submit"><?= icon('search', 'icon icon-sm') ?> Filter</button>
  </form>
</section>

<section class="card">
  <h2 class="card-title">Results <span class="muted">(<?= number_format($data['total']) ?>)</span></h2>
  <div class="table-wrap"><table class="ad-table">
    <thead><tr><th scope="col"><span class="sr-only">Icon</span></th><th scope="col">Name</th><th scope="col">ID</th><th scope="col">Category</th><th scope="col">Colour</th><th scope="col">Popular</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
    <tbody>
    <?php foreach ($data['items'] as $i): ?>
      <tr>
        <td><span class="pi"<?= $i['icon'] ? '' : ' data-bg="' . e($i['color']) . '"' ?>><?= $i['icon'] ? '<img src="' . e(asset('assets/icons/technologies/' . $i['icon'])) . '" alt="" width="16" height="16" loading="lazy">' : e(mb_substr($i['name'], 0, 2)) ?></span></td>
        <td><?= e($i['name']) ?></td>
        <td><code><?= e($i['id']) ?></code></td>
        <td class="muted"><?= e($cats[$i['category']] ?? $i['category']) ?></td>
        <td><span class="swatch" data-bg="<?= e($i['color']) ?>"></span> <code><?= e($i['color']) ?></code></td>
        <td><?= !empty($i['popular']) ? '★' : '' ?></td>
        <td class="row-flex nowrap">
          <a class="btn btn-ghost btn-sm" href="<?= e(admin_link('technologies', ['edit' => $i['id'], 'q' => $data['q'], 'cat' => $data['cat']])) ?>">Edit</a>
          <form method="post" action="index.php" data-confirm="Delete <?= e($i['name']) ?> from the catalog?">
            <?= csrf_field($csrf) ?><input type="hidden" name="action" value="tech_delete"><input type="hidden" name="id" value="<?= e($i['id']) ?>">
            <button class="btn btn-ghost btn-sm btn-danger" type="submit" aria-label="Delete <?= e($i['name']) ?>"<?= $data['writable'] ? '' : ' disabled' ?>><?= icon('trash-2', 'icon icon-sm') ?></button>
          </form>
        </td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table></div>
  <?php $pages = (int) ceil($data['total'] / 50); if ($pages > 1): ?>
    <nav class="pager" aria-label="Pages">
      <?php for ($p = 1; $p <= $pages; $p++): ?>
        <a class="btn btn-sm <?= $p === $data['p'] ? 'btn-primary' : 'btn-ghost' ?>" href="<?= e(admin_link('technologies', ['q' => $data['q'], 'cat' => $data['cat'], 'p' => $p])) ?>"<?= $p === $data['p'] ? ' aria-current="page"' : '' ?>><?= $p ?></a>
      <?php endfor; ?>
    </nav>
  <?php endif; ?>
</section>

<?php $catalog = 'technologies'; $backups = $data['backups']; require __DIR__ . '/_backups.php'; ?>
