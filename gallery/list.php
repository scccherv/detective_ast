<?php
/*
 * Отдаёт сайту список фотографий из этой папки.
 * Ничего настраивать не нужно: просто кладите сюда .jpg / .jpeg / .png / .webp / .avif.
 * Порядок — по имени файла (01.jpg, 02.jpg, … 10.jpg — «естественная» сортировка).
 * ?format=js — ответ в виде скрипта (так его подключает сайт), без параметра — JSON.
 */
$asJs = isset($_GET['format']) && $_GET['format'] === 'js';
header('Content-Type: ' . ($asJs ? 'application/javascript' : 'application/json') . '; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');

$dir = __DIR__;
$files = [];
foreach (scandir($dir) as $f) {
    if ($f[0] === '.') continue;
    if (!preg_match('/\.(jpe?g|png|webp|avif|gif)$/i', $f)) continue;
    $files[] = $f;
}
natcasesort($files);

$out = [];
foreach ($files as $f) {
    $item = ['src' => $f];
    $size = @getimagesize($dir . DIRECTORY_SEPARATOR . $f);
    if ($size) { $item['w'] = $size[0]; $item['h'] = $size[1]; }
    $out[] = $item;
}
$json = json_encode(array_values($out), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
echo $asJs ? "window.GALLERY_LIST = $json;" : $json;
