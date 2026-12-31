// Proeft de starter en het bijwerken: nieuwe versies, stroomuitval, kapotte bestanden, en terugvallen.
// Gebruik: bijwerken <werkmap> <adres van de bron>. test/proef.py zet de bestanden op de bron klaar.
#include <fcntl.h>
#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "../source/bestand.h"
#include "../source/bijwerken.h"
#include "../source/keuze.h"
#include "../source/overzicht.h"
#include "../source/starter.h"
#include "../source/steden.h"

static int s_fout = 0;
static char s_sd[300];
static void klopt(bool ok, const char* wat) { printf("%s %s\n", ok ? "goed" : "FOUT", wat); s_fout += !ok; }

// ---- stroomuitval: bij de zoveelste handeling op de kaart houdt alles op ----
static jmp_buf s_uit;
static int s_nog = -1;
static void handeling(void) { if (s_nog == 0) { s_nog = -1; longjmp(s_uit, 1); } if (s_nog > 0) s_nog--; }
// buiten deze twee gaat alles in dit bestand ook langs de teller, maar die staat dan uit
int proef_rename(const char* a, const char* b) {
    handeling();
    if (access(b, F_OK) == 0) return -1;  // op de SD-kaart kan hernoemen over een bestand heen niet
    return renameat(AT_FDCWD, a, AT_FDCWD, b);
}
int proef_remove(const char* a) { handeling(); return unlink(a) && rmdir(a) ? -1 : 0; }

static void pad(char* p, const char* naam) { snprintf(p, 400, "%s/programma/%s", s_sd, naam); }
static void zet32(unsigned char* p, unsigned long long v, int n) { for (int i = 0; i < n; i++) p[i] = (unsigned char)(v >> (8 * i)); }
// een .nro met alleen de kop, wat vulling en een NACP met de versie
static void maak_nro(const char* naam, const char* versie) {
    static unsigned char b[0x1000 + 0x38 + 0x4000 + 64];
    char p[400];
    memset(b, 7, sizeof(b));
    memcpy(b + 0x10, "NRO0", 4); zet32(b + 0x18, 0x1000, 4);
    unsigned char* a = b + 0x1000;
    memset(a, 0, 0x38); memcpy(a, "ASET", 4);
    zet32(a + 0x18, 0x38, 8); zet32(a + 0x20, 0x4000, 8); zet32(a + 0x28, 0x4038, 8); zet32(a + 0x30, 64, 8);
    memset(a + 0x38 + 0x3060, 0, 16); memcpy(a + 0x38 + 0x3060, versie, strlen(versie));
    pad(p, naam); map_voor(p);
    FILE* f = fopen(p, "wb"); fwrite(b, 1, sizeof(b), f); fclose(f);
}
static void leeg(void) { char c[400]; snprintf(c, sizeof(c), "rm -rf '%s/programma'", s_sd); if (system(c)) exit(2); }
static const char* versie_van(const char* naam) { static char v[16]; char p[400]; pad(p, naam); return nro_versie(p, v) ? v : ""; }
static void zet_klaar(const char* versie) {
    char half[400], hex[65];
    starter_klaar_voor(s_sd, half, sizeof(half));
    maak_nro("nieuw.nro.deel", versie);
    bestand_sha256(half, hex);
    if (!starter_zet_klaar(s_sd, versie, hex)) { printf("FOUT klaarzetten van %s\n", versie); s_fout++; }
}
static const char* start(const char* eigen) {
    static char v[16];
    char p[400];
    if (!starter_kies(s_sd, eigen, p, sizeof(p))) return "zelf";
    return nro_versie(p, v) ? v : "KAPOT";
}
static bool is(const char* a, const char* b) { if (strcmp(a, b)) printf("     kreeg %s, verwacht %s\n", a, b); return !strcmp(a, b); }

static void proef_starter(void) {
    char p[400];
    leeg();
    klopt(is(start("2.0.0"), "zelf"), "starter: zonder iets op de kaart gaat het geïnstalleerde programma zelf verder");
    zet_klaar("2.1.0");
    klopt(is(start("2.0.0"), "2.1.0") && !versie_van("nieuw.nro")[0], "starter: een nieuwe versie gaat in bij de volgende start");
    starter_goed(s_sd);
    klopt(is(start("2.0.0"), "2.1.0") && is(start("2.0.0"), "2.1.0") && is(start("2.0.0"), "2.1.0"), "starter: een goede versie blijft");
    zet_klaar("2.2.0");
    klopt(is(start("2.0.0"), "2.2.0") && is(versie_van("vorige.nro"), "2.1.0"), "starter: de vorige blijft als reserve staan");
    klopt(is(start("2.0.0"), "2.2.0") && is(start("2.0.0"), "2.1.0") && starter_slecht(s_sd, "2.2.0"), "starter: twee keer geen beeld, dan terug naar de vorige");
    zet_klaar("2.2.0");
    klopt(is(start("2.0.0"), "2.1.0"), "starter: een versie die niet wilde starten komt niet terug");
    zet_klaar("2.3.0");
    klopt(is(start("2.0.0"), "2.3.0"), "starter: een latere versie weer wel");
    starter_goed(s_sd);
    klopt(is(start("3.0.0"), "zelf") && !versie_van("spel.nro")[0], "starter: is het geïnstalleerde bestand zelf nieuwer, dan ruimt het de oude op");

    leeg(); zet_klaar("2.1.0"); start("2.0.0"); start("2.0.0");
    klopt(is(start("2.0.0"), "zelf"), "starter: zonder vorige valt hij terug op het geïnstalleerde programma");

    leeg(); zet_klaar("2.1.0"); pad(p, "nieuw.nro"); FILE* f = fopen(p, "r+b"); fseek(f, 300, SEEK_SET); fputc(0, f); fclose(f);
    klopt(is(start("2.0.0"), "zelf") && !versie_van("nieuw.nro")[0], "starter: een bestand dat op de kaart beschadigd raakte wordt niet geopend");
    leeg(); zet_klaar("2.1.0"); pad(p, "nieuw.nro"); if (truncate(p, 5000)) exit(2);
    klopt(is(start("2.0.0"), "zelf"), "starter: een afgekapt bestand wordt niet geopend");
    leeg(); zet_klaar("2.1.0"); start("2.0.0"); starter_goed(s_sd); pad(p, "spel.nro"); if (truncate(p, 5000)) exit(2);
    klopt(is(start("2.0.0"), "zelf"), "starter: ook niet als het later kapot gaat");
    maak_nro("nieuw.nro.deel", "2.5.0");
    klopt(!starter_zet_klaar(s_sd, "2.4.0", "x"), "starter: een andere versie dan beloofd wordt geweigerd");

    // stroomuitval bij elke handeling, tijdens het klaarzetten en tijdens het wisselen
    int mis = 0, keer = 0;
    for (int fase = 0; fase < 2; fase++) for (int n = 0; n < 40; n++) {
        leeg();
        zet_klaar("2.1.0"); start("2.0.0"); starter_goed(s_sd);
        if (fase) zet_klaar("2.2.0");
        volatile bool viel = false;
        s_nog = n;
        if (!setjmp(s_uit)) { if (fase) start("2.0.0"); else zet_klaar("2.2.0"); } else viel = true;
        s_nog = -1;
        keer += viel;
        const char* v = start("2.0.0");
        const bool goed = !strcmp(v, "2.2.0") || (!fase && !strcmp(v, "2.1.0"));
        if (!goed) { mis++; printf("     fase %d, handeling %d: %s\n", fase, n, v); }
    }
    printf("     %d keer stroomuitval nagespeeld\n", keer);
    klopt(!mis && keer > 8, "starter: na stroomuitval op elk moment start er een heel programma");
    leeg();
}

static int loop(bool vanzelf) {
    int klaar = 0;
    for (int i = 0, stil = 0; i < 4000; i++) {
        const BijMelding m = bijwerken_stap(vanzelf);
        klaar += m == MELDING_PROGRAMMA;
        stil = !m && net_stand() == NET_VRIJ ? stil + 1 : 0;
        if (stil > 3) return klaar;
        usleep(1000);
    }
    klopt(false, "bijwerken bleef hangen");
    return 0;
}
static void bron(const char* adres, const char* map) {
    char p[400], a[400];
    snprintf(p, sizeof(p), "%s/bron.txt", s_sd);
    snprintf(a, sizeof(a), "%s/%s", adres, map);
    map_voor(p); bestand_schrijf(p, a);
    net_einde();
    if (!net_begin(p)) klopt(false, a);
}
static int zoek(bool zelf, bool vanzelf) { bijwerken_begin(s_sd, zelf); bijwerken_zoek(); return loop(vanzelf); }
static void proef_bijwerken(const char* adres) {
    char p[400];
    bool gelukt;
    net_map(s_sd);
    bron("http://127.0.0.1:1", "");
    klopt(!zoek(true, true) && bijwerken_zocht(&gelukt) && !gelukt && bijwerken_stand() == BIJ_NIETS, "zonder verbinding: niets te doen");
    bron(adres, "bij/");
    klopt(!zoek(true, false) && bijwerken_stand() == BIJ_WACHT && is(bijwerken_versie(), "8.0.0"), "vanzelf uit: wel laten zien, niets ophalen");
    bijwerken_nu();
    klopt(loop(false) == 1 && bijwerken_stand() == BIJ_KLAAR, "op verzoek komt het binnen");
    klopt(is(bijwerken_klaar_programma(), "8.0.0") && is(start(VERSIE), "8.0.0"), "programma staat klaar en start de volgende keer");
    starter_goed(s_sd); zet_klaar("8.0.0");
    klopt(!zoek(true, true) && bijwerken_stand() == BIJ_NIETS, "wat al klaarstaat wordt niet nog eens opgehaald");
    leeg();
    klopt(!zoek(false, true) && bijwerken_stand() == BIJ_NIETS, "kan het programma zich niet vervangen, dan haalt het niets op");
    snprintf(p, sizeof(p), "%s/programma/slecht.txt", s_sd); map_voor(p); bestand_schrijf(p, "8.0.0\n");
    klopt(!zoek(true, true) && bijwerken_stand() == BIJ_NIETS, "een versie die niet wilde starten wordt niet opnieuw opgehaald");
    leeg();
    bron(adres, "fout/");
    klopt(!zoek(true, true) && bijwerken_stand() == BIJ_MIS && bijwerken_fout()[0] && !bijwerken_klaar_programma()[0] && !versie_van("nieuw.nro")[0], "een goed controlegetal dat geen .nro is wordt geweigerd");
    bron(adres, "echt/");
    klopt(zoek(true, true) == 1 && g_overzicht.programma.er && g_overzicht.sphaira.er && strlen(g_overzicht.vast) == 40, "het overzicht van tools/overzicht.py werkt op het toestel");
    leeg();
    #define SOM "\"sha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\""
    klopt(overzicht_lees("{\"formaat\":1,\"programma\":{\"versie\":\"9.0\",\"grootte\":100," SOM ",\"pad\":\"../../../boot.nro\"}}") && !g_overzicht.programma.er, "een pad buiten de map telt niet");
    klopt(overzicht_lees("{\"formaat\":1,\"web\":{\"versie\":\"9.0\",\"grootte\":99000000," SOM ",\"pad\":\"x.json\"}}") && !g_overzicht.web.er, "een onmogelijke grootte telt niet");
    klopt(overzicht_lees("{\"formaat\":1,\"vast\":\"../../andere/repo\"}") && !g_overzicht.vast[0], "de stand van de repository is alleen een commit");
    net_einde();
}
static void proef_keuze(void) {
    char p[400];
    keuze_lees(s_sd);
    g_keuze.vanzelf = false;
    snprintf(g_keuze.stad, sizeof(g_keuze.stad), "ijsselstein");
    keuze_bewaar();
    g_keuze = (Keuze){.stad = "x", .vanzelf = true};
    keuze_lees(s_sd);
    klopt(!g_keuze.vanzelf && !strcmp(g_keuze.stad, "ijsselstein"), "keuzes blijven bewaard");
    snprintf(p, sizeof(p), "%s/keuze.json", s_sd);
    bestand_schrijf(p, "{\"stad\":\"utrecht\",\"spel\":\"politie\",\"spelers\":3,\"echt\":true,\"vanzelf\":true}");
    keuze_lees(s_sd);
    klopt(g_keuze.vanzelf && !strcmp(g_keuze.stad, "utrecht"), "keuzes van een oudere versie tellen nog");
}

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    setvbuf(stdout, NULL, _IOLBF, 0);
    snprintf(s_sd, sizeof(s_sd), "%s/sd3", argv[1]);
    proef_starter();
    proef_bijwerken(argv[2]);
    proef_keuze();
    printf(s_fout ? "%d FOUT\n" : "alles goed\n", s_fout);
    return s_fout != 0;
}
