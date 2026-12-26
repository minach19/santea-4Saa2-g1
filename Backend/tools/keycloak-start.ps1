<#
  Demarre le Keycloak local de developpement (port 8180) avec le realm "santea".
  Les identifiants de l'administrateur Keycloak viennent de tools\.env.local (jamais affiches).
  Java 21 ou plus est requis par Keycloak : on utilise le runtime fourni avec IntelliJ par defaut.
#>
param(
  [string]$Target = 'D:\web\keycloak',
  [string]$JavaHome = 'C:\Program Files\JetBrains\IntelliJ IDEA 2026.3\jbr'
)
$ErrorActionPreference = 'Stop'
$cfg = @{}
Get-Content (Join-Path $PSScriptRoot '.env.local') | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object { $k, $v = $_ -split '=', 2; $cfg[$k] = $v }

$env:JAVA_HOME = $JavaHome
$env:KC_BOOTSTRAP_ADMIN_USERNAME = $cfg['KEYCLOAK_ADMIN_USER']
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = $cfg['KEYCLOAK_ADMIN_PASSWORD']
& (Join-Path $Target 'bin\kc.bat') start-dev --http-port=8180 --import-realm
