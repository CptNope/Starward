# Run from a PowerShell session with the project's ComfyUI Python environment.
# -Setup downloads and checks the files. -Studio opens a separate workspace UI.
param(
    [string]$Stage = (Join-Path $PSScriptRoot '../../speech36'),
    [string]$Core = "$HOME/AppData/Local/Comfy-Desktop/ComfyUI-Installs/ComfyUI/ComfyUI",
    [string]$Sprites = "$HOME/Documents/ComfyUI/sprite-tools",
    [string]$Downloads,
    [switch]$Setup,
    [switch]$Studio
)
$ErrorActionPreference='Stop'
$python=Join-Path $Core '.venv/Scripts/python.exe'
if (!(Test-Path -LiteralPath $python)) { throw "ComfyUI Python not found in $Core" }
New-Item -ItemType Directory -Force -Path $Stage | Out-Null
$Stage=(Resolve-Path -LiteralPath $Stage).Path
$oldPath=$env:PYTHONPATH
$oldModels=$env:STARWARD_KOKORO
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $env:PYTHONPATH=Join-Path $Stage 'lib'
    $env:STARWARD_KOKORO=Join-Path $Stage 'models/kokoro'
    if ($Setup) {
        $wheels=@()
        $modelArgs=@()
        if ($Downloads) {
            $wheels=@('--no-index','--no-deps','--find-links',$Downloads)
            $modelArgs=@('--from-dir',$Downloads)
        }
        & $python -s -m pip install --target $env:PYTHONPATH @wheels -r tools/starward_speech/requirements.txt
        if ($LASTEXITCODE) { throw 'Kokoro dependencies failed to install' }
        & $python -s tools/kokoro-model.py $env:STARWARD_KOKORO @modelArgs
        if ($LASTEXITCODE) { throw 'Model verification failed' }
    }
    if ($Studio) {
        $nodeHome=Join-Path $Stage 'custom_nodes/starward_speech'
        New-Item -ItemType Directory -Path $nodeHome -Force | Out-Null
        Copy-Item -LiteralPath tools/starward_speech/__init__.py -Destination $nodeHome
        & $python -s (Join-Path $Core 'main.py') --base-directory $Stage --port 8196 --cpu --disable-all-custom-nodes --whitelist-custom-nodes starward_speech
        if ($LASTEXITCODE) { throw 'Could not launch the speech studio' }
    } elseif (!$Setup) {
        $takes=Join-Path $Stage 'render'
        & $python -s tools/render-speech.py $Core $takes
        if ($LASTEXITCODE) { throw 'Speech generation failed' }
        & $python -s tools/voices.py $Sprites $takes
        if ($LASTEXITCODE) { throw 'Speech packing failed' }
        & $python -s tools/mouth-cues.py $takes
        if ($LASTEXITCODE) { throw 'Dialogue timing failed' }
    }
} finally {
    $env:PYTHONPATH=$oldPath
    $env:STARWARD_KOKORO=$oldModels
    Pop-Location
}
