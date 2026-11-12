param(
  [switch]$RemoveService,
  [switch]$RemoveFirewallOnly,
  [int]$AppPort = 3001
)

$ErrorActionPreference = 'Stop'

function Write-Log([string]$Message) {
  Write-Output $Message
}

function Remove-Firewall {
  Remove-NetFirewallRule -DisplayName 'PowerClothes-Server' -ErrorAction SilentlyContinue
  Write-Log "Firewall: regla de PowerClothes-Server eliminada (puerto $AppPort)."
}

function Get-SavedInfo {
  $infoPath = Join-Path $env:ProgramData 'PowerClothes-Server\postgres-admin.json'
  if (-not (Test-Path -LiteralPath $infoPath)) { return $null }
  try {
    return Get-Content -LiteralPath $infoPath -Raw | ConvertFrom-Json
  } catch {
    return $null
  }
}

function Get-ServicePath([string]$ServiceName) {
  try {
    $service = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'" -ErrorAction Stop
    return $service.PathName
  } catch {
    return $null
  }
}

function Get-PgCtlPath([string]$ServiceName, $SavedInfo) {
  if ($SavedInfo -and $SavedInfo.prefix) {
    $candidate = Join-Path $SavedInfo.prefix 'bin\pg_ctl.exe'
    if (Test-Path -LiteralPath $candidate) { return $candidate }
  }

  $servicePath = Get-ServicePath -ServiceName $ServiceName
  if ($servicePath) {
    $match = [regex]::Match($servicePath, '^"([^"]+)"')
    if ($match.Success -and (Test-Path -LiteralPath $match.Groups[1].Value)) {
      return $match.Groups[1].Value
    }
    $first = ($servicePath -split '\s+')[0].Trim('"')
    if (Test-Path -LiteralPath $first) { return $first }
  }

  $found = Get-ChildItem -Path (Join-Path $env:ProgramFiles 'PostgreSQL') -Filter 'pg_ctl.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { return $found.FullName }

  return $null
}

try {
  Remove-Firewall

  if (-not $RemoveService) {
    Write-Log 'El servicio de PostgreSQL se conserva. Los datos no se han tocado.'
    exit 0
  }

  $saved = Get-SavedInfo
  if ($saved -and $saved.installedByUs -eq $false) {
    Write-Log 'PostgreSQL ya estaba instalado antes de PowerClothes-Server. No se quita el servicio.'
    exit 0
  }

  $service = $null
  if ($saved -and $saved.serviceName) {
    $service = Get-Service -Name $saved.serviceName -ErrorAction SilentlyContinue
  }
  if (-not $service) {
    $service = Get-Service -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -like 'postgresql*' -or $_.Name -eq 'powerclothes-postgresql' } |
      Select-Object -First 1
  }

  if (-not $service) {
    Write-Log 'No se encontro ningun servicio de PostgreSQL. No hay nada que quitar.'
    exit 0
  }

  $serviceName = $service.Name
  $pgCtl = Get-PgCtlPath -ServiceName $serviceName -SavedInfo $saved

  Write-Log "Deteniendo el servicio $serviceName..."
  try {
    Stop-Service -Name $serviceName -Force -ErrorAction Stop
  } catch {
    Write-Log "No se pudo detener el servicio: $($_.Exception.Message)"
  }

  $removed = $false
  if ($pgCtl) {
    try {
      Write-Log "Quitando el servicio con $pgCtl..."
      & $pgCtl unregister -N $serviceName | Out-Null
      if ($LASTEXITCODE -eq 0) {
        $removed = $true
      } else {
        Write-Log "pg_ctl devolvio el codigo $LASTEXITCODE."
      }
    } catch {
      Write-Log "pg_ctl no pudo quitar el servicio: $($_.Exception.Message)"
    }
  }

  if (-not $removed) {
    try {
      Write-Log "Quitando el servicio con sc.exe..."
      & sc.exe delete $serviceName | Out-Null
      if ($LASTEXITCODE -eq 0) {
        $removed = $true
      } else {
        Write-Log "sc.exe devolvio el codigo $LASTEXITCODE."
      }
    } catch {
      Write-Log "No se pudo quitar el servicio: $($_.Exception.Message)"
    }
  }

  if ($removed) {
    Write-Log 'Servicio de PostgreSQL quitado. La base de datos y los datos NO se han borrado.'
  } else {
    Write-Log 'No se pudo quitar el servicio. Los datos siguen intactos.'
    exit 1
  }

  exit 0
} catch {
  Write-Output "ERROR: $($_.Exception.Message)"
  exit 1
}
