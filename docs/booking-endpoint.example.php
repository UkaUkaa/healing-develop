<?php
/**
 * Example booking endpoint for shared hosting (PHP 8+). NOT deployed with the demo.
 *
 * 1. Copy to the hosting, e.g. public_html/api/booking.php
 * 2. Set RECIPIENT below (the clinic's administrator mailbox).
 * 3. Build the site with PUBLIC_BOOKING_ENDPOINT=/api/booking.php  (see .env.example)
 *
 * The form sends JSON: { name, phone, service, serviceTitle, doctor?, doctorName?, comment?, page, source? }
 * Respond 2xx on success; any other status shows a friendly error in the form.
 */

declare(strict_types=1);

const RECIPIENT = 'admin@example.com';      // ← change before launch
const FROM      = 'no-reply@healing.zt.ua';  // a mailbox on your domain (SPF/DKIM)

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false]);
    exit;
}

// Same-origin only
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== ($_SERVER['HTTP_HOST'] ?? '')) {
    http_response_code(403);
    echo json_encode(['ok' => false]);
    exit;
}

$data = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false]);
    exit;
}

$clean = static fn($v, int $max) => mb_substr(trim(strip_tags((string)($v ?? ''))), 0, $max);
$name    = $clean($data['name'] ?? '', 60);
$phone   = preg_replace('/[^\d+]/', '', (string)($data['phone'] ?? ''));
$service = $clean($data['serviceTitle'] ?? $data['service'] ?? '', 120);
$doctor  = $clean($data['doctorName'] ?? '', 120);
$comment = $clean($data['comment'] ?? '', 500);
$page    = $clean($data['page'] ?? '', 200);

if (mb_strlen($name) < 2 || !preg_match('/^\+380\d{9}$/', $phone) || $service === '') {
    http_response_code(422);
    echo json_encode(['ok' => false]);
    exit;
}

// Very small rate limit: one request per IP per 30 s (file-based, no DB needed)
$lock = sys_get_temp_dir() . '/healing_booking_' . md5($_SERVER['REMOTE_ADDR'] ?? '');
if (is_file($lock) && time() - filemtime($lock) < 30) {
    http_response_code(429);
    echo json_encode(['ok' => false]);
    exit;
}
touch($lock);

$body = "Нова заявка з сайту\n\n"
      . "Ім’я: {$name}\nТелефон: {$phone}\nНапрям: {$service}\n"
      . ($doctor !== '' ? "Лікар: {$doctor}\n" : '')
      . ($comment !== '' ? "Коментар: {$comment}\n" : '')
      . "Сторінка: {$page}\nЧас: " . date('d.m.Y H:i') . "\n";

$headers = [
    'From: ' . FROM,
    'Content-Type: text/plain; charset=utf-8',
];
$sent = mail(RECIPIENT, '=?UTF-8?B?' . base64_encode('Заявка на прийом: ' . $service) . '?=', $body, implode("\r\n", $headers));

http_response_code($sent ? 200 : 500);
echo json_encode(['ok' => $sent]);
