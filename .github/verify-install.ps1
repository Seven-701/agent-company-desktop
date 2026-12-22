# Run only in a disposable hosted Windows runner, never against a user's profile.
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted'){throw 'Requires GitHub hosted runner'}
$version=(Get-Content package.json -Raw | ConvertFrom-Json).version
$installer=if($env:AC_INSTALLER){$env:AC_INSTALLER}else{(Resolve-Path -LiteralPath "dist\Agent-Company-Setup-$version-x64.exe").Path}
$root=Join-Path $env:RUNNER_TEMP 'Agent Company QA'
$profilePath=Join-Path $env:APPDATA 'Agent Company Desktop'
$db=Join-Path $profilePath 'data\company.sqlite'
$bak=Join-Path $env:RUNNER_TEMP 'checkpoint.sqlite'
$exe=Join-Path $root 'Agent Company.exe'
if((Test-Path -LiteralPath $root) -or (Test-Path -LiteralPath $profilePath)){throw 'Requires an empty profile'}
function Install-TestPackage {
  $p=Start-Process -FilePath $installer -ArgumentList "/S /currentuser /D=$root" -WindowStyle Hidden -Wait -PassThru
  if($p.ExitCode -or !(Test-Path -LiteralPath $exe)){throw 'Install failed'}
  if(!(Test-Path -LiteralPath (Join-Path $root 'resources\app.asar'))){throw 'No app data'}
  Write-Output 'Installation passed'
}
function Test-FirstWindow {
  $p=Start-Process -FilePath $exe -ArgumentList '--disable-gpu' -WindowStyle Hidden -PassThru
  for($i=0;$i -lt 40;$i++){
    Start-Sleep -Milliseconds 500
    $p.Refresh()
    if($p.HasExited){throw 'Startup failed'}
    if($p.MainWindowHandle -ne 0 -and (Test-Path -LiteralPath $db)){break}
  }
  if(!$p.Responding -or $p.MainWindowTitle -notlike 'Agent Company*'){throw 'No responsive window'}
  if(!$p.CloseMainWindow() -or !$p.WaitForExit(15000)){throw 'Could not close main window'}
  Write-Output 'Installed application started and closed cleanly'
}
function Uninstall-TestPackage {
  $u=Join-Path $root 'Uninstall Agent Company.exe'
  $p=Start-Process -FilePath $u -ArgumentList '/S /currentuser' -WindowStyle Hidden -Wait -PassThru
  if($p.ExitCode -or (Test-Path -LiteralPath $exe) -or !(Test-Path -LiteralPath $db)){throw 'Uninstall or profile retention failed'}
  Write-Output 'Uninstall preserved user data'
}
Install-TestPackage
Test-FirstWindow
node -e "const d=new (require('node:sqlite').DatabaseSync)(process.argv[1]); d.prepare('INSERT INTO prefs VALUES (?,?)').run('qa','ok');d.close()" $db
if($LASTEXITCODE){throw 'Checkpoint'}
Copy-Item -LiteralPath $db -Destination $bak
Install-TestPackage
Test-FirstWindow
Uninstall-TestPackage
Copy-Item -LiteralPath $bak -Destination $db -Force
Install-TestPackage
Test-FirstWindow
node -e "const d=new (require('node:sqlite').DatabaseSync)(process.argv[1]); if(d.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||d.prepare('SELECT value FROM prefs WHERE name=?').get('qa').value!=='ok')throw Error('Bad restore');d.close()" $db
if($LASTEXITCODE){throw 'Restore failed'}
Uninstall-TestPackage
