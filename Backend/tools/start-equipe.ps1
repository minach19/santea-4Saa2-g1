<#
  Lance les services de l'equipe a cote des notres, sans modifier leur code : nom Eureka, port et base sont donnes au demarrage.
    appointment-service (8088)         notre service de rendez-vous
    sante-quotidienne-service (8089)   notre service de sante quotidienne
    pharmacy-service (8083)            notre annuaire des pharmacies : sa base du port 5435 si elle tourne (Docker), sinon schema "pharmacie" de la base santea
    pharmacy-stock-service (8092)      produits et stocks, base Mongo pharmacy_db
    appointment-equipe-service (8093)  rendez-vous nutritionniste et Google Calendar, base Mongo santea_appointment_equipe
    sante-equipe-service (8094)        Healix et Google Health, schema PostgreSQL "equipe" de la base santea
    user-equipe-service (8095)         avatar et pays, lit user_db
  Eureka, Keycloak, user-service, MongoDB et PostgreSQL doivent tourner.
  -Build : compile d'abord. -Only : ne lancer que certains services.
  Cles facultatives (variables d'environnement) : GOOGLE_CALENDAR_CLIENT_ID / _CLIENT_SECRET / _ENCRYPTION_KEY,
  GOOGLE_HEALTH_ENABLED=true et GOOGLE_HEALTH_CLIENT_ID / _CLIENT_SECRET / _ENCRYPTION_KEY.
#>
param(
  [switch]$Build,
  [string[]]$Only,
  [string]$JavaHome = 'C:\Users\wisse\.jdks\openjdk-17.0.2',
  [string]$Java21 = 'C:\Users\wisse\.jdks\openjdk-27.0.1.0.3',
  [string]$Mvn = 'C:\Program Files\JetBrains\IntelliJ IDEA 2026.3\plugins\maven-plugin\lib\maven3\bin\mvn.cmd',
  [string]$Logs = (Join-Path $env:TEMP 'santea-logs')
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$env:JAVA_HOME = $JavaHome
New-Item -ItemType Directory -Force $Logs | Out-Null

# Mot de passe PostgreSQL : variable DB_PASSWORD, sinon celui deja configure dans sante-quotidienne-service.
# Il y est ecrit sans guillemets avec un zero au debut : YAML le lit comme un nombre et le change. On le transmet donc en texte.
$oldPassword = $env:DB_PASSWORD
if (-not $env:DB_PASSWORD) {
  $line = Select-String -Path (Join-Path $root 'sante-quotidienne-service\src\main\resources\application.yml') -Pattern '^\s{4}password:\s*(.+?)\s*$' | Select-Object -First 1
  if ($line) { $env:DB_PASSWORD = $line.Matches[0].Groups[1].Value.Trim('"', "'") }
}

$oldSpringPassword = $env:SPRING_DATASOURCE_PASSWORD
$pharmacyDb = [bool](Get-NetTCPConnection -LocalPort 5435 -State Listen -ErrorAction SilentlyContinue)
# RabbitMQ : compte guest, celui du serveur local (tools\start-rabbitmq.ps1).
# open-in-view : sans lui, la liste des pharmacies echoue des qu'il y en a une (stocks charges apres la fermeture de la session).
$pharmacy = @{ Dir = 'pharmacy-service'; Port = 8083; Args = @('--spring.jpa.open-in-view=true', '--spring.rabbitmq.username=guest', '--spring.rabbitmq.password=guest'); PgPassword = $false }
if (-not $pharmacyDb) {
  $pharmacy.PgPassword = $true
  $pharmacy.Args += @(
    '--spring.datasource.url=jdbc:postgresql://localhost:5432/santea',
    '--spring.datasource.username=postgres',
    '--spring.jpa.properties.hibernate.default_schema=pharmacie',
    '--spring.jpa.properties.hibernate.hbm2ddl.create_namespaces=true')
}
$services = @(
  $pharmacy,
  @{ Dir = 'appointment-service'; Port = 8088; Args = @() },
  @{ Dir = 'sante-quotidienne-service'; Port = 8089; Args = @(); PgPassword = $true },
  @{ Dir = 'pharmacy-stock-service'; Port = 8092; Args = @(
      '--spring.application.name=pharmacy-stock-service',
      '--user-service.url=http://localhost:8092/mock',
      # StockEventPublisher s'injecte lui-meme : sans chargement differe, le service ne demarre pas.
      '--spring.main.lazy-initialization=true') },
  @{ Dir = 'appointment-equipe-service'; Port = 8093; Args = @(
      '--spring.application.name=appointment-equipe',
      '--spring.mongodb.uri=mongodb://localhost:27017/santea_appointment_equipe',
      '--app.frontend-url=http://localhost:4200',
      '--app.google-calendar.redirect-uri=http://localhost:8080/api/rendezvous/google-calendar/callback') },
  @{ Dir = 'sante-equipe-service'; Port = 8094; Args = @(
      '--spring.application.name=sante-equipe',
      '--spring.jpa.properties.hibernate.default_schema=equipe',
      '--spring.jpa.properties.hibernate.hbm2ddl.create_namespaces=true',
      '--spring.jpa.show-sql=false',
      '--app.frontend-url=http://localhost:4200',
      '--app.google-health.redirect-uri=http://localhost:8080/api/google-health/callback',
      # Les files RabbitMQ restent lues par sante-quotidienne-service.
      '--spring.rabbitmq.listener.simple.auto-startup=false') },
  @{ Dir = 'user-equipe-service'; Port = 8095; Args = @(
      '--spring.application.name=user-equipe',
      '--sante.seed.enabled=false',
      '--spring.rabbitmq.listener.simple.auto-startup=false') }
)
foreach ($s in $services) {
  if ($Only -and $Only -notcontains $s.Dir) { continue }
  $dir = Join-Path $root $s.Dir
  if ($Build) {
    Push-Location $dir
    if ($s.JavaHome) { & $Mvn -q -DskipTests package } else { & $Mvn -q -DskipTests '-Djava.version=17' package }
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -ne 0) { throw "echec de $($s.Dir)" }
  }
  $jar = Get-ChildItem (Join-Path $dir 'target') -Filter '*.jar' | Where-Object Name -notmatch 'original|plain' | Select-Object -First 1
  if (-not $jar) { throw "jar introuvable pour $($s.Dir) : relancer avec -Build" }
  $launch = @('-Xmx384m', '-jar', "`"$($jar.FullName)`"", "--server.port=$($s.Port)", '--management.health.rabbit.enabled=false') + $s.Args
  $env:SPRING_DATASOURCE_PASSWORD = if ($s.PgPassword) { $env:DB_PASSWORD } else { $oldSpringPassword }
  $jdk = if ($s.JavaHome) { $s.JavaHome } else { $JavaHome }
  Start-Process -FilePath (Join-Path $jdk 'bin\java.exe') -ArgumentList $launch -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $Logs "$($s.Dir).out") -RedirectStandardError (Join-Path $Logs "$($s.Dir).err") |
    ForEach-Object { "$($s.Dir) lance sur le port $($s.Port) (PID $($_.Id))" }
}
$env:DB_PASSWORD = $oldPassword
$env:SPRING_DATASOURCE_PASSWORD = $oldSpringPassword
