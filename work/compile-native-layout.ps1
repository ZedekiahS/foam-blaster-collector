param (
  [ValidateSet('nerf-miniapp', 'nerf-miniapp-company')]
  [string]$Edition = 'nerf-miniapp',
  [string]$CompilerDirectory
)

$ErrorActionPreference = 'Stop'
$nerfRoot = Split-Path -Parent $PSScriptRoot
$nerfApp = Join-Path $nerfRoot "outputs/$Edition/miniprogram"
if (!$CompilerDirectory) {
  $searchRoots = @(${env:ProgramFiles(x86)}, $env:ProgramFiles) | Where-Object { $_ } | Select-Object -Unique
  foreach ($root in $searchRoots) {
    $tencentRoot = Join-Path $root 'Tencent'
    if (!(Test-Path -LiteralPath $tencentRoot)) { continue }
    foreach ($install in (Get-ChildItem -LiteralPath $tencentRoot -Directory)) {
      $candidate = Join-Path $install.FullName 'resources/app.asar.unpacked/node_modules/wcc-exec'
      if ((Test-Path -LiteralPath "$candidate/wcc.exe") -and (Test-Path -LiteralPath "$candidate/wcsc.exe")) {
        $CompilerDirectory = $candidate
        break
      }
    }
    if ($CompilerDirectory) { break }
  }
}
if (!$CompilerDirectory -or !(Test-Path -LiteralPath "$CompilerDirectory/wcc.exe") -or !(Test-Path -LiteralPath "$CompilerDirectory/wcsc.exe")) {
  throw 'Install WeChat DevTools or pass -CompilerDirectory pointing to the directory containing wcc.exe and wcsc.exe.'
}
$nerfCompilers = (Resolve-Path -LiteralPath $CompilerDirectory).Path
$nerfCompiled = Join-Path $PSScriptRoot "native-compiled/$Edition"
New-Item -ItemType Directory -Path $nerfCompiled -Force | Out-Null
Push-Location -LiteralPath $nerfApp
try {
  $nerfFiles = @('app.wxss') + @(Get-ChildItem -Path 'pages' -Recurse -File | Where-Object { $_.Extension -in '.wxml','.wxss' } | ForEach-Object { $_.FullName.Substring($nerfApp.Length + 1).Replace('\','/') })
  foreach ($nerfFile in $nerfFiles) {
    $nerfExe = if ($nerfFile.EndsWith('.wxml')) { 'wcc.exe' } else { 'wcsc.exe' }
    $nerfOutput = Join-Path $nerfCompiled ($nerfFile.Replace('/','_') + '.txt')
    & (Join-Path $nerfCompilers $nerfExe) -o $nerfOutput $nerfFile
    if ($LASTEXITCODE -ne 0) { throw "Compilation failed: $nerfFile" }
  }
  Write-Output "$Edition compiled $($nerfFiles.Count) WXML/WXSS files."
} finally { Pop-Location }
