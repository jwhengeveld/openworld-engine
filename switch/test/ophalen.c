// Proeft het ophalen en de bestanden met een los servertje. Gebruik: ophalen <werkmap> <adres van de bron>
// De stappen en de bestanden op de server zet test/proef.py klaar.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "../source/aanbod.h"
#include "../source/json.h"
#include "../source/net.h"
#include "../source/sha256.h"
#include "../source/steden.h"
#include "../source/wereld.h"

static int s_fout = 0;
static char s_sd[300];
static void klopt(bool ok, const char* wat) { printf("%s %s%s%s\n", ok ? "goed" : "FOUT", wat, ok ? "" : " / ", ok ? "" : net_fout()); s_fout += !ok; }
static NetStand af(void) { while (net_stand() == NET_BEZIG) usleep(2000); NetStand s = net_stand(); net_weg(); return s; }
static bool er(const char* id, const char* naam) { char p[500]; struct stat st; snprintf(p, sizeof(p), "%s/cities/%s/%s", s_sd, id, naam); return !stat(p, &st); }
static void zet(const char* id, const char* naam, const char* inhoud) { char p[500]; snprintf(p, sizeof(p), "%s/cities/%s/%s", s_sd, id, naam); FILE* f = fopen(p, "wb"); if (f) { fputs(inhoud, f); fclose(f); } }
static const Stad* stad(const char* id) { const int i = steden_index(id); return i < 0 ? NULL : &g_steden[i]; }
static NetStand haal(const char* id) { const Stad* s = stad(id); if (!s || !net_haal_stad(&s->daar)) return NET_VRIJ; return af(); }
static bool basis(const char* pakket, const char* verwacht) {
    char u[200];
    const bool ok = aanbod_basis(pakket, u, sizeof(u));
    return verwacht ? ok && !strcmp(u, verwacht) : !ok && !u[0];
}
static void bron(const char* pad, const char* tekst) { FILE* f = fopen(pad, "wb"); fputs(tekst, f); fclose(f); }

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    char p[400], half[400], hex[65];
    Sha256 h;
    sha256_begin(&h); sha256_klaar(&h, hex);
    klopt(!strcmp(hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"), "sha256 van niets");
    sha256_begin(&h);
    for (int i = 0; i < 1000000; i += 7) sha256_voeg(&h, "aaaaaaa", i + 7 <= 1000000 ? 7 : (size_t)(1000000 - i));
    sha256_klaar(&h, hex);
    klopt(!strcmp(hex, "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"), "sha256 van een miljoen a's in stukjes");

    char t[64];
    klopt(json_goed(" {\"a\":[1,{\"b\":\"\\u00e9\\\"x\"}],\"c\":true} ") && !json_goed("{\"a\":1") && !json_goed("{\"a\" 1}") && !json_goed("") && !json_goed("{} x") && !json_goed("\"\\u12"), "json: goed en kapot");
    klopt(json_tekst("\"S\\u00fadwest \\\"x\\\"\"", t, sizeof(t)) && !strcmp(t, "S\xC3\xBA" "dwest \"x\""), "json: tekens");
    klopt(!json_tekst("\"te lang\"", t, 4) && json_getal("150872") == 150872 && json_getal("-1") == -1 && json_getal("1.5") == -1, "json: grenzen");
    klopt(versie_vergelijk("1.10.0", "1.9.9") > 0 && versie_vergelijk("2.0", "2.0.0") == 0 && versie_vergelijk("1.0.0", "1.0.1") < 0, "versies vergelijken");
    klopt(steden_id_goed("den-haag") && !steden_id_goed("../x") && !steden_id_goed("") && !steden_id_goed("a/b") && !steden_id_goed("a.b"), "alleen veilige namen");

    snprintf(s_sd, sizeof(s_sd), "%s/sd", argv[1]);
    char rom[400]; snprintf(rom, sizeof(rom), "%s/rom", argv[1]);
    steden_begin(s_sd, rom);
    klopt(stad("nieuwegein") && stad("nieuwegein")->plek == PLEK_ROM && !strcmp(stad("nieuwegein")->naam, "Nieuwegein"), "stad uit het programma");
    klopt(!stad("kaal"), "de proefstad staat niet tussen de steden");

    snprintf(p, sizeof(p), "%s/bron.txt", argv[1]);
    klopt(net_begin("/bestaat/niet") && !strcmp(net_bron(), NET_BRON), "zonder bron.txt de vaste bron");
    bron(p, "file:///etc/\n"); klopt(!net_begin(p) && !strcmp(net_bron(), NET_BRON), "bron.txt met file:// telt niet");
    bron(p, "http://voorbeeld.nl/\n"); klopt(!net_begin(p) && !strcmp(net_bron(), NET_BRON), "bron.txt met http:// telt niet");
    bron(p, "# mijn bron\r\n\r\n https://voorbeeld.nl/steden/cities.json \r\n"); klopt(net_begin(p) && !strcmp(net_bron(), "https://voorbeeld.nl/steden/"), "bron.txt met https en de lijst zelf");

    bron(p, "http://127.0.0.1:1/"); net_begin(p);
    klopt(net_haal_lijst() && af() == NET_MIS && strstr(net_fout(), "geen internet"), "geen netwerk: nette melding");
    char url[300];
    snprintf(url, sizeof(url), "%s/bestaat-niet/", argv[2]); bron(p, url); net_begin(p);
    klopt(net_haal_lijst() && af() == NET_MIS && strstr(net_fout(), "niet bij de bron"), "lijst bestaat niet");
    snprintf(url, sizeof(url), "%s/te-groot/", argv[2]); bron(p, url); net_begin(p);
    klopt(net_haal_lijst() && af() == NET_MIS, "een veel te grote lijst wordt afgebroken");
    klopt(steden_lijst("<html>") == -1 && steden_lijst("{\"formaat\":2,\"steden\":[]}") == -1 && steden_lijst("{\"formaat\":1}") == -1 && steden_lijst("{\"formaat\":1,\"steden\":[]}") == 0, "lijst: kapot, te nieuw en leeg");

    bron(p, argv[2]); net_begin(p);
    klopt(net_haal_lijst() && !net_haal_lijst() && af() == NET_KLAAR, "lijst ophalen, en maar één taak tegelijk");
    const int n = steden_lijst(net_lijst());
    steden_zoek();
    printf("     %d steden in de lijst\n", n);
    klopt(!stad("..") && !stad("ontsnapt") && !stad("reus") && !stad("elders") && !stad("proefje"), "onveilige regels uit de lijst vallen weg");
    klopt(stad("ijsselstein") && steden_stand(stad("ijsselstein")) == STAND_OP_TE_HALEN, "nieuwe stad is op te halen");

    klopt(haal("ijsselstein") == NET_KLAAR, "stad ophalen");
    steden_zoek();
    const Stad* s = stad("ijsselstein");
    klopt(s && s->plek == PLEK_SD && steden_stand(s) == STAND_OP_TOESTEL && !strcmp(s->hier.versie, s->daar.versie), "staat op de kaart met versie");
    klopt(er("ijsselstein", "world.bin") && er("ijsselstein", "stad.json") && !er("ijsselstein", "world.bin.deel") && !er("ijsselstein", "world.bin.oud"), "geen resten");
    klopt(haal("omweg") == NET_KLAAR, "via een doorverwijzing");
    klopt(haal("kring") == NET_MIS, "eindeloos doorverwijzen stopt");

    static const char* const MIS[][3] = {
        {"verkeerd-getal", "controlegetal", "verkeerd controlegetal"}, {"te-kort", "compleet", "korter dan de lijst zegt"},
        {"te-lang", "groter", "langer dan de lijst zegt"}, {"afgebroken", "", "verbinding valt halverwege weg"},
        {"geen-wereld", "geen goede stad", "goed controlegetal maar geen NGW1"}, {"geen-getal", "geen goede stad", "NGW1 met een getal dat niet kan"},
        {"halve-wereld", "geen goede stad", "NGW1 die eerder ophoudt dan de kop zegt"}, {"weg", "niet bij de bron", "bestand is er niet"}};
    for (size_t i = 0; i < sizeof(MIS) / sizeof(MIS[0]); i++) {
        const NetStand st = haal(MIS[i][0]);
        klopt(st == NET_MIS && strstr(net_fout(), MIS[i][1]) && !er(MIS[i][0], "world.bin") && !er(MIS[i][0], "world.bin.deel"), MIS[i][2]);
    }

    klopt(net_haal_stad(&stad("traag")->daar), "trage stad begint");
    uint32_t nu = 0, tot = 0;
    for (int i = 0; i < 2000 && nu < 1000; i++) { usleep(2000); net_voortgang(&nu, &tot); }
    klopt(nu > 0 && nu < tot, "voortgang loopt");
    net_stop();
    klopt(af() == NET_GESTOPT && !er("traag", "world.bin.deel") && !er("traag", "world.bin"), "annuleren ruimt op");

    // een oudere versie op de kaart, daarna bijwerken; en een mislukte update laat de oude staan
    char oud[900];
    snprintf(oud, sizeof(oud), "{\"id\":\"ijsselstein\",\"naam\":\"IJsselstein\",\"versie\":\"0.9.0\",\"sha256\":\"%s\",\"grootte\":%u}", s->hier.sha256, (unsigned)s->hier.grootte);
    zet("ijsselstein", "stad.json", oud); steden_zoek();
    klopt(steden_stand(stad("ijsselstein")) == STAND_NIEUWERE, "nieuwere versie gezien");
    StadInfo fout = stad("ijsselstein")->daar;
    fout.sha256[0] = fout.sha256[0] == '0' ? '1' : '0';
    klopt(net_haal_stad(&fout) && af() == NET_MIS && er("ijsselstein", "world.bin") && steden_index("ijsselstein") >= 0, "mislukte update laat de oude stad staan");
    klopt(haal("ijsselstein") == NET_KLAAR, "bijwerken"); steden_zoek();
    klopt(steden_stand(stad("ijsselstein")) == STAND_OP_TOESTEL, "daarna is hij bij");

    // stroom weg tijdens het wisselen
    char a[500], b[500];
    snprintf(a, sizeof(a), "%s/cities/ijsselstein/world.bin", s_sd); snprintf(b, sizeof(b), "%s.oud", a);
    rename(a, b); zet("ijsselstein", "world.bin.deel", "half");
    steden_begin(s_sd, rom);
    klopt(er("ijsselstein", "world.bin") && !er("ijsselstein", "world.bin.oud") && !er("ijsselstein", "world.bin.deel"), "herstelt na stroomuitval tijdens het wisselen");

    // zelf neergezet bestand zonder stad.json, zoals het altijd al kon
    snprintf(a, sizeof(a), "%s/cities/ijsselstein/stad.json", s_sd); remove(a); steden_zoek();
    klopt(stad("ijsselstein")->plek == PLEK_SD && !stad("ijsselstein")->hier.versie[0] && !strcmp(stad("ijsselstein")->naam, "Ijsselstein"), "los neergezette stad zonder briefje");
    klopt(steden_verwijder("ijsselstein") && !er("ijsselstein", ""), "verwijderen, ook de map");
    klopt(!steden_verwijder("../rom"), "verwijderen buiten de map kan niet");
    klopt(!steden_klaar_voor(&(StadInfo){.id = "../x"}, half, sizeof(half)), "schrijven buiten de map kan niet");

    // ---- het aanbod ----
    klopt(basis("jan/stad", "https://raw.githubusercontent.com/jan/stad/HEAD/switch/") && basis("jan/stad@v1.2.0", "https://raw.githubusercontent.com/jan/stad/v1.2.0/switch/") &&
          basis("https://jan.github.io/stad", "https://jan.github.io/stad/switch/") && basis("https://raw.githubusercontent.com/j/s/main/pack.json", "https://raw.githubusercontent.com/j/s/main/switch/"),
          "aanbod: adres van een pakket");
    klopt(basis("http://jan.github.io/s/", NULL) && basis("https://voorbeeld.nl/s/", NULL) && basis("https://github.io.voorbeeld.nl/", NULL) && basis("https://jan.github.io@voorbeeld.nl/", NULL) &&
          basis("https://jan.github.io:8443/", NULL) && basis("https://jan.github.io/../x", NULL) && basis("https://jan.github.io/?a", NULL) && basis("jan/..", NULL) && basis("../x", NULL) &&
          basis("jan/stad@a/b", NULL) && basis("jan", NULL) && basis("file:///etc/", NULL), "aanbod: andere hosts en rare paden niet");
    static StadInfo l[MAX_STEDEN];
    klopt(aanbod_lees("<html>", l, MAX_STEDEN) == -1 && aanbod_lees("{\"formaat\":2,\"pakketten\":[]}", l, MAX_STEDEN) == -1 && aanbod_lees("{\"formaat\":1}", l, MAX_STEDEN) == -1, "aanbod: kapot en te nieuw");
    bron(p, argv[2]); net_begin(p);
    steden_begin(s_sd, rom);
    const StadInfo* lijst = NULL;
    klopt(net_haal_lijst() && af() == NET_KLAAR, "aanbod ophalen met de lijstjes");
    const int na = net_aanbod(&lijst);
    klopt(na == 7, "aanbod: alleen steden, zonder de regels die niet deugen");
    steden_aanbod(lijst, na); steden_zoek();
    klopt(stad("dorp") && steden_stand(stad("dorp")) == STAND_OP_TE_HALEN && stad("dorp")->daar.grootte == stad("half")->daar.grootte && !strcmp(stad("dorp")->naam, "Dorp"), "aanbod: een stad met switch/ is op te halen");
    static const char* const NIET[] = {"vreemd", "zonder", "elders"};
    for (int i = 0; i < 3; i++) klopt(stad(NIET[i]) && steden_stand(stad(NIET[i])) == STAND_NIET_TE_HALEN && stad(NIET[i])->daar.sw == SW_NEE, NIET[i]);
    klopt(stad("omweg") && !stad("omweg")->in_lijst && stad("omweg")->daar.sw == SW_ONBEKEND, "aanbod: een doorverwijzing wordt niet gevolgd");
    klopt(haal("knoei") == NET_MIS && strstr(net_fout(), "controlegetal") && !er("knoei", "world.bin") && !er("knoei", "world.bin.deel"), "aanbod: verkeerd controlegetal, pad van buiten telt niet");
    klopt(haal("half") == NET_MIS && !er("half", "world.bin") && !er("half", "world.bin.deel"), "aanbod: afgebroken download laat niets achter");
    klopt(haal("dorp") == NET_KLAAR && er("dorp", "world.bin") && er("dorp", "stad.json"), "aanbod: kiezen haalt de stad op");
    steden_begin(s_sd, rom);
    klopt(stad("dorp") && stad("dorp")->plek == PLEK_SD && !strcmp(stad("dorp")->naam, "Dorp") && stad("dorp")->hier.uit_pakket, "zonder net blijft de stad staan, met haar naam");
    StadInfo nieuw = lijst[0];
    snprintf(nieuw.versie, sizeof(nieuw.versie), "1.0.1");
    steden_aanbod(&nieuw, 1); steden_zoek();
    klopt(steden_stand(stad("dorp")) == STAND_NIEUWERE, "aanbod: een nieuwere versie wordt gezien");
    snprintf(a, sizeof(a), "%s/cities", s_sd); chmod(a, 0555);
    steden_lijst(net_lijst()); steden_zoek();
    klopt(haal("ijsselstein") == NET_MIS && strstr(net_fout(), "beschrijven"), "kaart op slot: nette melding");
    chmod(a, 0755);
    net_einde();
    printf(s_fout ? "%d FOUT\n" : "alles goed\n", s_fout);
    return s_fout != 0;
}
