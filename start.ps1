# ============================================================
#  PCED - Inicializador do ambiente de desenvolvimento
#
#  Uso:
#    .\start.ps1                <- Inicia tudo (banco + backend + frontend)
#    .\start.ps1 -SemDocker     <- Pula o Docker/banco (PostgreSQL ja rodando)
#    .\start.ps1 -SomenteBackend
#    .\start.ps1 -SomenteFrontend
# ============================================================
param(
    [switch]$SemDocker,
    [switch]$SomenteBackend,
    [switch]$SomenteFrontend
)

$root     = $PSScriptRoot
$backend  = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$python   = Join-Path $backend ".venv\Scripts\python.exe"

function Write-Title($msg) { Write-Host "`n  >>> $msg" -ForegroundColor Cyan }
function Write-Ok($msg)    { Write-Host "  [OK] $msg" -ForegroundColor Green }
function Write-Warn($msg)  { Write-Host "  [!]  $msg" -ForegroundColor Yellow }
function Write-Err($msg)   { Write-Host "  [X]  $msg" -ForegroundColor Red }

Write-Host ""
Write-Host "  +-------------------------------------------------+" -ForegroundColor Cyan
Write-Host "  |      PCED  -  Ambiente de Desenvolvimento       |" -ForegroundColor Cyan
Write-Host "  +-------------------------------------------------+" -ForegroundColor Cyan

# ================================================================
#  1. BANCO DE DADOS (Docker)
# ================================================================
if (-not $SemDocker -and -not $SomenteFrontend) {
    Write-Title "Verificando banco de dados (Docker)..."

    # Testa se o Docker esta rodando
    docker info *>$null 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Warn "Docker nao esta rodando. Tentando iniciar o Docker Desktop..."

        $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
        if (Test-Path $dockerDesktop) {
            Start-Process $dockerDesktop
            Write-Warn "Aguardando Docker inicializar (pode levar ~30s)..."
            $waited = 0
            do {
                Start-Sleep -Seconds 5
                $waited += 5
                docker info *>$null 2>&1
            } while ($LASTEXITCODE -ne 0 -and $waited -lt 90)
        }

        docker info *>$null 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Err "Docker nao disponivel. Instale o Docker Desktop ou use -SemDocker."
            Write-Warn "Download: https://www.docker.com/products/docker-desktop/"
            exit 1
        }
    }
    Write-Ok "Docker esta rodando"

    # Sobe o banco PostgreSQL
    Write-Title "Subindo banco PostgreSQL..."
    Push-Location $root
    docker compose up -d db 2>&1 | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkGray }
    Pop-Location

    # Aguarda o healthcheck do banco ficar saudavel
    Write-Host "  Aguardando banco aceitar conexoes..." -ForegroundColor DarkCyan
    $tries = 0
    do {
        Start-Sleep -Seconds 2
        $tries++
        $status = docker inspect --format "{{.State.Health.Status}}" pced-db-1 2>$null
        if (-not $status) {
            $status = docker compose -f "$root\docker-compose.yml" ps --format json 2>$null |
                      ConvertFrom-Json -ErrorAction SilentlyContinue |
                      Select-Object -ExpandProperty Health -ErrorAction SilentlyContinue
        }
    } while ($status -ne "healthy" -and $tries -lt 20)

    if ($tries -ge 20) {
        Write-Warn "Banco demorou para responder, mas seguindo mesmo assim..."
    } else {
        Write-Ok "Banco PostgreSQL pronto"
    }
    Start-Sleep -Seconds 1
}

# ================================================================
#  2. BACKEND (Django)
# ================================================================
if (-not $SomenteFrontend) {
    Write-Title "Verificando back-end (Django)..."

    if (-not (Test-Path $python)) {
        Write-Err "Venv nao encontrado: backend\.venv"
        Write-Warn "Crie com: python -m venv backend\.venv"
        exit 1
    }

    # Verifica dependencias Python
    & $python -c "import axes" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Warn "Instalando dependencias Python (aguarde)..."
        & $python -m pip install -r (Join-Path $backend "requirements.txt") --quiet
        if ($LASTEXITCODE -ne 0) { Write-Err "Falha ao instalar dependencias Python."; exit 1 }
    }
    Write-Ok "Dependencias Python OK"

    # Migrations
    Write-Title "Aplicando migrations..."
    Push-Location $backend
    $env:DJANGO_SETTINGS_MODULE = "config.settings.dev"
    & $python manage.py migrate --run-syncdb 2>&1 | ForEach-Object {
        if ($_ -match "Applying|No migrations|OK") { Write-Host "  $_" -ForegroundColor DarkCyan }
        elseif ($_ -match "error|FATAL|OperationalError") { Write-Host "  $_" -ForegroundColor Red }
    }
    Pop-Location

    if ($LASTEXITCODE -ne 0) {
        Write-Warn "Migrations falharam. Verifique a conexao com o banco."
    } else {
        Write-Ok "Banco migrado com sucesso"
    }

    # Inicia Django em nova janela
    Write-Title "Iniciando Django (porta 8000)..."
    $djangoArgs = "-NoExit -Command `"`$env:DJANGO_SETTINGS_MODULE='config.settings.dev'; Set-Location '$backend'; & '$python' manage.py runserver 0.0.0.0:8000`""
    Start-Process powershell -ArgumentList $djangoArgs -WorkingDirectory $backend
    Write-Ok "Django -> http://127.0.0.1:8000"
    Start-Sleep -Seconds 2
}

# ================================================================
#  3. FRONTEND (Vite)
# ================================================================
if (-not $SomenteBackend) {
    Write-Title "Verificando front-end (Vite)..."

    if (-not (Test-Path (Join-Path $frontend "node_modules\vite"))) {
        Write-Warn "Instalando dependencias Node (aguarde)..."
        Push-Location $frontend
        npm install --silent
        Pop-Location
        if ($LASTEXITCODE -ne 0) { Write-Err "Falha ao instalar dependencias Node."; exit 1 }
    }
    Write-Ok "Dependencias Node OK"

    Write-Title "Iniciando Vite (porta 5173)..."
    $viteArgs = "-NoExit -Command `"Set-Location '$frontend'; npm run dev`""
    Start-Process powershell -ArgumentList $viteArgs -WorkingDirectory $frontend
    Write-Ok "Vite -> http://localhost:5173"
    Start-Sleep -Seconds 3
}

# ================================================================
#  RESUMO FINAL
# ================================================================
Write-Host ""
Write-Host "  +-------------------------------------------------+" -ForegroundColor Green
Write-Host "  |                  TUDO PRONTO!                   |" -ForegroundColor Green
Write-Host "  +-------------------------------------------------+" -ForegroundColor Green
if (-not $SomenteFrontend) {
    Write-Host "  | Backend  ->  http://127.0.0.1:8000             |" -ForegroundColor Green
    Write-Host "  | Admin    ->  http://127.0.0.1:8000/admin/      |" -ForegroundColor Green
}
if (-not $SomenteBackend) {
    Write-Host "  | Frontend ->  http://localhost:5173              |" -ForegroundColor Green
    Write-Host "  | PCED     ->  http://localhost:5173/pced.html    |" -ForegroundColor Green
    Write-Host "  | RV       ->  http://localhost:5173/rv.html      |" -ForegroundColor Green
}
Write-Host "  +-------------------------------------------------+" -ForegroundColor Green
Write-Host ""
Write-Host "  Para parar: feche as janelas do Django e do Vite." -ForegroundColor DarkGray
Write-Host "  Para parar o banco: docker compose down" -ForegroundColor DarkGray
Write-Host ""

# Abre o browser
if (-not $SomenteBackend) {
    Start-Sleep -Seconds 2
    Start-Process "http://localhost:5173/pced.html"
}
