param(
  [string]$JavaHome = 'C:\Users\wisse\.jdks\openjdk-17.0.2',
  [string]$Mvn = 'C:\Program Files\JetBrains\IntelliJ IDEA 2026.3\plugins\maven-plugin\lib\maven3\bin\mvn.cmd'
)

$env:JAVA_HOME = $JavaHome
$root = Split-Path $PSScriptRoot -Parent
$modules = 'common-events', 'common-model', 'common-security', 'api-gateway', 'pharmacy-service', 'nutrition-service', 'coach-service', 'notification-service'

Push-Location (Join-Path $root 'docs-equipe')
& $Mvn -q -N -DskipTests install
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'echec du POM parent' }
Pop-Location

foreach ($name in $modules) {
  Push-Location (Join-Path $root $name)
  & $Mvn -q -DskipTests '-Dmaven.compiler.parameters=true' clean install
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { throw "echec de $name" }
  "$name OK"
}
