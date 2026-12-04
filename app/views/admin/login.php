<?php
/**
 * Sign-in and first-time setup. Variables: $error, $hash, $setup, $flash, $csrf, $configured.
 */
declare(strict_types=1);

use App\Config;
?>
<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin sign-in · <?= e(Config::get('app.name')) ?></title>
<link rel="icon" href="<?= e(asset('favicon.svg')) ?>" type="image/svg+xml">
<script src="<?= e(asset('assets/js/theme-init.js')) ?>"></script>
<link rel="stylesheet" href="<?= e(asset('assets/css/app.css')) ?>">
<link rel="stylesheet" href="<?= e(asset('assets/css/editor.css')) ?>">
<link rel="stylesheet" href="<?= e(asset('assets/css/admin.css')) ?>">
</head>
<body class="admin-login">
<main class="login-box" id="main">
  <a class="brand" href="<?= e(url('')) ?>">
    <img src="<?= e(asset('assets/images/logo.svg')) ?>" alt="" width="34" height="34">
    <span><?= e(Config::get('app.name')) ?><small>Admin</small></span>
  </a>

  <?php if ($flash): ?><div class="ad-flash <?= e($flash['type']) ?>" role="status"><?= e($flash['text']) ?></div><?php endif; ?>
  <?php if ($error): ?><div class="ad-flash error" role="alert"><?= icon('circle-alert') ?><span><?= e($error) ?></span></div><?php endif; ?>

  <?php if ($configured): ?>
    <section class="card">
      <h1 class="card-title">Sign in</h1>
      <form method="post" action="login.php" class="stack">
        <?= '<input type="hidden" name="csrf" value="' . e($csrf) . '">' ?>
        <input type="hidden" name="action" value="login">
        <div class="field"><label for="u">Username</label><input id="u" name="username" type="text" autocomplete="username" required maxlength="100" autofocus></div>
        <div class="field"><label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required maxlength="1000"></div>
        <button class="btn btn-primary" type="submit"><?= icon('lock') ?> Sign in</button>
      </form>
    </section>
  <?php endif; ?>

  <?php if ($setup): ?>
    <section class="card">
      <h2 class="card-title"><?= $configured ? 'Change your password' : 'Set up the admin password' ?></h2>
      <?php if ($hash): ?>
        <p class="muted">Copy this line into <code>config/config.php</code> under <code>'admin'</code>, then reload this page and sign in. The password itself is not stored anywhere.</p>
        <label class="sr-only" for="hash">Password hash</label>
        <textarea id="hash" class="code" rows="3" readonly>'password_hash' => '<?= e($hash) ?>',</textarea>
      <?php else: ?>
        <p class="muted">Choose a password (at least 12 characters). This page turns it into a secure hash for you to paste into <code>config/config.php</code>. Nothing is saved on the server.</p>
        <form method="post" action="login.php?setup=1" class="stack">
          <?= '<input type="hidden" name="csrf" value="' . e($csrf) . '">' ?>
          <input type="hidden" name="action" value="hash">
          <div class="field"><label for="np">New password</label><input id="np" name="new_password" type="password" autocomplete="new-password" minlength="12" required maxlength="1000"></div>
          <button class="btn btn-outline" type="submit"><?= icon('shield-check') ?> Generate hash</button>
        </form>
      <?php endif; ?>
    </section>
  <?php elseif ($configured): ?>
    <p class="muted center"><a href="login.php?setup=1">Need a new password hash?</a></p>
  <?php endif; ?>
</main>
</body>
</html>
