<?php
http_response_code(403);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['error' => 'Akses langsung ke direktori penyimpanan ditolak.']);
exit;
