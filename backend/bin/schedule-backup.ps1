# Usage: powershell -ExecutionPolicy Bypass -File backend\bin\schedule-backup.ps1
# Runs "artisan gym:backup" every hour while you are signed in to Windows. Each run updates
# the file of that day. Run it again after moving the project.
# To stop: Unregister-ScheduledTask -TaskName 'GesGym backup'

param([string] $Php = 'C:\php85\php.exe')

$ErrorActionPreference = 'Stop'
$script = Join-Path (Split-Path $PSScriptRoot) 'artisan'
if (-not (Test-Path $Php)) { throw "There is no $Php. Give its place with -Php." }

# conhost --headless keeps a console window from flashing up every hour.
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" `
    -Argument "--headless `"$Php`" `"$script`" gym:backup"
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Hours 1)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)

Register-ScheduledTask -TaskName 'GesGym backup' -Action $action -Trigger $trigger -Settings $settings `
    -Description 'Saves the GesGym database to a file.' -Force | Out-Null
Write-Output 'The database will be saved every hour.'
