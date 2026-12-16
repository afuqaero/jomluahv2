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
try {
$doc = $word.Documents.Open($In, $false, $true)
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
            # Table.Split fails on vertically merged cells; Selection.SplitTable does not
            $cell = $null
            foreach ($c in $t.Range.Cells) { if ([int]$c.RowIndex -eq $cut) { $cell = $c; break } }
            $cell.Select()
            $word.Selection.Collapse(1)
            $word.Selection.SplitTable()
            $newT = $doc.Tables.Item($i + 1)
            $gap = $newT.Range.Paragraphs.Item(1).Previous(1)   # empty paragraph Word inserted
            # InsertBefore keeps the paragraph mark; setting .Text removes it and rejoins the tables
            $gap.Range.InsertBefore("Table ${num}: (Continued)")
            $gap = $newT.Range.Paragraphs.Item(1).Previous(1)
            # copy the title caption's style and paragraph format
            $gap.Style = $prev.Style.NameLocal
            foreach ($prop in 'Alignment','LeftIndent','RightIndent','FirstLineIndent','SpaceBeforeAuto','SpaceAfterAuto','SpaceBefore','SpaceAfter','LineSpacingRule','LineSpacing','WidowControl','KeepTogether') {
                $gap.$prop = $prev.$prop
            }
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
            Write-Host "split Table $num before row $cut (page $($h[$cut - 1]) -> $($h[$cut]), part rows $rows)"
        }
    }
    $i++
}
Write-Host "splits: $splits"

# verify: each (Continued) caption must start a page
$bad = 0
$found = 0
foreach ($p in $doc.Paragraphs) {
    $tx = $p.Range.Text.Trim()
    if ($tx -match '^Table \d+\.\d+: \(Continued\)$') {
        $found++
        $pg = StartPage $p.Range
        $pp = $p.Previous(1)
        if ($pp -ne $null -and (StartPage $pp.Range) -eq $pg) { $bad++; Write-Host "NOT AT PAGE TOP: $tx page $pg" }
    }
}
Write-Host "continued captions not at page top: $bad"
Write-Host "continued captions found: $found (expected $splits)"
$cross = 0
foreach ($t in $doc.Tables) {
    $prev = $t.Range.Paragraphs.Item(1).Previous(1)
    if ($prev -eq $null -or $prev.Range.Text -notmatch "^Table \d+\.\d+:") { continue }
    $h = RowPages $t
    $pgs = @(@($h.Values) + (StartPage $prev.Range) | Sort-Object -Unique)
    if ($pgs.Count -gt 1) { $cross++; Write-Host "CROSSES PAGES: $($prev.Range.Text.Trim()) pages $($pgs -join `",`")" }
}
Write-Host "captioned tables still crossing a page: $cross"
if ($found -ne $splits -or $bad -gt 0 -or $cross -gt 0) { Write-Host "CHECK FAILED" }

$doc.SaveAs2($Out, 16)
$doc.ExportAsFixedFormat([System.IO.Path]::ChangeExtension($Out, '.pdf'), 17)

# dump page info for every paragraph (outside tables) + list numbers
$paras = New-Object System.Collections.ArrayList
foreach ($p in $doc.Paragraphs) {
    if ($p.Range.Information(12)) { continue }   # wdWithInTable = 12
    $tx = $p.Range.Text.Trim()
    if ($tx.Length -eq 0) { continue }
    if ($tx.Length -gt 90) { $tx = $tx.Substring(0, 90) }
    $r = $p.Range.Duplicate; $r.Collapse(1)
    [void]$paras.Add([ordered]@{ t = $tx; ls = $p.Range.ListFormat.ListString; pg = [int]$r.Information($wdActiveEndPageNumber); apg = [string]$r.Information($wdActiveEndAdjustedPageNumber) })
}
$res = [ordered]@{ pages = [int]$doc.ComputeStatistics(2); splits = $splits; bad = $bad; paras = $paras }
$res | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $Json
} finally {
    if ($doc) { $doc.Close($false) }
    $word.Quit()
}
Write-Host "done"
