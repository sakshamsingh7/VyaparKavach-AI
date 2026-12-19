$ErrorActionPreference = 'SilentlyContinue'
$uri = 'http://localhost:8080/api/v1/health'
for ($i = 0; $i -lt 90; $i++) {
    try {
        $response = Invoke-RestMethod -Uri $uri -TimeoutSec 2
        if ($response.status -eq 'UP') {
            Start-Process 'http://localhost:8080/?v=6'
            exit 0
        }
    } catch { }
    Start-Sleep -Seconds 2
}
