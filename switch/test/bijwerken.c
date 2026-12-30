// Proeft de starter en het bijwerken: nieuwe versies, stroomuitval, kapotte bestanden, terugvallen en de spelgegevens.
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
#include "../source/spelgegevens.h"
#include "../source/starter.h"
#include "../source/steden.h"

static int s_fout = 0;
static char s_sd[300], s_rom[300];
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
    pad(p, "spel.nro");
    klopt(nro_romfs(p) == 0x1000 + 0x4038 && nro_romfs("/bestaat/niet") == -1, "starter: waar de romfs van een oud programma begint");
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

static void loop(bool vanzelf, int* meldingen) {
    for (int i = 0, stil = 0; i < 4000; i++) {
        const BijMelding m = bijwerken_stap(vanzelf);
        if (m == MELDING_SPEL) spelgegevens_begin(s_sd, s_rom);
        if (m == MELDING_STAD) steden_zoek();
        if (m) meldingen[m]++;
        stil = !m && net_stand() == NET_VRIJ ? stil + 1 : 0;
        if (stil > 3) return;
        usleep(1000);
    }
    klopt(false, "bijwerken bleef hangen");
}
static const BijDeel* deel(NetTaak t) { for (int i = 0; i < bijwerken_aantal(); i++) if (bijwerken_deel(i)->taak == t) return bijwerken_deel(i); return NULL; }
static void bron(const char* adres) {
    char p[400];
    snprintf(p, sizeof(p), "%s/bron.txt", s_sd);
    map_voor(p); bestand_schrijf(p, adres);
    net_einde();
    if (!net_begin(p)) klopt(false, adres);
}
static void proef_bijwerken(const char* adres) {
    char a[400], p[400];
    int m[5] = {0};
    net_map(s_sd);
    steden_begin(s_sd, s_rom); spelgegevens_begin(s_sd, s_rom); keuze_lees(s_sd);
    klopt(g_sg.n_spellen >= 3 && banen_van("nieuwegein", (int[SG_BANEN_LIJST]){0}) >= 1 && !g_sg_van_kaart, "spelgegevens uit het programma");

    bron("http://127.0.0.1:1/"); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    bool gelukt;
    klopt(bijwerken_zocht(&gelukt) && !gelukt && !bijwerken_aantal(), "zonder verbinding: niets te doen en geen foutscherm");

    snprintf(a, sizeof(a), "%s/bij/", adres); bron(a);
    memset(m, 0, sizeof(m)); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(false, m);
    klopt(bijwerken_aantal() == 3 && deel(TAAK_SPEL) && deel(TAAK_STAD) && deel(TAAK_PROGRAMMA) && deel(TAAK_SPEL)->stand == BIJ_WACHT, "vanzelf uit: wel laten zien, niets ophalen");
    bijwerken_antwoord(true); loop(false, m);
    klopt(m[MELDING_SPEL] == 1 && m[MELDING_STAD] == 1 && m[MELDING_PROGRAMMA] == 1, "op verzoek komt alles binnen");
    klopt(g_sg_van_kaart && !strcmp(g_sg.versie, "9.0.0"), "nieuwe spelgegevens zijn meteen in gebruik");
    klopt(g_steden[steden_index("nieuwegein")].plek == PLEK_SD, "stad uit het programma krijgt een nieuwere versie op de kaart");
    klopt(is(bijwerken_klaar_programma(), "8.0.0") && is(start(VERSIE), "8.0.0"), "programma staat klaar en start de volgende keer");
    memset(m, 0, sizeof(m)); bijwerken_begin(s_sd, true); starter_goed(s_sd); zet_klaar("8.0.0"); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    klopt(!bijwerken_aantal(), "daarna is alles bij en wordt er niets nog eens opgehaald");
    leeg(); bijwerken_begin(s_sd, false); bijwerken_zoek(); loop(true, m);
    klopt(!deel(TAAK_PROGRAMMA), "als losse tegel geen update van het programma");
    maak_nro("spel.nro", "8.0.0"); snprintf(p, sizeof(p), "%s/programma/slecht.txt", s_sd); bestand_schrijf(p, "8.0.0\n");
    bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    klopt(!deel(TAAK_PROGRAMMA), "een versie die niet wilde starten wordt niet opnieuw opgehaald");
    leeg();

    // oude spelgegevens op de kaart verliezen van een nieuwer programma; kapotte ook
    snprintf(p, sizeof(p), "%s/spel/spel.json", s_sd);
    bestand_schrijf(p, "{\"formaat\":1,\"versie\":\"9.9.9\",\"spellen\":["); spelgegevens_begin(s_sd, s_rom);
    klopt(!g_sg_van_kaart && g_sg.n_spellen >= 3, "kapotte spelgegevens op de kaart: dan die uit het programma");
    bestand_schrijf(p, "{\"formaat\":2,\"versie\":\"9.9.9\"}"); spelgegevens_begin(s_sd, s_rom);
    klopt(!g_sg_van_kaart, "spelgegevens voor een later programma tellen niet");
    remove(p); spelgegevens_begin(s_sd, s_rom);

    snprintf(a, sizeof(a), "%s/groot/", adres); bron(a);
    memset(m, 0, sizeof(m)); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    klopt(bijwerken_vraagt() && !m[MELDING_PROGRAMMA] && deel(TAAK_PROGRAMMA)->stand == BIJ_WACHT, "grote update: eerst vragen");
    bijwerken_antwoord(false); loop(true, m);
    klopt(!bijwerken_vraagt() && deel(TAAK_PROGRAMMA)->stand == BIJ_WACHT, "nee is nee");

    snprintf(a, sizeof(a), "%s/fout/", adres); bron(a);
    memset(m, 0, sizeof(m)); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    klopt(deel(TAAK_PROGRAMMA) && deel(TAAK_PROGRAMMA)->stand == BIJ_MIS && !bijwerken_klaar_programma()[0] && !versie_van("nieuw.nro")[0], "programma met een goed controlegetal dat geen .nro is wordt geweigerd");
    klopt(deel(TAAK_SPEL) && deel(TAAK_SPEL)->stand == BIJ_MIS && !g_sg_van_kaart && bestand_maat(p) < 0, "spelgegevens met een verkeerd controlegetal ook");

    remove(p); spelgegevens_begin(s_sd, s_rom); steden_zoek();
    snprintf(a, sizeof(a), "%s/echt/", adres); bron(a);
    memset(m, 0, sizeof(m)); bijwerken_begin(s_sd, true); bijwerken_zoek(); loop(true, m);
    klopt(g_overzicht.programma.er && g_overzicht.spel.er && strlen(g_overzicht.vast) == 40 && m[MELDING_PROGRAMMA] == 1 && !deel(TAAK_SPEL), "het overzicht van tools/overzicht.py werkt op het toestel");
    leeg();

    klopt(overzicht_lees("{\"formaat\":1,\"steden\":[],\"programma\":{\"versie\":\"9.0\",\"grootte\":100,\"sha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\",\"pad\":\"../../../boot.nro\"}}") == 0 && !g_overzicht.programma.er, "een pad buiten de map telt niet");
    klopt(overzicht_lees("{\"formaat\":1,\"steden\":[],\"spel\":{\"versie\":\"9.0\",\"grootte\":99000000,\"sha256\":\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\",\"pad\":\"spel.json\"}}") == 0 && !g_overzicht.spel.er, "een onmogelijke grootte telt niet");
    klopt(overzicht_lees("{\"formaat\":1,\"vast\":\"../../andere/repo\",\"steden\":[]}") == 0 && !g_overzicht.vast[0], "de stand van de repository is alleen een commit");
    net_einde();
}
static void proef_keuze(void) {
    g_keuze.spelers = 3; g_keuze.vanzelf = false; g_keuze.trillen = false; g_keuze.baan = 2;
    snprintf(g_keuze.stad, sizeof(g_keuze.stad), "ijsselstein"); snprintf(g_keuze.spel_id, sizeof(g_keuze.spel_id), "politie");
    keuze_bewaar();
    g_keuze = (Keuze){"x", "", 0, 0, 1, true, true, false};
    keuze_lees(s_sd);
    klopt(g_keuze.spelers == 3 && !g_keuze.vanzelf && !g_keuze.trillen && g_keuze.baan == 2 && !strcmp(g_keuze.stad, "ijsselstein") && g_sg.spellen[g_keuze.spel].soort == MODE_POLICE, "keuzes blijven bewaard");
}

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    setvbuf(stdout, NULL, _IOLBF, 0);
    snprintf(s_sd, sizeof(s_sd), "%s/sd3", argv[1]);
    snprintf(s_rom, sizeof(s_rom), "%s/rom", argv[1]);
    proef_starter();
    proef_bijwerken(argv[2]);
    proef_keuze();
    printf(s_fout ? "%d FOUT\n" : "alles goed\n", s_fout);
    return s_fout != 0;
}
