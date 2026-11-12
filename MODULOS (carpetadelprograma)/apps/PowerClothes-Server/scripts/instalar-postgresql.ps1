param(
  [Parameter(Mandatory = $true)]
  [string]$InstallerPath,
  [int]$AppPort = 3001
)

$ErrorActionPreference = 'Stop'

function Write-Log([string]$Message) {
  Write-Output $Message
}

function Test-IsAdmin {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($identity)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-PostgreSqlService {
  return Get-Service -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like 'postgresql*' -or $_.Name -eq 'powerclothes-postgresql' } |
    Select-Object -First 1
}

function Get-ServicePort([string]$ServiceName) {
  try {
    $service = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'" -ErrorAction Stop
    if ($service -and $service.ProcessId -gt 0) {
      $pids = @($service.ProcessId)
      $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$($service.ProcessId)" -ErrorAction SilentlyContinue
      if ($children) { $pids += @($children.ProcessId) }
      $connection = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $pids -contains $_.OwningProcess -and $_.LocalPort -ge 1024 } |
        Select-Object -First 1
      if ($connection) { return [int]$connection.LocalPort }
    }
  } catch {
    # Si no se puede consultar, se usa el puerto habitual.
  }
  return 5432
}

function Get-FreePort([int]$StartPort) {
  for ($port = $StartPort; $port -lt ($StartPort + 10); $port++) {
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if (-not $listener) { return $port }
  }
  throw 'No hay ningun puerto libre para PostgreSQL entre 5432 y 5441.'
}

function Open-Firewall([int]$Port) {
  Remove-NetFirewallRule -DisplayName 'PowerClothes-Server' -ErrorAction SilentlyContinue
  New-NetFirewallRule -DisplayName 'PowerClothes-Server' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow -Profile Any | Out-Null
  Write-Log "Firewall: puerto TCP $Port abierto para PowerClothes-Server."
}

function Write-PostgresInfo([hashtable]$Info) {
  $infoDir = Join-Path $env:ProgramData 'PowerClothes-Server'
  New-Item -ItemType Directory -Force -Path $infoDir | Out-Null
  $infoPath = Join-Path $infoDir 'postgres-admin.json'
  $json = $Info | ConvertTo-Json -Depth 4
  [IO.File]::WriteAllText($infoPath, $json, (New-Object System.Text.UTF8Encoding($false)))
  Write-Log "Configuracion de PostgreSQL guardada en $infoPath"
}

function Remove-BundledInstaller {
  if (Test-Path -LiteralPath $InstallerPath) {
    Remove-Item -LiteralPath $InstallerPath -Force -ErrorAction SilentlyContinue
    Write-Log 'Instalador de PostgreSQL eliminado del paquete para ahorrar espacio.'
  }
}

try {
  if (-not (Test-IsAdmin)) {
    throw 'El instalador debe ejecutarse con permisos de administrador.'
  }

  $infoDir = Join-Path $env:ProgramData 'PowerClothes-Server'
  $infoPath = Join-Path $infoDir 'postgres-admin.json'
  $existingInfo = $null
  if (Test-Path -LiteralPath $infoPath) {
    try {
      $existingInfo = Get-Content -LiteralPath $infoPath -Raw | ConvertFrom-Json
    } catch {
      $existingInfo = $null
    }
  }

  $service = Get-PostgreSqlService
  if ($service) {
    Write-Log "PostgreSQL ya esta instalado. Servicio detectado: $($service.Name)."
    if ($service.Status -ne 'Running') {
      Write-Log 'Iniciando el servicio de PostgreSQL...'
      Start-Service -Name $service.Name
    }

    if (-not $existingInfo -or -not $existingInfo.installedByUs) {
      $existingPort = Get-ServicePort -ServiceName $service.Name
      Write-PostgresInfo @{
        superuser     = 'postgres'
        password      = $null
        port          = $existingPort
        serviceName   = $service.Name
        installedByUs = $false
        installedAt   = (Get-Date).ToString('o')
      }
    }

    Open-Firewall -Port $AppPort
    Remove-BundledInstaller
    exit 0
  }

  if (-not (Test-Path -LiteralPath $InstallerPath)) {
    throw "No se encontro el instalador de PostgreSQL: $InstallerPath"
  }

  $port = Get-FreePort -StartPort 5432
  $prefix = Join-Path $env:ProgramFiles 'PowerClothes-PostgreSQL\16'
  $dataDir = Join-Path $prefix 'data'
  $serviceName = 'powerclothes-postgresql'

  if (Test-Path -LiteralPath $prefix) {
    throw "Ya existe una carpeta de instalacion en $prefix. Revisala antes de continuar para no sobrescribir datos."
  }

  $superPassword = [guid]::NewGuid().ToString('N')

  Write-Log "Instalando PostgreSQL 16 en $prefix (puerto $port)..."
  $arguments = @(
    '--mode', 'unattended',
    '--unattendedmodeui', 'none',
    '--superpassword', "`"$superPassword`"",
    '--servicename', "`"$serviceName`"",
    '--serverport', "$port",
    '--prefix', "`"$prefix`"",
    '--datadir', "`"$dataDir`"",
    '--enable-components', 'server,commandlinetools'
  ) -join ' '

  $process = Start-Process -FilePath $InstallerPath -ArgumentList $arguments -Wait -PassThru -NoNewWindow
  if ($process.ExitCode -ne 0) {
    throw "El instalador de PostgreSQL termino con codigo $($process.ExitCode)."
  }

  $service = Get-Service -Name $serviceName -ErrorAction SilentlyContinue
  if (-not $service) {
    throw "PostgreSQL se instalo, pero no se encontro el servicio $serviceName."
  }
  if ($service.Status -ne 'Running') {
    Write-Log 'Iniciando el servicio de PostgreSQL...'
    Start-Service -Name $serviceName
  }

  Write-PostgresInfo @{
    superuser     = 'postgres'
    password      = $superPassword
    port          = $port
    serviceName   = $serviceName
    prefix        = $prefix
    dataDir       = $dataDir
    installedByUs = $true
    installedAt   = (Get-Date).ToString('o')
  }

  Open-Firewall -Port $AppPort
  Remove-BundledInstaller
  Write-Log 'PostgreSQL instalado y en ejecucion.'
  exit 0
} catch {
  Write-Output "ERROR: $($_.Exception.Message)"
  exit 1
}
