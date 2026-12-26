<#
  Installe et lance Keycloak pour SANTEA sur n'importe quel PC (Windows) : une seule commande.
    powershell -ExecutionPolicy Bypass -File Backend\tools\keycloak-equipe.ps1
  Premiere fois : telecharge Keycloak depuis son site officiel, ajoute le realm "santea" et la page de connexion,
  et cree des secrets propres a ce PC dans tools\.env.local (jamais dans Git). Ensuite : lance seulement.
  Garder la fenetre ouverte. Keycloak : http://localhost:8180
#>
param(
  [string]$Dossier = (Join-Path $HOME 'santea-keycloak'),
  [string]$Zip,
  [string]$JavaHome
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$version = '26.8.2'
if (Get-NetTCPConnection -State Listen -LocalPort 8180 -ErrorAction SilentlyContinue) { Write-Host 'Le port 8180 est deja utilise : Keycloak tourne sans doute deja.'; return }

# Java 21 ou plus : JAVA_HOME, sinon celui fourni avec IntelliJ
function Test-Java([string]$d) {
  $f = Join-Path $d 'release'
  (Test-Path (Join-Path $d 'bin\java.exe')) -and (Test-Path $f) -and ((Get-Content $f -Raw) -match 'JAVA_VERSION="(\d+)') -and ([int]$Matches[1] -ge 21)
}
if (-not $JavaHome) {
  $JavaHome = @($env:JAVA_HOME) + @(Get-ChildItem 'C:\Program Files\JetBrains\*\jbr', "$env:LOCALAPPDATA\Programs\*\jbr", "$HOME\.jdks\*", 'C:\Program Files\Java\*', 'C:\Program Files\Eclipse Adoptium\*' -Directory -ErrorAction SilentlyContinue | ForEach-Object FullName) |
    Where-Object { $_ -and (Test-Java $_) } | Select-Object -First 1
}
if (-not $JavaHome) { throw 'Java 21 ou plus est introuvable : installez-le, ou donnez son dossier avec -JavaHome.' }

if (-not (Test-Path (Join-Path $Dossier 'bin\kc.bat'))) {
  if (-not $Zip) {
    $Zip = Join-Path $env:TEMP "keycloak-$version.zip"
    if (-not (Test-Path $Zip)) {
      Write-Host "Telechargement de Keycloak $version..."
      Invoke-WebRequest "https://github.com/keycloak/keycloak/releases/download/$version/keycloak-$version.zip" -OutFile "$Zip.part" -UseBasicParsing
      Move-Item "$Zip.part" $Zip
    }
  }
  & (Join-Path $PSScriptRoot 'keycloak-setup.ps1') -Zip $Zip -Target $Dossier
}
Write-Host 'Keycloak demarre sur http://localhost:8180 (Ctrl+C pour arreter).'
& (Join-Path $PSScriptRoot 'keycloak-start.ps1') -Target $Dossier -JavaHome $JavaHome
