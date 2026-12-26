<#
  Prepare un Keycloak LOCAL de developpement pour SANTEA (a lancer une fois, apres avoir telecharge l'archive Keycloak).
  - decompresse l'archive dans D:\web\keycloak
  - genere des secrets aleatoires dans tools\.env.local (ignore par git ; jamais affiches)
  - ecrit l'import du realm "santea" (roles, client public santea-frontend, client de service santea-user-service)
  Refuse de s'executer si l'URL de Keycloak n'est pas locale.
#>
param(
  [string]$Zip = 'D:\web\keycloak-download\keycloak-26.8.2.zip',
  [string]$Target = 'D:\web\keycloak',
  [string]$KeycloakUrl = 'http://localhost:8180'
)
$ErrorActionPreference = 'Stop'
if (([Uri]$KeycloakUrl).Host -notin @('localhost', '127.0.0.1')) { throw 'Refus : Keycloak doit etre local.' }

$envFile = Join-Path $PSScriptRoot '.env.local'

function New-Secret([int]$length = 28) {
  $chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  -join (1..$length | ForEach-Object { $chars[(Get-Random -Maximum $chars.Length)] })
}

# 1. Secrets locaux (crees une seule fois)
if (-not (Test-Path $envFile)) {
  @(
    'KEYCLOAK_URL=http://localhost:8180',
    'KEYCLOAK_REALM=santea',
    'KEYCLOAK_ADMIN_USER=kcadmin',
    "KEYCLOAK_ADMIN_PASSWORD=$(New-Secret)",
    'KEYCLOAK_ADMIN_CLIENT_ID=santea-user-service',
    "KEYCLOAK_ADMIN_CLIENT_SECRET=$(New-Secret)",
    'USER_SERVICE_URL=http://localhost:8086'
  ) | Set-Content -Path $envFile -Encoding utf8
}
$cfg = @{}
Get-Content $envFile | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object { $k, $v = $_ -split '=', 2; $cfg[$k] = $v }

# 2. Decompression
if (-not (Test-Path (Join-Path $Target 'bin\kc.bat'))) {
  $tmp = Join-Path $env:TEMP 'kc-extract'
  if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
  Expand-Archive -Path $Zip -DestinationPath $tmp
  New-Item -ItemType Directory -Force -Path $Target | Out-Null
  Copy-Item -Path (Join-Path (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName '*') -Destination $Target -Recurse -Force
  Remove-Item $tmp -Recurse -Force
}

# 2b. Theme de connexion SANTEA
Copy-Item -Path (Join-Path $PSScriptRoot 'keycloak-theme\santea') -Destination (Join-Path $Target 'themes') -Recurse -Force

# 3. Import du realm
$roles = 'PATIENT', 'MEDECIN', 'NUTRITIONNISTE', 'COACH', 'PHARMACIEN', 'ADMIN'
$realm = [ordered]@{
  realm = $cfg['KEYCLOAK_REALM']; enabled = $true
  loginWithEmailAllowed = $true; registrationAllowed = $true; registrationEmailAsUsername = $false
  duplicateEmailsAllowed = $false; resetPasswordAllowed = $false; editUsernameAllowed = $true; verifyEmail = $false
  loginTheme = 'santea'; sslRequired = 'external'; accessTokenLifespan = 300; ssoSessionIdleTimeout = 1800; ssoSessionMaxLifespan = 36000
  roles = @{ realm = @($roles | ForEach-Object { @{ name = $_ } }) }
  # Les comptes crees par l'inscription Keycloak sont des PATIENTS (aucun role n'est propose a l'inscription)
  defaultRole = [ordered]@{ name = 'default-roles-santea'; description = 'Role par defaut'; composite = $true; composites = @{ realm = @('offline_access', 'uma_authorization', 'PATIENT') } }
  clients = @(
    [ordered]@{
      clientId = 'santea-frontend'; enabled = $true; publicClient = $true; protocol = 'openid-connect'
      standardFlowEnabled = $true; implicitFlowEnabled = $false; directAccessGrantsEnabled = $false; serviceAccountsEnabled = $false
      redirectUris = @('http://localhost:4200/*'); webOrigins = @('http://localhost:4200')
      attributes = @{ 'pkce.code.challenge.method' = 'S256'; 'post.logout.redirect.uris' = 'http://localhost:4200/*' }
      defaultClientScopes = @('web-origins', 'acr', 'profile', 'roles', 'basic', 'email')
    },
    [ordered]@{
      clientId = $cfg['KEYCLOAK_ADMIN_CLIENT_ID']; enabled = $true; publicClient = $false; protocol = 'openid-connect'
      secret = $cfg['KEYCLOAK_ADMIN_CLIENT_SECRET']
      standardFlowEnabled = $false; implicitFlowEnabled = $false; directAccessGrantsEnabled = $false; serviceAccountsEnabled = $true
      # Keycloak 26.8 : l'API d'administration exige la portee kc-admin-api (audience de l'API) dans le jeton
      defaultClientScopes = @('web-origins', 'acr', 'profile', 'roles', 'basic', 'email', 'kc-admin-api')
    }
  )
  users = @(
    [ordered]@{
      username = "service-account-$($cfg['KEYCLOAK_ADMIN_CLIENT_ID'])"; enabled = $true
      serviceAccountClientId = $cfg['KEYCLOAK_ADMIN_CLIENT_ID']
      # ADMIN : permet a l'outil de seed d'appeler les endpoints ADMIN de user-service avec le jeton du compte de service
      realmRoles = @('ADMIN')
      clientRoles = @{ 'realm-management' = @('manage-users', 'view-users', 'query-users', 'view-realm') }
    }
  )
}
$importDir = Join-Path $Target 'data\import'
New-Item -ItemType Directory -Force -Path $importDir | Out-Null
$realm | ConvertTo-Json -Depth 10 | Set-Content -Path (Join-Path $importDir 'santea-realm.json') -Encoding utf8
Write-Host 'Keycloak pret dans' $Target '(secrets dans tools\.env.local). Lancer : tools\keycloak-start.ps1'
