# Render the local English voice banks with Windows PowerShell 5.1.
# Run from the repository root. The staging folder holds uncompressed takes.
param([Parameter(Mandatory=$true)][string]$Stage)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$engine=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]::new()
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } |Select-Object -First 1
$task=$asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime])
$voices=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
$script=Get-Content tools/voices.json -Raw -Encoding UTF8 | ConvertFrom-Json
New-Item -Path $Stage -ItemType Directory -Force | Out-Null
foreach($group in $script.lines.PSObject.Properties) {
    $actors=if ($group.Name -eq 'computer') { 'computer' } else { 'a','b' }
    foreach ($actor in $actors) {
        $name=$script.voices.$actor
        $engine.Voice=$voices | Where-Object DisplayName -eq $name
        foreach ($entry in $group.Value.PSObject.Properties) {
            $op=$engine.SynthesizeTextToStreamAsync($entry.Value)
            $t=$task.Invoke($null,@($op))
            $wave=$t.GetAwaiter().GetResult()
            $inputStream=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($wave)
            $path=Join-Path (Resolve-Path $Stage) ($actor+'-'+$entry.Name+'.wav')
            $file=[IO.File]::Create($path)
            try { $inputStream.CopyTo($file) }
            finally { $file.Close(); $inputStream.Dispose(); $wave.Dispose() }
        }
        Write-Output "$name $($group.Name) rendered"
    }
}
$engine.Dispose()
