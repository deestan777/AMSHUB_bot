<?php
/**
 * Unified API endpoint для прийняття заявок з сайтів та відправки на NestJS бекенд
 * Підтримує Facebook CAPI для відслідковування подій (PageView, ViewContent, Lead)
 * Відправляє ліди одночасно в модуль leads та fb-capi
 */

// НАЛАШТУВАННЯ
define('LEADS_API_URL', 'https://ams.prbe.online/leads');
define('CAPI_API_URL', 'https://ams.prbe.online/api/fb/capi');
define('API_PASSWORD', 'L3@ds_S3cur3_K3y_2024!mX9pQ');

// Налаштування CORS
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json; charset=utf-8');

// Обробка preflight запиту
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Допустимі методи
if (!in_array($_SERVER['REQUEST_METHOD'], ['POST', 'GET'])) {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Method not allowed'
    ], JSON_UNESCAPED_UNICODE);
    exit();
}

try {
    // GET запити для PageView/ViewContent подій
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        handlePageViewOrContent();
        exit();
    }
    
    // POST запити для Lead подій
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        handleLeadSubmission();
        exit();
    }
    
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * Обробка PageView або ViewContent події при завантаженні сторінки
 */
function handlePageViewOrContent() {
    $pixelId = $_GET['pixel_id'] ?? null;
    $clickId = $_GET['click_id'] ?? null;
    $eventName = $_GET['event_name'] ?? 'PageView';
    
    if (!$pixelId) {
        throw new Exception('pixel_id is required');
    }
    
    if (!$clickId) {
        $clickId = strtolower($eventName) . '_' . uniqid() . '_' . time();
    }
    
    // Підготовка даних для Facebook CAPI
    $capiData = [
        'pixel_id' => $pixelId,
        'click_id' => $clickId,
        'event_name' => $eventName,
        'source_url' => $_GET['source_url'] ?? $_SERVER['HTTP_REFERER'] ?? 'unknown',
        'user_data' => [
            'client_ip_address' => getClientIp(),
            'client_user_agent' => $_SERVER['HTTP_USER_AGENT'] ?? '',
        ],
        'event_time' => time()
    ];
    
    if (!empty($_GET['fbc'])) {
        $capiData['user_data']['fbc'] = $_GET['fbc'];
    }
    if (!empty($_GET['fbp'])) {
        $capiData['user_data']['fbp'] = $_GET['fbp'];
    }
    
    if ($eventName === 'ViewContent' && !empty($_GET['content_name'])) {
        $capiData['custom_data'] = [
            'content_name' => $_GET['content_name'],
            'content_category' => $_GET['content_category'] ?? 'product',
        ];
        
        if (!empty($_GET['value'])) {
            $capiData['custom_data']['value'] = floatval($_GET['value']);
            $capiData['custom_data']['currency'] = $_GET['currency'] ?? 'USD';
        }
    }
    
    // Відправка на Facebook CAPI
    $response = sendToApi(CAPI_API_URL, $capiData);
    
    http_response_code(200);
    echo json_encode([
        'success' => true,
        'click_id' => $clickId,
        'event' => $eventName,
        'data' => $response
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * Обробка Lead події при відправці форми
 * Відправляє дані ОДНОЧАСНО в модуль leads та fb-capi
 */
function handleLeadSubmission() {
    $input = file_get_contents('php://input');
    $data = json_decode($input, true);
    
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception('Invalid JSON: ' . json_last_error_msg());
    }
    
    if (empty($data['phone'])) {
        throw new Exception('Phone is required');
    }
    
    $responses = [];
    $errors = [];
    
    // 1. Збереження Lead в базу (модуль leads)
    try {
        $leadData = [
            'fullName' => $data['fullName'] ?? '',
            'email' => $data['email'] ?? '',
            'phone' => $data['phone'],
            'domain' => $data['additionalData']['domain'] ?? $_SERVER['HTTP_HOST'],
            'ipAddress' => $data['clientIp'] ?? getClientIp(),
        ];
        
        if (!empty($data['additionalData'])) {
            $leadData['additionalData'] = $data['additionalData'];
        }
        
        $responses['lead'] = sendToApi(LEADS_API_URL, $leadData, API_PASSWORD);
    } catch (Exception $e) {
        $errors['lead'] = $e->getMessage();
    }
    
    // 2. Відправка Lead події в Facebook CAPI (якщо є pixel_id)
    if (!empty($data['additionalData']['pixel'])) {
        try {
            $capiData = prepareFacebookEvent($data, 'Lead');
            $responses['capi'] = sendToApi(CAPI_API_URL, $capiData);
        } catch (Exception $e) {
            $errors['capi'] = $e->getMessage();
        }
    }
    
    $success = !empty($responses['lead']) || !empty($responses['capi']);
    
    http_response_code($success ? 200 : 400);
    echo json_encode([
        'success' => $success,
        'message' => $success ? 'Lead submitted successfully' : 'Failed to submit lead',
        'lead' => $responses['lead'] ?? null,
        'capi' => $responses['capi'] ?? null,
        'errors' => !empty($errors) ? $errors : null,
        'redirect' => $success ? 'success/' : null
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * Підготовка даних для Facebook CAPI події
 */
function prepareFacebookEvent($data, $eventName) {
    $clickId = $data['additionalData']['clickid'] ?? null;
    
    if (!$clickId) {
        $clickId = 'lead_' . uniqid() . '_' . time();
    }
    
    // Хешування user data для Facebook
    $userData = [
        'client_ip_address' => $data['clientIp'] ?? getClientIp(),
        'client_user_agent' => $_SERVER['HTTP_USER_AGENT'] ?? '',
    ];
    
    if (!empty($data['email'])) {
        $userData['em'] = hash('sha256', strtolower(trim($data['email'])));
    }
    
    if (!empty($data['phone'])) {
        $cleanPhone = preg_replace('/[^0-9]/', '', $data['phone']);
        $userData['ph'] = hash('sha256', $cleanPhone);
    }
    
    if (!empty($data['fullName'])) {
        $nameParts = explode(' ', trim($data['fullName']), 2);
        if (!empty($nameParts[0])) {
            $userData['fn'] = hash('sha256', strtolower($nameParts[0]));
        }
        if (isset($nameParts[1]) && !empty($nameParts[1])) {
            $userData['ln'] = hash('sha256', strtolower($nameParts[1]));
        }
    }
    
    // Facebook cookies
    if (!empty($data['additionalData']['fbc'])) {
        $userData['fbc'] = $data['additionalData']['fbc'];
    }
    if (!empty($data['additionalData']['fbp'])) {
        $userData['fbp'] = $data['additionalData']['fbp'];
    }
    
    $capiData = [
        'pixel_id' => $data['additionalData']['pixel'],
        'click_id' => $clickId,
        'event_name' => $eventName,
        'source_url' => $data['additionalData']['domain'] ?? $_SERVER['HTTP_HOST'],
        'user_data' => $userData,
        'event_time' => time()
    ];
    
    // Custom data для Purchase або інших подій
    if (!empty($data['additionalData']['value'])) {
        $capiData['custom_data'] = [
            'currency' => $data['additionalData']['currency'] ?? 'USD',
            'value' => floatval($data['additionalData']['value'])
        ];
    }
    
    $customData = $capiData['custom_data'] ?? [];
    
    if (!empty($data['additionalData']['offer_id'])) {
        $customData['content_ids'] = [$data['additionalData']['offer_id']];
    }
    
    if (!empty($customData)) {
        $capiData['custom_data'] = $customData;
    }
    
    return $capiData;
}

/**
 * Відправка даних на API
 */
function sendToApi($url, $data, $apiKey = null) {
    $jsonData = json_encode($data, JSON_UNESCAPED_UNICODE);
    
    $headers = [
        'Content-Type: application/json',
        'Content-Length: ' . strlen($jsonData)
    ];
    
    if ($apiKey) {
        $headers[] = 'X-API-Key: ' . $apiKey;
    }
    
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonData);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);
    
    if ($curlError) {
        throw new Exception('Connection error: ' . $curlError);
    }
    
    if ($httpCode !== 201 && $httpCode !== 200) {
        $errorData = json_decode($response, true);
        throw new Exception($errorData['message'] ?? 'API request failed (HTTP ' . $httpCode . ')');
    }
    
    return json_decode($response, true);
}

/**
 * Отримання IP адреси клієнта
 */
function getClientIp() {
    $ipKeys = [
        'HTTP_CLIENT_IP',
        'HTTP_X_FORWARDED_FOR',
        'HTTP_X_FORWARDED',
        'HTTP_X_CLUSTER_CLIENT_IP',
        'HTTP_FORWARDED_FOR',
        'HTTP_FORWARDED',
        'REMOTE_ADDR'
    ];
    
    foreach ($ipKeys as $key) {
        if (array_key_exists($key, $_SERVER) === true) {
            foreach (explode(',', $_SERVER[$key]) as $ip) {
                $ip = trim($ip);
                if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false) {
                    return $ip;
                }
            }
        }
    }
    
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}
?>
