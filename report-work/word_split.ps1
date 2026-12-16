# Splits every captioned table at Word's real page breaks and inserts
# "Table N.N: (Continued)" captions at the top of the continuation page.
# Then dumps page numbers of all body paragraphs and table rows to JSON.
# Usage: powershell -ExecutionPolicy Bypass -File word_split.ps1 -In base.docx -Out split.docx -Json pages.json
param([string]$In, [string]$Out, [string]$Json)
$ErrorActionPreference = 'Stop'
$In = (Resolve-Path $In).Path
$Out = [System.IO.Path]::GetFullPath($Out)
$Json = [System.IO.Path]::GetFullPath($Json)

$wdActiveEndPageNumber = 3
$wdActiveEndAdjustedPageNumber = 1

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $word.Documents.Open($In, $false, $false)
$doc.TrackRevisions = $false
$word.Options.Pagination = $true

function StartPage($rng) {
    $r = $rng.Duplicate
    $r.Collapse(1)   # wdCollapseStart
    return [int]$r.Information($wdActiveEndPageNumber)
}

function RowPages($t) {
    # page where each row starts (row index -> page); works with merged cells
    $h = @{}
    foreach ($c in $t.Range.Cells) {
        $ri = [int]$c.RowIndex
        if (-not $h.ContainsKey($ri)) { $h[$ri] = StartPage $c.Range }
    }
    return $h
}

$doc.Repaginate()
$splits = 0
$i = 1
while ($i -le $doc.Tables.Count) {
    $t = $doc.Tables.Item($i)
    $prev = $t.Range.Paragraphs.Item(1).Previous(1)
    $capText = ''
    if ($prev -ne $null) { $capText = $prev.Range.Text.Trim() }
    if ($capText -match '^Table (\d+\.\d+):') {
        $num = $matches[1]
        $h = RowPages $t
        $rows = ($h.Keys | Measure-Object -Maximum).Maximum
        $cut = 0
        for ($r = 2; $r -le $rows; $r++) {
            if ($h.ContainsKey($r) -and $h.ContainsKey($r - 1) -and $h[$r] -ne $h[$r - 1]) { $cut = $r; break }
        }
        if ($cut -gt 0) {
            # find the title caption of this table to copy its paragraph format
            $t.Split($cut) | Out-Null
            $newT = $doc.Tables.Item($i + 1)
            $gap = $newT.Range.Paragraphs.Item(1).Previous(1)   # empty paragraph Word inserted
            $gap.Range.Text = "Table ${num}: (Continued)"
            $gap = $newT.Range.Paragraphs.Item(1).Previous(1)
            $gap.Format = $prev.Format
            $gap.KeepWithNext = $true
            $gap.PageBreakBefore = $false
            $gap.Range.Font.Name = 'Times New Roman'
            $gap.Range.Font.Size = 12
            $gap.Range.Font.Bold = $false
            $gap.Range.Font.Color = 0
            $head = $doc.Range($gap.Range.Start, $gap.Range.Start + ("Table ${num}:").Length)
            $head.Font.Bold = $true
            $splits++
            $doc.Repaginate()
            Write-Host "split Table $num before row $cut"
        }
    }
    $i++
}
Write-Host "splits: $splits"

# verify: each (Continued) caption must start a page
$bad = 0
foreach ($p in $doc.Paragraphs) {
    $tx = $p.Range.Text.Trim()
    if ($tx -match '^Table \d+\.\d+: \(Continued\)$') {
        $pg = StartPage $p.Range
        $pp = $p.Previous(1)
        if ($pp -ne $null -and (StartPage $pp.Range) -eq $pg) { $bad++; Write-Host "NOT AT PAGE TOP: $tx page $pg" }
    }
}
Write-Host "continued captions not at page top: $bad"

$doc.SaveAs2($Out, 16)

# dump page info for every paragraph (outside tables) + list numbers
$out = New-Object System.Collections.ArrayList
foreach ($p in $doc.Paragraphs) {
    if ($p.Range.Information(12)) { continue }   # wdWithInTable = 12
    $tx = $p.Range.Text.Trim()
    if ($tx.Length -eq 0) { continue }
    if ($tx.Length -gt 90) { $tx = $tx.Substring(0, 90) }
    $r = $p.Range.Duplicate; $r.Collapse(1)
    [void]$out.Add([ordered]@{ t = $tx; ls = $p.Range.ListFormat.ListString; pg = [int]$r.Information($wdActiveEndPageNumber); apg = [string]$r.Information($wdActiveEndAdjustedPageNumber) })
}
$res = [ordered]@{ pages = [int]$doc.ComputeStatistics(2); splits = $splits; bad = $bad; paras = $out }
$res | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $Json
$doc.Close($false)
$word.Quit()
Write-Host "done"
