# Servidor HTTP simples via PowerShell / .NET HttpListener
# Uso: .\serve.ps1 [-Port 3000]
param([int]$Port = 3000)

$root = $PSScriptRoot
$url  = "http://localhost:$Port/"

$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.gif'  = 'image/gif'
    '.svg'  = 'image/svg+xml'
    '.webp' = 'image/webp'
    '.ico'  = 'image/x-icon'
    '.woff2'= 'font/woff2'
    '.woff' = 'font/woff'
    '.ttf'  = 'font/ttf'
    '.mp4'  = 'video/mp4'
    '.webm' = 'video/webm'
}

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($url)
$listener.Start()

Write-Host ""
Write-Host "  PCED Dev Server rodando em:" -ForegroundColor Cyan
Write-Host ""
Write-Host "   http://localhost:$Port/pced.html      <- Plataforma PCED" -ForegroundColor Green
Write-Host "   http://localhost:$Port/index.html     <- Pagina principal" -ForegroundColor Green
Write-Host "   http://localhost:$Port/rv.html        <- Visualizador RV" -ForegroundColor Green
Write-Host ""
Write-Host "  Pressione Ctrl+C para parar." -ForegroundColor Yellow
Write-Host ""

# Abre o browser automaticamente
Start-Process "http://localhost:$Port/pced.html"

try {
    while ($listener.IsListening) {
        $ctx  = $listener.GetContext()
        $req  = $ctx.Request
        $resp = $ctx.Response

        $localPath = $req.Url.LocalPath
        if ($localPath -eq '/' -or $localPath -eq '') { $localPath = '/pced.html' }

        $filePath = Join-Path $root ($localPath.TrimStart('/').Replace('/', '\'))

        if (Test-Path $filePath -PathType Leaf) {
            $ext  = [System.IO.Path]::GetExtension($filePath).ToLower()
            $ct   = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
            $data = [System.IO.File]::ReadAllBytes($filePath)

            $resp.ContentType   = $ct
            $resp.ContentLength64 = $data.Length
            $resp.StatusCode    = 200
            $resp.OutputStream.Write($data, 0, $data.Length)
        } else {
            $resp.StatusCode = 404
            $msg  = [System.Text.Encoding]::UTF8.GetBytes("404 - Not Found: $localPath")
            $resp.ContentType = 'text/plain'
            $resp.ContentLength64 = $msg.Length
            $resp.OutputStream.Write($msg, 0, $msg.Length)
        }

        $resp.OutputStream.Close()
        Write-Host "  $($req.HttpMethod) $($req.Url.LocalPath)  [$($resp.StatusCode)]"
    }
} finally {
    $listener.Stop()
    Write-Host "Servidor encerrado."
}
