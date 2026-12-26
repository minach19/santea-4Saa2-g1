<#
  Lance Miku (service prive, 127.0.0.1:8096). Pour l'arreter a tout moment : creer un fichier vide nomme ARRET dans ce dossier ;
  le supprimer la remet en marche. Avant : copier env.exemple vers .env et le remplir (voir README.md).
#>
$ErrorActionPreference = 'Stop'
if (Get-NetTCPConnection -LocalPort 8096 -State Listen -ErrorAction SilentlyContinue) { Write-Host 'Miku tourne deja (port 8096).'; return }
$node = (Get-Command node).Source
$logs = Join-Path $PSScriptRoot 'logs'; New-Item -ItemType Directory -Force $logs | Out-Null
$p = Start-Process $node -ArgumentList 'lancer.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logs 'miku.log') -RedirectStandardError (Join-Path $logs 'miku-erreurs.log')
Start-Sleep -Seconds 3
if ($p.HasExited) { Get-Content (Join-Path $logs 'miku-erreurs.log'); throw 'Miku ne demarre pas.' }
Write-Host "Miku prete (processus $($p.Id))."
