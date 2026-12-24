param(
  [string[]]$Services = @('api-gateway'),
  [string]$Java = 'C:\Users\wisse\.jdks\openjdk-17.0.2\bin\java.exe',
  [string]$Logs = (Join-Path $env:TEMP 'santea-logs')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

$shared = @{}
$perService = @{}

New-Item -ItemType Directory -Force $Logs | Out-Null
foreach ($name in $Services) {
  $jar = Get-ChildItem (Join-Path $root "$name\target") -Filter "$name-*.jar" | Where-Object Name -notmatch 'original' | Select-Object -First 1
  if (-not $jar) { throw "jar introuvable pour $name : lancer build-team-services.ps1" }
  foreach ($key in $shared.Keys) { Set-Item -Path "Env:$key" -Value $shared[$key] }
  if ($perService.ContainsKey($name)) { foreach ($key in $perService[$name].Keys) { Set-Item -Path "Env:$key" -Value $perService[$name][$key] } }
  Start-Process -FilePath $Java -ArgumentList '-jar', $jar.FullName -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $Logs "$name.out") -RedirectStandardError (Join-Path $Logs "$name.err")
  if ($perService.ContainsKey($name)) { foreach ($key in $perService[$name].Keys) { Remove-Item -Path "Env:$key" } }
  "$name lance"
}
