#include "net.h"
#include <curl/curl.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "aanbod.h"
#include "bestand.h"
#include "sha256.h"
#include "spelgegevens.h"
#include "starter.h"
#include "web.h"

#define LIJST_MAX (256 * 1024)
#define RUIMTE_OVER (4 * 1024 * 1024)
#define AGENT "openworld-engine-switch"

// Alleen de proeven op een computer mogen ook van een los servertje halen.
#ifdef NET_PROEF
#define PROTOCOLLEN (CURLPROTO_HTTPS | CURLPROTO_HTTP)
#else
#define PROTOCOLLEN CURLPROTO_HTTPS
#endif

static char s_bron[256] = NET_BRON, s_release[256] = NET_RELEASE, s_sd[200] = ".";
static bool s_eigen = false;
static bool s_curl = false;
static pthread_t s_draad;
static atomic_int s_stand = NET_VRIJ;
static atomic_bool s_stop = false;
static atomic_uint s_nu = 0, s_totaal = 0;
static NetTaak s_taak;
static StadInfo s_stad;
static Deel s_deel;
static WebVraag s_web;
static uint32_t s_voor = 0;  // bytes van eerdere bestanden in dezelfde taak
static char s_lijst[LIJST_MAX + 1];
static char s_tekst[AANBOD_MAX_BYTES + 1];  // het aanbod en de lijstjes
static StadInfo s_aanbod[MAX_STEDEN];
static int s_n_aanbod = -1;
static Extra s_extras[MAX_EXTRAS];
static int s_n_extras = -1;
static char s_fout[96];
static long s_code;  // antwoord van de server op de laatste vraag

typedef struct { char* p; size_t n, max; } Tekst;
typedef struct { FILE* f; Sha256 sha; uint32_t n, max; bool schijf; } Vang;

bool net_bron_goed(const char* b) {
#ifdef NET_PROEF
    if (!strncmp(b, "http://127.0.0.1", 16)) return true;
#endif
    return !strncmp(b, "https://", 8) && b[8] && b[8] != '/' && !strpbrk(b, " \t\"<>\\?#@");
}
bool net_begin(const char* bron_bestand) {
    s_curl = curl_global_init(CURL_GLOBAL_DEFAULT) == CURLE_OK;
    snprintf(s_bron, sizeof(s_bron), "%s", NET_BRON);
    snprintf(s_release, sizeof(s_release), "%s", NET_RELEASE);
    s_eigen = false;
    FILE* f = bron_bestand ? fopen(bron_bestand, "rb") : NULL;
    if (!f) return true;
    char regel[200];
    bool goed = true;
    while (fgets(regel, sizeof(regel), f)) {
        char* p = regel;
        if (!strncmp(p, "\xEF\xBB\xBF", 3)) p += 3;
        p += strspn(p, " \t\r\n");
        size_t n = strlen(p);
        while (n && strchr(" \t\r\n", p[n - 1])) p[--n] = '\0';
        if (!n || *p == '#') continue;
        // het adres van de lijst zelf mag ook
        if (n > 12 && !strcmp(p + n - 12, "/cities.json")) p[n -= 11] = '\0';
        if (n > 15 && !strcmp(p + n - 15, "/overzicht.json")) p[n -= 14] = '\0';
        goed = net_bron_goed(p);
        if (goed) {
            snprintf(s_bron, sizeof(s_bron), "%s%s", p, p[n - 1] == '/' ? "" : "/");
            snprintf(s_release, sizeof(s_release), "%s", s_bron);
            s_eigen = true;
        }
        break;
    }
    fclose(f);
    return goed;
}
const char* net_bron(void) { return s_bron; }
bool net_eigen_bron(void) { return s_eigen; }
void net_map(const char* sd) { snprintf(s_sd, sizeof(s_sd), "%s", sd); }

static size_t vang_lijst(char* p, size_t een, size_t n, void* u) {
    (void)een;
    Tekst* t = u;
    if (n > t->max - t->n) return 0;
    memcpy(t->p + t->n, p, n);
    t->n += n;
    return n;
}
static size_t vang_bestand(char* p, size_t een, size_t n, void* u) {
    (void)een;
    Vang* v = u;
    if (n > v->max - v->n) return 0;
    if (fwrite(p, 1, n, v->f) != n) { v->schijf = true; return 0; }
    sha256_voeg(&v->sha, p, n);
    v->n += (uint32_t)n;
    atomic_store(&s_nu, s_voor + v->n);
    return n;
}
static int kijk(void* u, curl_off_t a, curl_off_t b, curl_off_t c, curl_off_t d) {
    (void)u; (void)a; (void)b; (void)c; (void)d;
    return atomic_load(&s_stop);
}
static void fout(const char* t) { snprintf(s_fout, sizeof(s_fout), "%s", t); }

static CURL* s_greep;  // alleen van de draad die ophaalt; er loopt er nooit meer dan één
// volg = doorverwijzingen volgen; voor het aanbod en de pakketten niet, anders kom je bij een andere host uit
static bool haal(const char* basis, const char* pad, curl_write_callback vang, void* u, bool volg) {
    // één greep voor alles: de verbinding blijft open, zodat vijftig steden niet vijftig keer opnieuw verbinden
    if (s_greep) curl_easy_reset(s_greep);
    else s_greep = curl_easy_init();
    CURL* c = s_greep;
    if (!c) { fout("Het netwerk is niet beschikbaar."); return false; }
    char url[512];
    snprintf(url, sizeof(url), "%s%s", basis, pad);
    curl_easy_setopt(c, CURLOPT_URL, url);
    curl_easy_setopt(c, CURLOPT_USERAGENT, AGENT);
    curl_easy_setopt(c, CURLOPT_NOSIGNAL, 1L);
    curl_easy_setopt(c, CURLOPT_FAILONERROR, 1L);
    curl_easy_setopt(c, CURLOPT_FOLLOWLOCATION, volg ? 1L : 0L);
    curl_easy_setopt(c, CURLOPT_MAXREDIRS, 5L);
    curl_easy_setopt(c, CURLOPT_CONNECTTIMEOUT, 10L);
    curl_easy_setopt(c, CURLOPT_LOW_SPEED_LIMIT, 100L);
    curl_easy_setopt(c, CURLOPT_LOW_SPEED_TIME, 15L);
    curl_easy_setopt(c, CURLOPT_WRITEFUNCTION, vang);
    curl_easy_setopt(c, CURLOPT_WRITEDATA, u);
    curl_easy_setopt(c, CURLOPT_XFERINFOFUNCTION, kijk);
    curl_easy_setopt(c, CURLOPT_NOPROGRESS, 0L);
    // de getallenvorm: de curl van devkitPro is ouder dan de tekstvorm van deze twee
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wdeprecated-declarations"
    curl_easy_setopt(c, CURLOPT_PROTOCOLS, (long)PROTOCOLLEN);
    curl_easy_setopt(c, CURLOPT_REDIR_PROTOCOLS, (long)PROTOCOLLEN);
#pragma GCC diagnostic pop
    const CURLcode r = curl_easy_perform(c);
    s_code = 0;
    curl_easy_getinfo(c, CURLINFO_RESPONSE_CODE, &s_code);
    const long code = s_code;
    if (r == CURLE_OK && code >= 300) { fout("De bron verwijst ergens anders heen."); return false; }
    if (r == CURLE_OK) return true;
    if (code == 404) { fout("Dit bestand staat niet bij de bron."); return false; }
    if (code >= 400) { snprintf(s_fout, sizeof(s_fout), "De bron gaf een fout (%ld).", code); return false; }
    switch (r) {
        case CURLE_COULDNT_RESOLVE_HOST: case CURLE_COULDNT_CONNECT: fout("Er is geen internetverbinding."); break;
        case CURLE_OPERATION_TIMEDOUT: fout("Het duurde te lang. Probeer het later nog eens."); break;
        case CURLE_PEER_FAILED_VERIFICATION: case CURLE_SSL_CONNECT_ERROR: fout("De beveiligde verbinding lukte niet."); break;
        case CURLE_WRITE_ERROR: fout("Het bestand is groter dan verwacht."); break;
        default: snprintf(s_fout, sizeof(s_fout), "Het ophalen brak af (%d).", (int)r);
    }
    return false;
}

NetStand net_bestand(const char* basis, const char* pad, const char* half, uint32_t grootte, const char* sha256, bool volg) {
    remove(half);
    // er moet meer over blijven dan alleen dit bestand: de oude versie staat er nog naast
    const long long vrij = ruimte_vrij(s_sd);
    if (vrij >= 0 && vrij < (long long)grootte + RUIMTE_OVER) { fout("Er is te weinig ruimte op de SD-kaart."); return NET_MIS; }
    Vang v = {.f = fopen(half, "wb"), .max = grootte};
    if (!v.f) { fout("De SD-kaart laat zich niet beschrijven."); return NET_MIS; }
    setvbuf(v.f, NULL, _IOFBF, 128 * 1024);
    sha256_begin(&v.sha);
    bool ok = haal(basis, pad, vang_bestand, &v, volg);
    if (fflush(v.f)) v.schijf = true;
    fsync(fileno(v.f));
    if (fclose(v.f)) v.schijf = true;
    if (v.schijf) { ok = false; fout("Er is geen ruimte meer op de SD-kaart."); }
    if (ok && v.n != grootte) { ok = false; fout("Het bestand is niet compleet binnengekomen."); }
    if (ok) {
        char hex[65];
        sha256_klaar(&v.sha, hex);
        if (strcmp(hex, sha256)) { ok = false; fout("Het controlegetal klopt niet. Zoek opnieuw naar updates."); }
    }
    // het laatste moment waarop stoppen nog kan
    if (atomic_load(&s_stop)) { remove(half); return NET_GESTOPT; }
    if (!ok) { remove(half); return NET_MIS; }
    return NET_KLAAR;
}
static NetStand werk_stad(void) {
    char half[320];
    if (!steden_klaar_voor(&s_stad, half, sizeof(half))) { fout("De stad heeft geen geldige naam."); return NET_MIS; }
    const bool pakket = s_stad.basis[0] != '\0';
    const NetStand st = net_bestand(pakket ? s_stad.basis : s_bron, s_stad.pad, half, s_stad.grootte, s_stad.sha256, !pakket);
    if (st == NET_KLAAR && !steden_zet(&s_stad)) { fout("Dit is geen goede stad voor dit spel."); return NET_MIS; }
    return st;
}
static NetStand werk_spel(void) {
    char half[320];
    spelgegevens_klaar_voor(s_sd, half, sizeof(half));
    const NetStand st = net_bestand(s_bron, s_deel.pad, half, s_deel.grootte, s_deel.sha256, true);
    if (st == NET_KLAAR && !spelgegevens_zet(s_sd)) { fout("De spelgegevens passen niet bij dit programma."); return NET_MIS; }
    return st;
}
static NetStand werk_programma(void) {
    char half[320];
    starter_klaar_voor(s_sd, half, sizeof(half));
    const NetStand st = net_bestand(s_release, s_deel.pad, half, s_deel.grootte, s_deel.sha256, true);
    if (st == NET_KLAAR && !starter_zet_klaar(s_sd, s_deel.versie, s_deel.sha256)) { fout("Dit is geen goed programma voor dit toestel."); return NET_MIS; }
    return st;
}
bool net_tekst(const char* basis, const char* pad, char* uit, size_t max, bool volg) {
    Tekst t = {uit, 0, max};
    const bool ok = haal(basis, pad, vang_lijst, &t, volg);
    uit[ok ? t.n : 0] = '\0';
    return ok;
}
static bool haal_tekst(const char* basis, const char* pad, size_t max, bool volg) { return net_tekst(basis, pad, s_tekst, max, volg); }
void net_tel(uint32_t voor, uint32_t totaal) { s_voor = voor; atomic_store(&s_nu, voor); atomic_store(&s_totaal, totaal); }
bool net_gestopt(void) { return atomic_load(&s_stop); }
void net_zeg(const char* t) { fout(t); }
// de lijst en wat er alleen voor de Switch gemaakt is staan bij de release, de rest in de repository op dezelfde stand
static NetStand werk_web(void) {
    char bestanden[256], brewser[256];
    if (s_eigen) {
        snprintf(bestanden, sizeof(bestanden), "%.240sgame/", s_bron);
        snprintf(brewser, sizeof(brewser), "%s", s_bron);
    } else {
        snprintf(bestanden, sizeof(bestanden), NET_REPO "%s/game/", g_overzicht.vast[0] ? g_overzicht.vast : "main");
        snprintf(brewser, sizeof(brewser), NET_BREWSER "%s/", s_web.brewser.versie);
    }
    return web_haal(&s_web, s_release, bestanden, brewser, true);
}
// aanbod.json en per stad switch/lijst.json. Een eigen bron mag een eigen aanbod.json hebben.
static void werk_aanbod(void) {
    bool ok = haal_tekst(s_eigen ? s_bron : AANBOD_BRON, "aanbod.json", AANBOD_MAX_BYTES, false);
    int n = ok ? aanbod_lees(s_tekst, s_aanbod, MAX_STEDEN) : -1;
    if (n >= 0) s_n_extras = extras_lees(s_tekst, s_extras, MAX_EXTRAS);
    if (n < 0 && !s_eigen && !atomic_load(&s_stop) && haal_tekst(AANBOD_UITWIJK, "aanbod.json", AANBOD_MAX_BYTES, false))
        if ((n = aanbod_lees(s_tekst, s_aanbod, MAX_STEDEN)) >= 0) s_n_extras = extras_lees(s_tekst, s_extras, MAX_EXTRAS);
    bool stil = false;  // geen antwoord meer: dan niet bij elke stad opnieuw wachten
    for (int i = 0; i < n && !stil && !atomic_load(&s_stop); i++) {
        StadInfo* s = &s_aanbod[i];
        if (!s->basis[0]) continue;
        if (haal_tekst(s->basis, "lijst.json", LIJSTJE_MAX_BYTES, false)) aanbod_lijstje(s_tekst, s);
        else if (s_code == 404) s->sw = SW_NEE;
        else stil = !s_code;
    }
    for (int i = 0; i < s_n_extras && !stil && !atomic_load(&s_stop); i++) {
        if (haal_tekst(s_extras[i].basis, "lijst.json", EXTRA_MAX_BYTES, false)) extras_lijstje(s_tekst, &s_extras[i]);
        else if (s_code == 404) s_extras[i].niet = true;
        else stil = !s_code;
    }
    s_n_aanbod = n;
}
static NetStand werk_lijst(void) {
    Tekst t = {s_lijst, 0, LIJST_MAX};
    s_n_aanbod = s_n_extras = -1;
    bool ok = haal(s_release, "overzicht.json", vang_lijst, &t, true);
    if (!ok && s_code >= 400) {
        t.n = 0;
        ok = haal(s_bron, "cities.json", vang_lijst, &t, true);
    }
    s_lijst[ok ? t.n : 0] = '\0';
    char mis[sizeof(s_fout)];
    memcpy(mis, s_fout, sizeof(mis));
    if (!atomic_load(&s_stop)) werk_aanbod();
    memcpy(s_fout, mis, sizeof(mis));
    return atomic_load(&s_stop) ? NET_GESTOPT : ok || s_n_aanbod >= 0 ? NET_KLAAR : NET_MIS;
}
static void* werk(void* u) {
    (void)u;
    const NetStand uit = s_taak == TAAK_LIJST ? werk_lijst() : s_taak == TAAK_STAD ? werk_stad() : s_taak == TAAK_SPEL ? werk_spel() : s_taak == TAAK_WEB ? werk_web() : werk_programma();
    atomic_store(&s_stand, uit);
    return NULL;
}
static bool start(NetTaak t, uint32_t totaal) {
    s_taak = t;
    s_voor = 0;
    s_fout[0] = '\0';
    atomic_store(&s_stop, false);
    atomic_store(&s_nu, 0);
    atomic_store(&s_totaal, totaal);
    atomic_store(&s_stand, NET_BEZIG);
    pthread_attr_t a;
    pthread_attr_init(&a);
    pthread_attr_setstacksize(&a, 512 * 1024);
    const bool ok = pthread_create(&s_draad, &a, werk, NULL) == 0;
    pthread_attr_destroy(&a);
    if (!ok) atomic_store(&s_stand, NET_VRIJ);
    return ok;
}
bool net_haal_lijst(void) { return s_curl && net_stand() == NET_VRIJ && start(TAAK_LIJST, 0); }
// alles hoort bij dezelfde stand van de repository, ook als er intussen iets nieuws bij komt
static void zet_stand(void) {
    if (!s_eigen) snprintf(s_bron, sizeof(s_bron), NET_REPO "%s/switch/", g_overzicht.vast[0] ? g_overzicht.vast : "main");
}
bool net_haal_stad(const StadInfo* s) {
    if (!s_curl || net_stand() != NET_VRIJ || !s->grootte) return false;
    zet_stand();
    s_stad = *s;
    return start(TAAK_STAD, s->grootte);
}
bool net_haal_web(const WebVraag* v) {
    if (!s_curl || net_stand() != NET_VRIJ || web_leeg(v)) return false;
    s_web = *v;
    zet_stand();
    return start(TAAK_WEB, 0);
}
bool net_haal_deel(NetTaak taak, const Deel* d) {
    if (!s_curl || net_stand() != NET_VRIJ || !d->er || (taak != TAAK_SPEL && taak != TAAK_PROGRAMMA)) return false;
    s_deel = *d;
    zet_stand();
    return start(taak, d->grootte);
}
void net_stop(void) { atomic_store(&s_stop, true); }
NetStand net_stand(void) { return (NetStand)atomic_load(&s_stand); }
NetTaak net_taak(void) { return s_taak; }
void net_voortgang(uint32_t* nu, uint32_t* totaal) { *nu = atomic_load(&s_nu); *totaal = atomic_load(&s_totaal); }
const char* net_fout(void) { return s_fout; }
const char* net_lijst(void) { return s_lijst; }
int net_aanbod(const StadInfo** uit) { *uit = s_aanbod; return s_n_aanbod; }
int net_extras(const Extra** uit) { *uit = s_extras; return s_n_extras; }
void net_weg(void) {
    if (net_stand() == NET_VRIJ) return;
    pthread_join(s_draad, NULL);
    atomic_store(&s_stand, NET_VRIJ);
}
void net_einde(void) {
    net_stop();
    net_weg();
    if (s_greep) curl_easy_cleanup(s_greep);
    s_greep = NULL;
    if (s_curl) curl_global_cleanup();
    s_curl = false;
}
