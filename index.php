<?php
declare(strict_types=1);
/* API tài khoản: POST /api/register, POST /api/login, POST /api/logout, GET /api/me, PUT /api/profile
   Trả JSON đúng như bản Python nên login.html, register.html và script.js giữ nguyên. Cần PHP 7.4 trở lên. */

const SESSION_DAYS = 7;
const FAIL_LIMIT = 5;       // sai tối đa 5 lần
const FAIL_WINDOW = 900;    // trong 15 phút

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out(array $data, int $code = 200)
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $msg, int $code)
{
    out(['detail' => $msg], $code);
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $configPath = getenv('ASENSE_CONFIG_FILE') ?: dirname(__DIR__, 2) . '/config.php';
        if (!is_file($configPath)) {
            throw new RuntimeException('Database configuration file was not found.');
        }
        $c = require $configPath;
        if (!is_array($c) || !isset($c['host'], $c['port'], $c['name'], $c['user'], $c['pass'])) {
            throw new RuntimeException('Database configuration is incomplete.');
        }
        $pdo = new PDO(
            "mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4",
            $c['user'],
            $c['pass'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
        );
    }
    return $pdo;
}

// Chỉ nhận JSON: form từ trang web khác không gửi được kiểu này (chống CSRF, cùng với cookie SameSite)
function body(): array
{
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        fail('Yêu cầu không hợp lệ.', 415);
    }
    $d = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($d)) {
        fail('Dữ liệu gửi lên không hợp lệ.', 400);
    }
    return $d;
}

function str($v): string
{
    return is_string($v) ? $v : '';
}

function start_session(): void
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', (string) (SESSION_DAYS * 86400));
    session_name('asense_session');
    session_set_cookie_params(['lifetime' => SESSION_DAYS * 86400, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

function check_password(string $pw, string $hash): bool
{
    if (strpos($hash, 'pbkdf2_sha256$') === 0) {      // tài khoản tạo từ bản Python cũ
        $p = explode('$', $hash);
        $salt = count($p) === 4 ? @hex2bin($p[2]) : false;
        return $salt !== false && hash_equals($p[3], hash_pbkdf2('sha256', $pw, $salt, (int) $p[1], 0, false));
    }
    return password_verify($pw, $hash);
}

function register(): void
{
    $d = body();
    $name = trim(str($d['name'] ?? ''));
    $email = mb_strtolower(trim(str($d['email'] ?? '')));
    $pw = str($d['password'] ?? '');
    if (mb_strlen($name) < 1 || mb_strlen($name) > 80) {
        fail('Họ tên cần từ 1 đến 80 ký tự.', 400);
    }
    if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        fail('Email không hợp lệ.', 400);
    }
    if (strlen($pw) < 8 || strlen($pw) > 72) {          // bcrypt chỉ xét 72 byte đầu
        fail('Mật khẩu cần từ 8 đến 72 ký tự.', 400);
    }
    try {
        $st = db()->prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)');
        $st->execute([$name, $email, password_hash($pw, PASSWORD_DEFAULT), time()]);   // chỉ lưu bản băm
    } catch (PDOException $e) {
        if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
            fail('Email này đã được đăng ký.', 409);
        }
        throw $e;
    }
    // Không tự đăng nhập: giao diện chuyển người dùng sang trang đăng nhập.
    out(['user' => ['id' => (int) db()->lastInsertId(), 'name' => $name, 'email' => $email]], 201);
}

function login(): void
{
    $d = body();
    $email = mb_strtolower(trim(str($d['email'] ?? '')));
    $pw = substr(str($d['password'] ?? ''), 0, 128);
    $key = substr(($_SERVER['REMOTE_ADDR'] ?? '?') . '|' . $email, 0, 300);
    $now = time();
    $pdo = db();

    $st = $pdo->prepare('SELECT COUNT(*) FROM login_fails WHERE rate_key = ? AND ts > ?');
    $st->execute([$key, $now - FAIL_WINDOW]);
    if ((int) $st->fetchColumn() >= FAIL_LIMIT) {
        fail('Thử sai quá nhiều lần. Vui lòng đợi 15 phút rồi thử lại.', 429);
    }

    $st = $pdo->prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u) {
        password_hash('khong-ai-dung', PASSWORD_DEFAULT);   // tốn thời gian tương đương, tránh lộ email nào tồn tại
    }
    if (!$u || !check_password($pw, $u['password_hash'])) {
        $pdo->prepare('DELETE FROM login_fails WHERE ts < ?')->execute([$now - FAIL_WINDOW]);
        $pdo->prepare('INSERT INTO login_fails (rate_key, ts) VALUES (?, ?)')->execute([$key, $now]);
        fail('Email hoặc mật khẩu không đúng.', 401);
    }

    $pdo->prepare('DELETE FROM login_fails WHERE rate_key = ?')->execute([$key]);
    if (strlen($pw) <= 72 && password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {   // nâng cấp băm cũ
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
    }
    start_session();
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $u['id'];
    out(['user' => ['id' => (int) $u['id'], 'name' => $u['name'], 'email' => $u['email']]]);
}

function me(): void
{
    out(['user' => current_user()]);
}

function current_user(): ?array
{
    if (!isset($_COOKIE['asense_session'])) {
        return null;
    }
    start_session();
    $uid = $_SESSION['uid'] ?? null;
    session_write_close();
    if (!$uid) {
        return null;
    }

    $st = db()->prepare('SELECT id, name, email FROM users WHERE id = ?');
    $st->execute([$uid]);
    $user = $st->fetch();
    if (!$user) {
        return null;
    }
    return ['id' => (int) $user['id'], 'name' => $user['name'], 'email' => $user['email']];
}

function update_profile(): void
{
    $user = current_user();
    if (!$user) {
        fail('Vui lòng đăng nhập để tiếp tục.', 401);
    }
    $d = body();
    $name = trim(str($d['name'] ?? ''));
    if (mb_strlen($name) < 1 || mb_strlen($name) > 80) {
        fail('Họ tên cần từ 1 đến 80 ký tự.', 400);
    }
    db()->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $user['id']]);
    $user['name'] = $name;
    out(['user' => $user]);
}

function logout(): void
{
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    if (isset($_COOKIE['asense_session'])) {
        start_session();
        $_SESSION = [];
        session_destroy();
    }
    setcookie('asense_session', '', ['expires' => 1, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
    out(['ok' => true]);
}

$route = preg_match('#/api/([a-z]+)/?$#', parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '', $m) ? $m[1] : '';
$method = $_SERVER['REQUEST_METHOD'];
try {
    if ($route === 'register' && $method === 'POST') {
        register();
    } elseif ($route === 'login' && $method === 'POST') {
        login();
    } elseif ($route === 'logout' && $method === 'POST') {
        logout();
    } elseif ($route === 'me' && $method === 'GET') {
        me();
    } elseif ($route === 'profile' && $method === 'PUT') {
        update_profile();
    } else {
        fail('Không tìm thấy.', 404);
    }
} catch (Throwable $e) {
    error_log((string) $e);   // chi tiết nằm trong log của PHP, không gửi cho người dùng
    fail('Lỗi máy chủ. Hãy kiểm tra kết nối database trong config.php.', 500);
}
