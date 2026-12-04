<?php
/** @var array $data @var string $csrf */
declare(strict_types=1);
$v = $data['values'];
$f = static fn (string $k) => str_replace('.', '__', $k);
?>
<div class="panel-head"><div><h1>Settings &amp; providers</h1><p>Saved to <code>storage/admin/settings.json</code> and applied on top of <code>config/config.php</code>. Secrets (database, GitHub token, admin password) can only be changed in config.php.</p></div></div>

<section class="card">
  <h2 class="card-title">Application</h2>
  <form method="post" action="index.php" class="stack">
    <?= csrf_field($csrf) ?><input type="hidden" name="action" value="settings_save">
    <div class="grid-2">
      <div class="field"><label for="s1">Application name</label><input id="s1" name="<?= $f('app.name') ?>" type="text" maxlength="60" required value="<?= e($v['app.name']) ?>"></div>
      <div class="field"><label for="s2">Source repository URL</label><input id="s2" name="<?= $f('app.repo_url') ?>" type="url" maxlength="300" required value="<?= e($v['app.repo_url']) ?>"></div>
      <div class="field span-2"><label for="s3">Public URL</label><input id="s3" name="<?= $f('app.url') ?>" type="url" maxlength="300" value="<?= e($v['app.url']) ?>" placeholder="Detected automatically when empty" aria-describedby="s3-h"><span class="help" id="s3-h">Used in visitor-counter links inside generated READMEs.</span></div>
    </div>
    <h3 class="sub">Visitor counter</h3>
    <div class="grid-2">
      <div class="field"><label for="s4">Storage driver</label><select id="s4" name="<?= $f('visitor.driver') ?>">
        <?php foreach (['file' => 'Files (no database)', 'mysql' => 'MySQL / MariaDB', 'disabled' => 'Disabled'] as $k => $l): ?><option value="<?= $k ?>"<?= $v['visitor.driver'] === $k ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select></div>
      <div class="field"><label for="s5">Counting policy</label><select id="s5" name="<?= $f('visitor.count_policy') ?>" aria-describedby="s5-h">
        <?php foreach (['every_request' => 'Every image request', 'daily_unique' => 'Once per visitor per day'] as $k => $l): ?><option value="<?= $k ?>"<?= $v['visitor.count_policy'] === $k ? ' selected' : '' ?>><?= e($l) ?></option><?php endforeach; ?>
      </select><span class="help" id="s5-h">GitHub proxies README images, so per-visitor counting undercounts there.</span></div>
    </div>
    <h3 class="sub">Rate limits (per client)</h3>
    <div class="grid-2">
      <div class="field"><label for="s6">GitHub proxy: requests</label><input id="s6" name="<?= $f('rate_limits.github.0') ?>" type="number" min="1" max="1000" value="<?= (int) $v['rate_limits.github.0'] ?>"></div>
      <div class="field"><label for="s7">GitHub proxy: per seconds</label><input id="s7" name="<?= $f('rate_limits.github.1') ?>" type="number" min="10" max="86400" value="<?= (int) $v['rate_limits.github.1'] ?>"></div>
      <div class="field"><label for="s8">Visitor counter: requests</label><input id="s8" name="<?= $f('rate_limits.visitor.0') ?>" type="number" min="1" max="10000" value="<?= (int) $v['rate_limits.visitor.0'] ?>"></div>
      <div class="field"><label for="s9">Visitor counter: per seconds</label><input id="s9" name="<?= $f('rate_limits.visitor.1') ?>" type="number" min="10" max="86400" value="<?= (int) $v['rate_limits.visitor.1'] ?>"></div>
    </div>
    <div><button class="btn btn-primary btn-sm" type="submit">Save settings</button></div>
  </form>
</section>

<section class="card">
  <h2 class="card-title">Default external providers</h2>
  <p class="help muted">Server-wide defaults for the editor. Leave empty to use the built-in default shown as the placeholder. Each user can still override these in their own editor settings. Only <code>https://</code> URLs are accepted.</p>
  <form method="post" action="index.php" class="stack">
    <?= csrf_field($csrf) ?><input type="hidden" name="action" value="providers_save">
    <div class="grid-2">
      <?php foreach ($data['providerKeys'] as $k): ?>
        <div class="field"><label for="p-<?= e($k) ?>"><?= e($data['defaults'][$k]['name'] ?? ucfirst($k)) ?></label>
          <input id="p-<?= e($k) ?>" name="provider_<?= e($k) ?>" type="url" maxlength="300" value="<?= e((string) ($data['providers'][$k] ?? '')) ?>" placeholder="<?= e($data['defaults'][$k]['base'] ?? '') ?>"></div>
      <?php endforeach; ?>
    </div>
    <div><button class="btn btn-primary btn-sm" type="submit">Save providers</button></div>
  </form>
</section>
