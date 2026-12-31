$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    if (!(Test-Path -LiteralPath $compiler)) { throw 'Install the .NET Framework 4.x compiler for x64.' }
    & $compiler /nologo /target:winexe /platform:x64 /optimize+ /win32icon:XB.ico '/out:XB Mindmap.exe' /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:Microsoft.Web.WebView2.Core.dll /reference:Microsoft.Web.WebView2.WinForms.dll /reference:System.Web.Extensions.dll App.cs LibraryStore.cs
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    Write-Output 'Built XB Mindmap.exe'
} finally {
    Pop-Location
}
