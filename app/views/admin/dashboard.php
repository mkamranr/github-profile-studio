<?php
/** @var array $data */
declare(strict_types=1);
?>
<div class="panel-head"><div><h1>Dashboard</h1><p>Health, usage and configuration at a glance.</p></div></div>

<?php foreach ($data['warnings'] as $w): ?>
  <div class="notice warn mb"><?= e($w) ?></div>
<?php endforeach; ?>

<div class="stat-grid">
  <div class="stat"><b><?= number_format($data['counter']['counters']) ?></b><span>Visitor counters</span></div>
  <div class="stat"><b><?= number_format($data['counter']['views']) ?></b><span>Total counted views</span></div>
  <div class="stat"><b><?= number_format($data['technologies']) ?></b><span>Technologies in catalog</span></div>
  <div class="stat"><b><?= number_format($data['templates']) ?></b><span>Templates</span></div>
  <div class="stat"><b><?= number_format($data['cacheFiles']) ?></b><span>Cached files (<?= e(bytes($data['cacheBytes'])) ?>)</span></div>
  <div class="stat"><b><?= e(bytes($data['logBytes'])) ?></b><span>Error log size</span></div>
</div>

<section class="card">
  <h2 class="card-title">System checks</h2>
  <table class="ad-table">
    <tbody>
    <?php foreach ($data['checks'] as $label => [$ok, $detail]): ?>
      <tr><th scope="row"><?= e($label) ?></th><td><span class="pill <?= $ok ? 'ok' : 'bad' ?>"><?= $ok ? 'OK' : 'Problem' ?></span></td><td class="muted"><?= e($detail) ?></td></tr>
    <?php endforeach; ?>
    </tbody>
  </table>
</section>

<section class="card">
  <h2 class="card-title">Generated READMEs</h2>
  <p class="muted">Not collected. READMEs are generated entirely in visitors' browsers and nothing about them is sent to this server — a deliberate privacy choice.</p>
</section>
