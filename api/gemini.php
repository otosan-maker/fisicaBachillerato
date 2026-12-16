<?php
declare(strict_types=1);

/**
 * Proxy ligero en Apache para explicar integrales paso a paso con Gemini.
 * Lee la clave desde la variable de entorno de Apache:
 *   SetEnv GEMINI_API_KEY "AIza..."
 *
 * Seguridad:
 * - Solo acepta POST con JSON { "expr": "...", "x0": 1.5 }.
 * - El prompt se construye íntegramente en el servidor (evita abuso como proxy genérico).
 * - La API key nunca se envía al navegador ni se guarda en el repositorio.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Método no permitido. Usa POST.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$apiKey = getenv('GEMINI_API_KEY');
if (!$apiKey && isset($_SERVER['GEMINI_API_KEY'])) {
    $apiKey = (string) $_SERVER['GEMINI_API_KEY'];
}
if (!$apiKey && isset($_SERVER['REDIRECT_GEMINI_API_KEY'])) {
    $apiKey = (string) $_SERVER['REDIRECT_GEMINI_API_KEY'];
}
$apiKey = trim((string) $apiKey);

if ($apiKey === '') {
    http_response_code(503);
    echo json_encode([
        'error' => 'Falta configurar SetEnv GEMINI_API_KEY en el VirtualHost de Apache.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$rawBody = file_get_contents('php://input');
$payload = json_decode((string) $rawBody, true);
if (!is_array($payload)) {
    http_response_code(400);
    echo json_encode(['error' => 'Cuerpo JSON inválido.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$expr = isset($payload['expr']) ? trim((string) $payload['expr']) : '';
if ($expr === '' || strlen($expr) > 160) {
    http_response_code(400);
    echo json_encode(['error' => 'Expresión matemática vacía o demasiado larga (máx. 160 caracteres).'], JSON_UNESCAPED_UNICODE);
    exit;
}

// Validar que la expresión solo contenga caracteres matemáticos habituales
if (!preg_match('/^[0-9a-zA-Z\s\+\-\*\/\^\(\)\.,·×−π²³]+$/u', $expr)) {
    http_response_code(400);
    echo json_encode(['error' => 'La expresión contiene caracteres no permitidos.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$x0 = isset($payload['x0']) && is_numeric($payload['x0']) ? (float) $payload['x0'] : 1.0;
$x0Str = str_replace('.', ',', number_format($x0, 2, '.', ''));

$prompt =
    "Eres un profesor de Matemáticas de Bachillerato en España. " .
    "Explica de forma clara, rigurosa y concisa en español cómo calcular la integral indefinida de:\n" .
    "f(x) = {$expr}\n\n" .
    "Estructura tu respuesta en 3 puntos breves:\n" .
    "1. Método recomendado (inmediata, sustitución, por partes, fracciones simples o si no tiene primitiva elemental).\n" .
    "2. Pasos clave y resultado F(x) + C.\n" .
    "3. Breve comentario sobre la integral definida entre 0 y x₀ = {$x0Str} usando la regla de Barrow (o por qué se aproxima numéricamente si no hay primitiva elemental).\n\n" .
    "Usa texto plano limpio y legible (sin bloques LaTeX con $$ ni barras invertidas).";

$model = getenv('GEMINI_MODEL') ?: 'gemini-3.5-flash-lite';
$url = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent?key=' . rawurlencode($apiKey);

$requestBody = json_encode([
    'contents' => [
        [
            'parts' => [
                ['text' => $prompt]
            ]
        ]
    ],
    'generationConfig' => [
        'temperature' => 0.2,
        'maxOutputTokens' => 700
    ]
], JSON_UNESCAPED_UNICODE);

if (!function_exists('curl_init')) {
    http_response_code(500);
    echo json_encode(['error' => 'La extensión php-curl no está instalada en Apache.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_POSTFIELDS => $requestBody,
    CURLOPT_TIMEOUT => 25,
    CURLOPT_CONNECTTIMEOUT => 10
]);

$response = curl_exec($ch);
$curlErr = curl_error($ch);
$httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($response === false) {
    http_response_code(502);
    echo json_encode(['error' => 'Error de red al conectar con Gemini: ' . $curlErr], JSON_UNESCAPED_UNICODE);
    exit;
}

$data = json_decode($response, true);
if ($httpCode < 200 || $httpCode >= 300) {
    $msg = $data['error']['message'] ?? ('HTTP ' . $httpCode);
    http_response_code($httpCode >= 400 && $httpCode < 600 ? $httpCode : 502);
    echo json_encode(['error' => 'Gemini devolvió un error: ' . $msg], JSON_UNESCAPED_UNICODE);
    exit;
}

$parts = $data['candidates'][0]['content']['parts'] ?? [];
$textParts = [];
foreach ($parts as $p) {
    if (isset($p['text'])) {
        $textParts[] = $p['text'];
    }
}
$answer = trim(implode("\n", $textParts));

if ($answer === '') {
    http_response_code(502);
    echo json_encode(['error' => 'Gemini no devolvió texto en la respuesta.'], JSON_UNESCAPED_UNICODE);
    exit;
}

echo json_encode(['text' => $answer], JSON_UNESCAPED_UNICODE);
