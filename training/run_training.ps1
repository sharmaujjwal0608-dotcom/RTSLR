param(
    [Parameter(Mandatory)][string]$PythonPath,
    [Parameter(Mandatory)][string]$DetectorPath,
    [ValidateRange(0, 60)][int]$WaitForArchivesMinutes = 0
)

$ErrorActionPreference = 'Stop'
$python = (Resolve-Path -LiteralPath $PythonPath).Path
$detector = (Resolve-Path -LiteralPath $DetectorPath).Path
$root = Split-Path -Parent $PSScriptRoot
$env:OPENBLAS_NUM_THREADS = '2'
Set-Location -LiteralPath $root
$deadline = [DateTime]::UtcNow.AddMinutes($WaitForArchivesMinutes)
$sources = [ordered]@{'multimodal.zip'=1289793002; 'n34-gesture.rar'=611559893}
$last = $null
do {
    $ready = @($sources.Keys | Where-Object {
        $file = Get-Item -LiteralPath "datasets/raw/$_" -ErrorAction SilentlyContinue
        $file -and $file.Length -eq $sources[$_]
    })
    $state = $ready -join ','
    if ($null -eq $last -or $state -ne $last) {
        & $python training/continuous_alphabet.py $detector --per-letter 50
        $trainingExit = $LASTEXITCODE
        & $python training/update_training_progress.py
        if ($trainingExit) { exit $trainingExit }
        $last = $state
    }
    & $python training/dataset_registry.py
    if ($ready.Count -eq $sources.Count -or [DateTime]::UtcNow -ge $deadline) { break }
    Start-Sleep -Seconds 25
} while ([DateTime]::UtcNow -lt $deadline)

Write-Output "Training stages saved. Automatic promotion requires a fresh signer-disjoint test."
