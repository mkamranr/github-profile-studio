<?php
declare(strict_types=1);

require dirname(__DIR__, 2) . '/app/bootstrap.php';
require BASE_PATH . '/app/views/layout.php';

(new App\Controllers\AdminController())->login();
