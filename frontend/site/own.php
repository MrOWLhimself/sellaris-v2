<?php
// A business's own address, such as adirehouse.com: the same app page, but with the business's name, words and picture for WhatsApp and Google.
$page = (string) file_get_contents(__DIR__ . '/index.html');
$host = preg_replace('/^www\.|:\d+$/', '', strtolower((string) ($_SERVER['HTTP_HOST'] ?? '')));
$card = null;
if (preg_match('/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/', $host)) {
  $body = @file_get_contents('%URL%/rest/v1/rpc/site_card', false, stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\napikey: %KEY%\r\n", 'content' => json_encode(['p_name' => $host]), 'timeout' => 4]]));
  if ($body !== false) $card = json_decode($body, true);
}
header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-cache');
// Visitors come for the business, so nothing here offers to install Sellaris.
$page = preg_replace('#<link rel="manifest"[^>]*>|<script[^>]*registerSW[^>]*></script>|<meta name="description"[^>]*>|<title>.*?</title>#s', '', $page);
$h = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
$name = $card['name'] ?? $host; $text = $card['text'] ?? ''; $pic = (string) ($card['picture'] ?? '');
$head = '<title>' . $h($name) . '</title><meta name="description" content="' . $h($text) . '"><link rel="canonical" href="https://' . $h($host) . '/"><meta property="og:type" content="website"><meta property="og:title" content="' . $h($name) . '"><meta property="og:description" content="' . $h($text) . '">';
if (preg_match('#^https://#', $pic)) $page = preg_replace('#<link rel="(icon|apple-touch-icon)"[^>]*>#', '', $page);
if (preg_match('#^https://#', $pic)) $head .= '<meta property="og:image" content="' . $h($pic) . '"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="' . $h($pic) . '">';
$head .= '<script type="application/ld+json">' . json_encode(array_filter(['@context' => 'https://schema.org', '@type' => 'LocalBusiness', 'name' => $name, 'description' => $text, 'image' => preg_match('#^https://#', $pic) ? $pic : null, 'url' => 'https://' . $host . '/']), JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . '</script>';
echo str_replace('</head>', $head . '</head>', $page);
