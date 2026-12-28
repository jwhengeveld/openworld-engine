# Klein servertje voor Nieuwegein: geeft de bestanden uit de map spel door aan je eigen browser.
# Alleen deze computer kan erbij (127.0.0.1). Dit servertje stuurt zelf niets naar internet (wat het spel doet staat in LEES MIJ.txt). Alleen onderdelen van Windows zelf.
# Alleen gewone ASCII-tekens in dit bestand: Windows PowerShell 5.1 leest het anders verkeerd.
param([switch]$GeenBrowser)
$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'Nieuwegein'
$wortel = [IO.Path]::GetFullPath([IO.Path]::Combine($PSScriptRoot, '..', 'spel'))
if (-not [IO.File]::Exists([IO.Path]::Combine($wortel, 'index.html'))) {
  Write-Host ''; Write-Host '  De map spel staat er niet bij. Pak eerst het hele zipbestand uit en open dan het startbestand.'
  Write-Host '  The folder spel is missing. Unpack the whole zip first, then open the start file.'; Write-Host ''; exit 1
}
$soort = @{ html = 'text/html; charset=utf-8'; js = 'text/javascript; charset=utf-8'; mjs = 'text/javascript; charset=utf-8'; css = 'text/css; charset=utf-8'; json = 'application/json; charset=utf-8'; svg = 'image/svg+xml'; webp = 'image/webp'; jpg = 'image/jpeg'; png = 'image/png'; woff2 = 'font/woff2'; wasm = 'application/wasm'; mp3 = 'audio/mpeg'; ogg = 'audio/ogg'; txt = 'text/plain; charset=utf-8' }
$eigen = 'Nieuwegein-spel'
function Open-Spel([string]$adres) { if (-not $GeenBrowser) { Start-Process $adres } }

$server = $null; $poort = 0
foreach ($p in 8421..8429) {
  # vaste poort, want de browser bewaart je voortgang per adres; draait het spel al, dan openen we dat
  $draait = $false
  try {
    $v = [Net.WebRequest]::Create("http://127.0.0.1:$p/"); $v.Method = 'HEAD'; $v.Timeout = 1500; $v.Proxy = $null
    $a = $v.GetResponse(); $draait = $a.Headers['X-Spel'] -eq $eigen; $a.Close()
    if (-not $draait) { continue }
  } catch { }
  if ($draait) { Write-Host 'Het spel draait al.'; Open-Spel "http://127.0.0.1:$p/"; exit 0 }
  try { $s = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $p; $s.ExclusiveAddressUse = $true; $s.Start(128); $server = $s; $poort = $p; break } catch { }
}
if ($null -eq $server) { Write-Host 'Er is geen vrije poort gevonden (8421 tot en met 8429).'; exit 1 }

# Het werk zelf loopt in een paar aparte draden, zodat de browser veel bestanden tegelijk kan ophalen.
$werk = {
  param($server, $wortel, $soort, $eigen)
  $ascii = [Text.Encoding]::ASCII
  while ($true) {
    try { $k = $server.AcceptTcpClient() } catch { return }
    try {
      $k.NoDelay = $true; $k.ReceiveTimeout = 20000; $k.SendTimeout = 60000
      $net = $k.GetStream(); $buf = New-Object byte[] 16384; $rest = ''
      :verbinding while ($true) {
        while (($eind = $rest.IndexOf("`r`n`r`n")) -lt 0) {
          if ($rest.Length -gt 65536) { break verbinding }
          $n = $net.Read($buf, 0, $buf.Length); if ($n -le 0) { break verbinding }
          $rest += $ascii.GetString($buf, 0, $n)
        }
        $regels = $rest.Substring(0, $eind) -split "`r`n"; $rest = $rest.Substring($eind + 4)
        $deel = $regels[0] -split ' '; $wijze = $deel[0]; $pad = if ($deel.Length -gt 1) { $deel[1] } else { '/' }
        $kop = @{}; foreach ($r in $regels[1..($regels.Length)]) { if ($r) { $i = $r.IndexOf(':'); if ($i -gt 0) { $kop[$r.Substring(0, $i).ToLowerInvariant()] = $r.Substring($i + 1).Trim() } } }
        $code = '200 OK'; $lijf = $null; $extra = ''; $type = 'text/plain; charset=utf-8'; $lengte = 0
        $dicht = ($kop['connection'] -eq 'close') -or ($deel.Length -gt 2 -and $deel[2] -eq 'HTTP/1.0')
        if ($wijze -ne 'GET' -and $wijze -ne 'HEAD') { $code = '405 Method Not Allowed'; $dicht = $true }
        elseif ([string]$kop['host'] -notmatch '^(127\.0\.0\.1|localhost)(:\d+)?$') { $code = '403 Forbidden'; $dicht = $true } # andere websites kunnen er niet bij
        else {
          $pad = [Uri]::UnescapeDataString(($pad -split '[?#]')[0]); if ($pad.EndsWith('/')) { $pad += 'index.html' }
          $goed = $pad.StartsWith('/') -and $pad.IndexOf('\') -lt 0 -and $pad.IndexOf(':') -lt 0 -and $pad.IndexOf([char]0) -lt 0 -and -not (@($pad -split '/') -contains '..')
          $lijf = if ($goed) { [IO.Path]::Combine($wortel, $pad.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar)) } else { $null }
          if ($null -eq $lijf -or -not [IO.File]::Exists($lijf)) { $code = '404 Not Found'; $lijf = $null }
          else {
            $info = New-Object IO.FileInfo $lijf; $lengte = $info.Length
            $merk = '"{0:x}-{1:x}"' -f $info.Length, $info.LastWriteTimeUtc.Ticks
            $ext = $info.Extension.TrimStart('.').ToLowerInvariant(); $type = if ($soort.ContainsKey($ext)) { $soort[$ext] } else { 'application/octet-stream' }
            $extra = "ETag: $merk`r`n"
            if ($kop['if-none-match'] -eq $merk) { $code = '304 Not Modified'; $lijf = $null }
          }
        }
        $hoofd = "HTTP/1.1 $code`r`nX-Spel: $eigen`r`nX-Content-Type-Options: nosniff`r`nCache-Control: no-cache`r`n$extra"
        if ($code -notlike '304*') { $hoofd += "Content-Type: $type`r`nContent-Length: $lengte`r`n" }
        if ($dicht) { $hoofd += "Connection: close`r`n" }
        $b = $ascii.GetBytes($hoofd + "`r`n"); $net.Write($b, 0, $b.Length)
        if ($lijf -and $wijze -eq 'GET') {
          $f = New-Object IO.FileStream $lijf, ([IO.FileMode]::Open), ([IO.FileAccess]::Read), ([IO.FileShare]::ReadWrite), 65536
          try { $f.CopyTo($net, 262144) } finally { $f.Dispose() }
        }
        if ($dicht) { break verbinding }
      }
    } catch { } finally { $k.Close() }
  }
}
$draden = foreach ($i in 1..12) {
  $d = [PowerShell]::Create(); [void]$d.AddScript($werk.ToString()).AddArgument($server).AddArgument($wortel).AddArgument($soort).AddArgument($eigen)
  [void]$d.BeginInvoke(); $d
}
$adres = "http://127.0.0.1:$poort/"
Write-Host ''; Write-Host "  Nieuwegein draait op $adres"; Write-Host ''
Write-Host '  Laat dit venster open zolang je speelt. Stoppen: sluit dit venster.'
Write-Host '  Keep this window open while you play. To stop: close this window.'; Write-Host ''
Open-Spel $adres
while ($true) { Start-Sleep -Seconds 3600 }
