# Veroeffentlicht die Backtheke-Seite: Aenderungen committen und zu GitHub pushen.
# GitHub baut die Seite danach selbst (Actions) und stellt sie online.
Set-Location -Path $PSScriptRoot
$repo = 'https://github.com/Server-Dashboard-Hub/Biomarkt.git'

if (-not (Test-Path '.git')) {
    Write-Host 'Einmalige Einrichtung: Ordner mit GitHub verbinden ...'
    git init -b main
    git remote add origin $repo
    git fetch origin
    git reset origin/main | Out-Null
}

git add .
git commit -m 'Auto-Update'
git push -u origin main

Read-Host 'Fertig. Enter zum Schliessen'
