<?php
// sellarisapp.com/name: gives WhatsApp, Facebook and Google the business's name, words and picture, then opens its website.
$name = strtolower(trim((string) ($_GET['name'] ?? '')));
$ok = preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $name) && strlen($name) <= 80;
$card = null; $reached = false;
if ($ok) {
  $head = "Content-Type: application/json\r\napikey: %KEY%\r\n";
  $body = @file_get_contents('%URL%/rest/v1/rpc/site_card', false, stream_context_create(['http' => ['method' => 'POST', 'header' => $head, 'content' => json_encode(['p_name' => $name]), 'timeout' => 4]]));
  if ($body !== false) { $reached = true; $card = json_decode($body, true); }
}
header('X-Content-Type-Options: nosniff');
$h = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
// If Sellaris could not be reached in time, still send the person on: the page itself says what is wrong.
if (!$ok || ($reached && !is_array($card))) {
  http_response_code(404);
  echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Page not found</title><body style="font:17px/1.6 system-ui,sans-serif;max-width:34em;margin:18vh auto;padding:0 20px"><h1 style="font-size:28px">There is no page here</h1><p>Check the address with the business that gave it to you.</p><p><a href="/" style="color:#047857">Go to Sellaris</a></p>';
  exit;
}
header('Cache-Control: public, max-age=300');
$to = '%APP%/#/site/' . rawurlencode($card['web'] ?? $name);
$title = $card['name'] ?? 'Opening'; $text = $card['text'] ?? ''; $pic = $card['picture'] ?? '';
if (!preg_match('#^https://#', (string) $pic)) $pic = '';
?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= $h($title) ?></title>
<link rel="canonical" href="https://sellarisapp.com/<?= $h($card['web'] ?? $name) ?>">
<meta name="description" content="<?= $h($text) ?>">
<meta property="og:type" content="website"><meta property="og:url" content="https://sellarisapp.com/<?= $h($card['web'] ?? $name) ?>"><meta property="og:title" content="<?= $h($title) ?>"><meta property="og:description" content="<?= $h($text) ?>">
<?php if ($pic) { ?><meta property="og:image" content="<?= $h($pic) ?>"><meta name="twitter:card" content="summary_large_image">
<?php } ?><script type="application/ld+json"><?= json_encode(array_filter(['@context' => 'https://schema.org', '@type' => 'LocalBusiness', 'name' => $title, 'description' => $text, 'image' => $pic ?: null, 'url' => 'https://sellarisapp.com/' . ($card['web'] ?? $name)]), JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?></script>
<script>location.replace(<?= json_encode($to, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES) ?>)</script>
<noscript><meta http-equiv="refresh" content="0;url=<?= $h($to) ?>"></noscript></head>
<body style="font:17px/1.6 system-ui,sans-serif;max-width:34em;margin:18vh auto;padding:0 20px"><h1 style="font-size:28px"><?= $h($title) ?></h1><p><?= $h($text) ?></p><p><a href="<?= $h($to) ?>">Open the website</a></p></body></html>
