#!/usr/bin/perl
# Klein servertje voor Nieuwegein: geeft de bestanden uit de map spel door aan je eigen browser.
# Alleen deze computer kan erbij (127.0.0.1). Dit servertje stuurt zelf niets naar internet (wat het spel doet staat in LEES MIJ.txt). Alleen onderdelen die bij Perl zelf horen.
use strict; use warnings; use IO::Socket::INET; use File::Basename qw(dirname); use File::Spec; use Cwd qw(abs_path);
$| = 1; $SIG{PIPE} = 'IGNORE';
my $wortel = abs_path(File::Spec->catdir(dirname(abs_path($0)), '..', 'spel')); my $start = 1;
if (!$wortel || !-f "$wortel/index.html") { print "\nDe map spel staat er niet bij. Pak eerst het hele zipbestand uit en open dan het startbestand.\nThe folder spel is missing. Unpack the whole zip first, then open the start file.\n\n"; exit 1; }
my %soort = (html => 'text/html; charset=utf-8', js => 'text/javascript; charset=utf-8', mjs => 'text/javascript; charset=utf-8', css => 'text/css; charset=utf-8', json => 'application/json; charset=utf-8', svg => 'image/svg+xml', webp => 'image/webp', jpg => 'image/jpeg', png => 'image/png', woff2 => 'font/woff2', wasm => 'application/wasm', mp3 => 'audio/mpeg', ogg => 'audio/ogg', txt => 'text/plain; charset=utf-8');
my ($server, $poort); my $eigen = 'Nieuwegein-spel';
for my $p (8421 .. 8429) {
  # vaste poort, want de browser bewaart je voortgang per adres; draait het spel al, dan openen we dat
  my $c = IO::Socket::INET->new(PeerAddr => '127.0.0.1', PeerPort => $p, Proto => 'tcp', Timeout => 1);
  if ($c) { print $c "HEAD / HTTP/1.0\r\nHost: 127.0.0.1:$p\r\n\r\n"; my $kop = ''; eval { local $SIG{ALRM} = sub { die }; alarm 2; while (my $r = <$c>) { $kop .= $r; last if $r =~ /^\r?\n$/; } alarm 0; }; close $c; if ($kop =~ /X-Spel: $eigen/) { print "Het spel draait al.\n"; blader("http://127.0.0.1:$p/"); exit 0; } next; }
  $server = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $p, Proto => 'tcp', Listen => 64, ReuseAddr => 1); if ($server) { $poort = $p; last; }
}
if (!$server) { print "Er is geen vrije poort gevonden (8421 tot en met 8429).\n"; exit 1; }
sub blader { my $u = shift; return if $ENV{GEEN_BROWSER}; my $k = $^O eq 'darwin' ? 'open' : 'xdg-open'; my $kind = fork; if (defined $kind && !$kind) { open STDOUT, '>', '/dev/null'; open STDERR, '>', '/dev/null'; exec $k, $u or exit 1; } }
sub kort { my ($c, $code, $tekst) = @_; print $c "HTTP/1.1 $code\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: " . length($tekst) . "\r\nX-Spel: $eigen\r\nConnection: close\r\n\r\n$tekst"; }
sub bedien {
  my $c = shift; binmode $c; $c->autoflush(1);
  while (1) {
    my ($vraag, %kop); eval { local $SIG{ALRM} = sub { die "tijd\n" }; alarm 30; $vraag = <$c>; while (defined(my $r = <$c>)) { $r =~ s/\r?\n$//; last if $r eq ''; $kop{lc $1} = $2 if $r =~ /^([\w-]+):\s*(.*)$/; } alarm 0; }; alarm 0;
    return if !defined $vraag; return kort($c, '400 Bad Request', '') if $vraag !~ m{^(\S+) (\S+) HTTP/1\.([01])}; my ($wijze, $pad, $v) = ($1, $2, $3);
    return kort($c, '405 Method Not Allowed', '') if $wijze ne 'GET' && $wijze ne 'HEAD';
    return kort($c, '403 Forbidden', '') if ($kop{host} // '') !~ /^(127\.0\.0\.1|localhost)(:\d+)?$/; # andere websites kunnen er niet bij
    $pad =~ s/[?#].*//; $pad =~ s/%([0-9A-Fa-f]{2})/chr hex $1/ge; $pad .= 'index.html' if $pad =~ m{/$};
    my $fout = $pad !~ m{^/} || $pad =~ m{\\|\0} || grep { $_ eq '..' || $_ eq '.' } split m{/}, $pad; my $b = "$wortel$pad";
    my $dicht = lc($kop{connection} // '') eq 'close' || $v == 0;
    if ($fout || !-f $b) { my $t = 'niet gevonden'; print $c "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: " . length($t) . "\r\nX-Spel: $eigen\r\n\r\n" . ($wijze eq 'GET' ? $t : ''); return if $dicht; next; }
    my @s = stat $b; my $merk = sprintf '"%x-%x"', $s[7], $s[9]; my ($ext) = $b =~ /\.([A-Za-z0-9]+)$/; my $t = $soort{lc($ext // '')} || 'application/octet-stream'; my $vast = "X-Spel: $eigen\r\nCache-Control: no-cache\r\nETag: $merk\r\nX-Content-Type-Options: nosniff\r\n" . ($dicht ? "Connection: close\r\n" : '');
    if (($kop{'if-none-match'} // '') eq $merk) { print $c "HTTP/1.1 304 Not Modified\r\n$vast\r\n"; return if $dicht; next; }
    print $c "HTTP/1.1 200 OK\r\nContent-Type: $t\r\nContent-Length: $s[7]\r\n$vast\r\n" or return;
    if ($wijze eq 'GET') { open my $f, '<:raw', $b or return; my $buf; while (read $f, $buf, 262144) { print $c $buf or return; } close $f; }
    return if $dicht;
  }
}
$SIG{CHLD} = 'IGNORE'; my $adres = "http://127.0.0.1:$poort/";
print "\n  Nieuwegein draait op $adres\n\n  Laat dit venster open zolang je speelt. Stoppen: sluit dit venster.\n  Keep this window open while you play. To stop: close this window.\n\n"; blader($adres);
while (1) { my $c = $server->accept or next; my $kind = fork; if (!defined $kind) { bedien($c); close $c; } elsif (!$kind) { close $server; bedien($c); close $c; exit 0; } else { close $c; } }
