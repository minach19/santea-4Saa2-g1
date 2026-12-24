<#
  Lance RabbitMQ (D:\rabbitmq) : port 5672, console http://localhost:15672 (guest / guest), accessible depuis ce PC seulement.
  -Stop : l'arrete proprement. Les files et messages durables restent dans D:\rabbitmq\donnees.
#>
param([switch]$Stop, [string]$Dossier = 'D:\rabbitmq')
$ErrorActionPreference = 'Stop'
$sbin = (Get-ChildItem (Join-Path $Dossier 'serveur') -Directory -Filter 'rabbitmq_server-*' | Sort-Object Name | Select-Object -Last 1).FullName + '\sbin'
$data = Join-Path $Dossier 'donnees'
$env:ERLANG_HOME = Join-Path $Dossier 'erlang'
$env:RABBITMQ_BASE = $data
$env:RABBITMQ_CONFIG_FILE = Join-Path $data 'rabbitmq'
$env:RABBITMQ_ADVANCED_CONFIG_FILE = Join-Path $data 'advanced.config'
$env:RABBITMQ_ENABLED_PLUGINS_FILE = Join-Path $data 'enabled_plugins'
$env:RABBITMQ_NODENAME = 'rabbit@localhost'
$env:ERL_EPMD_ADDRESS = '127.0.0.1'

function Test-Broker { [bool](Get-NetTCPConnection -State Listen -LocalPort 5672 -ErrorAction SilentlyContinue) }

if ($Stop) {
  if (-not (Test-Broker)) { 'RabbitMQ est deja arrete'; return }
  & (Join-Path $sbin 'rabbitmqctl.bat') shutdown
  return
}
if (Test-Broker) { 'RabbitMQ tourne deja sur le port 5672'; return }
Start-Process -FilePath (Join-Path $sbin 'rabbitmq-server.bat') -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $data 'console.out') -RedirectStandardError (Join-Path $data 'console.err')
foreach ($i in 1..60) { Start-Sleep 1; if (Test-Broker) { "RabbitMQ pret apres $i s : port 5672, console http://localhost:15672"; return } }
throw "RabbitMQ n'a pas demarre : voir $data\console.out et $data\log"
