<#
  Lance les services de l'equipe coaching-service (8091) et nutrition-plans-service (8084) sans modifier leur code :
  ports et bases sont donnes au demarrage. MySQL/MariaDB (XAMPP, port 3306), Eureka, Keycloak et user-service doivent tourner.
  -Build : compile d'abord les deux services.
  Recettes : definir SPOONACULAR_API_KEY avant de lancer ce script.
#>
param(
  [switch]$Build,
  [string]$JavaHome = 'C:\Users\wisse\.jdks\openjdk-17.0.2',
  [string]$Mvn = 'C:\Program Files\JetBrains\IntelliJ IDEA 2026.3\plugins\maven-plugin\lib\maven3\bin\mvn.cmd',
  [string]$DbHost = 'localhost:3306',
  [string]$DbUser = 'root',
  [string]$DbPassword = '',
  [string]$Logs = (Join-Path $env:TEMP 'santea-logs')
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$env:JAVA_HOME = $JavaHome
New-Item -ItemType Directory -Force $Logs | Out-Null

$services = @(
  @{ Dir = 'nutrition-plans-service'; Port = 8084; Db = 'nutrition_db' },
  @{ Dir = 'coaching-service'; Port = 8091; Db = 'coaching_db' }
)
foreach ($s in $services) {
  $dir = Join-Path $root $s.Dir
  if ($Build) {
    Push-Location $dir
    & $Mvn -q -DskipTests package
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { throw "echec de $($s.Dir)" }
  }
  $jar = Get-ChildItem (Join-Path $dir 'target') -Filter '*.jar' | Where-Object Name -notmatch 'original|plain' | Select-Object -First 1
  if (-not $jar) { throw "jar introuvable pour $($s.Dir) : relancer avec -Build" }
  $launch = @(
    '-jar', "`"$($jar.FullName)`"",
    "--server.port=$($s.Port)",
    "--spring.datasource.url=jdbc:mysql://$DbHost/$($s.Db)?createDatabaseIfNotExist=true",
    "--spring.datasource.username=$DbUser",
    "--spring.datasource.password=$DbPassword"
  )
  Start-Process -FilePath (Join-Path $JavaHome 'bin\java.exe') -ArgumentList $launch -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $Logs "$($s.Dir).out") -RedirectStandardError (Join-Path $Logs "$($s.Dir).err") |
    ForEach-Object { "$($s.Dir) lance sur le port $($s.Port) (PID $($_.Id))" }
}
