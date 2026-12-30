// Proeft het netwerk en het lezen van wat van buiten komt. Gebruik: ophalen <werkmap> <adres van de bron>
// De bestanden op de server zet test/proef.py klaar.
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include "../source/aanbod.h"
#include "../source/bestand.h"
#include "../source/json.h"
#include "../source/net.h"
#include "../source/sha256.h"
#include "../source/uitpak.h"
#include "../source/web.h"

static int s_fout = 0;
static void klopt(bool ok, const char* wat) { printf("%s %s%s%s\n", ok ? "goed" : "FOUT", wat, ok ? "" : " / ", ok ? "" : net_fout()); s_fout += !ok; }
static NetStand af(void) { while (net_stand() == NET_BEZIG) usleep(2000); const NetStand s = net_stand(); net_weg(); return s; }
static const Stad* stad(const char* id) { const int i = steden_index(id); return i < 0 ? NULL : &g_steden[i]; }
static bool basis(const char* pakket, const char* verwacht) {
    char u[200];
    const bool ok = aanbod_basis(pakket, u, sizeof(u));
    return verwacht ? ok && !strcmp(u, verwacht) : !ok && !u[0];
}
static bool bron(const char* pad, const char* tekst) { net_einde(); bestand_schrijf(pad, tekst); return net_begin(pad); }

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    char p[400], q[400], hex[65], t[64], url[300];
    Sha256 h;
    sha256_begin(&h); sha256_klaar(&h, hex);
    klopt(!strcmp(hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"), "sha256 van niets");
    sha256_begin(&h);
    for (int i = 0; i < 1000000; i += 7) sha256_voeg(&h, "aaaaaaa", i + 7 <= 1000000 ? 7 : (size_t)(1000000 - i));
    sha256_klaar(&h, hex);
    klopt(!strcmp(hex, "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"), "sha256 van een miljoen a's in stukjes");
    klopt(json_goed(" {\"a\":[1,{\"b\":\"\\u00e9\\\"x\"}],\"c\":true} ") && !json_goed("{\"a\":1") && !json_goed("{\"a\" 1}") && !json_goed("") && !json_goed("{} x") && !json_goed("\"\\u12"), "json: goed en kapot");
    klopt(json_tekst("\"S\\u00fadwest \\\"x\\\"\"", t, sizeof(t)) && !strcmp(t, "S\xC3\xBA" "dwest \"x\""), "json: tekens");
    klopt(!json_tekst("\"te lang\"", t, 4) && json_getal("150872") == 150872 && json_getal("-1") == -1 && json_getal("1.5") == -1, "json: grenzen");
    klopt(versie_vergelijk("1.10.0", "1.9.9") > 0 && versie_vergelijk("2.0", "2.0.0") == 0 && versie_vergelijk("1.0.0", "1.0.1") < 0, "versies vergelijken");
    klopt(steden_id_goed("den-haag") && !steden_id_goed("../x") && !steden_id_goed("") && !steden_id_goed("a/b") && !steden_id_goed("a.b"), "alleen veilige namen");

    web_begin(argv[1]);
    net_map(argv[1]);
    snprintf(p, sizeof(p), "%s/bron.txt", argv[1]);
    klopt(net_begin("/bestaat/niet") && !strcmp(net_bron(), NET_BRON), "zonder bron.txt de vaste bron");
    klopt(!bron(p, "file:///etc/\n") && !strcmp(net_bron(), NET_BRON), "bron.txt met file:// telt niet");
    klopt(!bron(p, "http://voorbeeld.nl/\n") && !strcmp(net_bron(), NET_BRON), "bron.txt met http:// telt niet");
    klopt(bron(p, "# mijn bron\r\n\r\n https://voorbeeld.nl/map/overzicht.json \r\n") && !strcmp(net_bron(), "https://voorbeeld.nl/map/"), "bron.txt met https en het overzicht zelf");
    bron(p, "http://127.0.0.1:1/");
    klopt(net_haal_lijst() && af() == NET_MIS && strstr(net_fout(), "geen internet"), "geen netwerk: nette melding");
    snprintf(url, sizeof(url), "%s/bestaat-niet/", argv[2]); bron(p, url);
    klopt(net_haal_lijst() && af() == NET_MIS && strstr(net_fout(), "niet bij de bron"), "overzicht bestaat niet");
    snprintf(url, sizeof(url), "%s/te-groot/", argv[2]); bron(p, url);
    klopt(net_haal_lijst() && af() == NET_MIS, "een veel te groot overzicht wordt afgebroken");

    // ---- het aanbod ----
    klopt(basis("jan/stad", "https://raw.githubusercontent.com/jan/stad/HEAD/switch/") && basis("jan/stad@v1.2.0", "https://raw.githubusercontent.com/jan/stad/v1.2.0/switch/") &&
          basis("https://jan.github.io/stad", "https://jan.github.io/stad/switch/") && basis("https://raw.githubusercontent.com/j/s/main/pack.json", "https://raw.githubusercontent.com/j/s/main/switch/"),
          "aanbod: adres van een pakket");
    klopt(basis("http://jan.github.io/s/", NULL) && basis("https://voorbeeld.nl/s/", NULL) && basis("https://github.io.voorbeeld.nl/", NULL) && basis("https://jan.github.io@voorbeeld.nl/", NULL) &&
          basis("https://jan.github.io:8443/", NULL) && basis("https://jan.github.io/../x", NULL) && basis("https://jan.github.io/?a", NULL) && basis("jan/..", NULL) && basis("../x", NULL) &&
          basis("jan/stad@a/b", NULL) && basis("jan", NULL) && basis("file:///etc/", NULL), "aanbod: andere hosts en rare paden niet");
    static Stad l[MAX_STEDEN];
    klopt(aanbod_lees("<html>", l, MAX_STEDEN) == -1 && aanbod_lees("{\"formaat\":2,\"pakketten\":[]}", l, MAX_STEDEN) == -1 && aanbod_lees("{\"formaat\":1}", l, MAX_STEDEN) == -1, "aanbod: kapot en te nieuw");
    bron(p, argv[2]);
    klopt(net_haal_lijst() && !net_haal_lijst() && af() == NET_KLAAR, "aanbod ophalen, en maar één taak tegelijk");
    const Stad* lijst = NULL;
    const int n = net_aanbod(&lijst);
    klopt(n == 4, "aanbod: alleen steden, zonder de regels die niet deugen");
    steden_aanbod(lijst, n); steden_zoek();
    klopt(stad("dorp") && !strcmp(stad("dorp")->daar, "1.0.0") && stad("dorp")->basis[0] && !stad("dorp")->hier[0] && !strcmp(stad("dorp")->naam, "Dorp"), "aanbod: een stad met haar versie");
    klopt(stad("vreemd") && !stad("vreemd")->daar[0] && stad("zonder") && !stad("zonder")->daar[0], "aanbod: een vreemd of ontbrekend lijstje geeft geen versie");
    klopt(stad("omweg") && !stad("omweg")->daar[0], "aanbod: een doorverwijzing wordt niet gevolgd");
    klopt(!stad("elders") && !stad("../x"), "aanbod: een pakket op een andere host staat er niet tussen");

    // ---- uitpakken ----
    snprintf(p, sizeof(p), "%s/proef.zip", argv[1]);
    snprintf(q, sizeof(q), "%s/uit.bin", argv[1]);
    klopt(uitpak_een(p, "switch/sphaira/sphaira.nro", q, 5000000) && bestand_maat(q) == 1500000, "zip: een bestand eruit");
    remove(q);
    klopt(!uitpak_een(p, "er/niet.bin", q, 5000000) && !uitpak_een(p, "switch/sphaira/sphaira.nro", q, 1000) && bestand_maat(q) < 0, "zip: niet gevonden of te groot laat niets achter");
    snprintf(p, sizeof(p), "%s/kapot.zip", argv[1]);
    klopt(!uitpak_een(p, "switch/sphaira/sphaira.nro", q, 5000000) && bestand_maat(q) < 0, "zip: beschadigd laat niets achter");
    net_einde();
    printf(s_fout ? "%d FOUT\n" : "alles goed\n", s_fout);
    return s_fout != 0;
}
