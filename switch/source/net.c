#include "net.h"
#include <curl/curl.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "sha256.h"

#define LIJST_MAX (256 * 1024)
#define AGENT "openworld-engine-switch"

// Alleen de proeven op een computer mogen ook van een los servertje halen.
#ifdef NET_PROEF
#define PROTOCOLLEN (CURLPROTO_HTTPS | CURLPROTO_HTTP)
#else
#define PROTOCOLLEN CURLPROTO_HTTPS
#endif

static char s_bron[256] = NET_BRON;
static bool s_curl = false;
static pthread_t s_draad;
static atomic_int s_stand = NET_VRIJ;
static atomic_bool s_stop = false;
static atomic_uint s_nu = 0, s_totaal = 0;
static NetTaak s_taak;
static StadInfo s_stad;
static char s_lijst[LIJST_MAX + 1];
static size_t s_lijst_n;
static char s_fout[96];

typedef struct { FILE* f; Sha256 sha; uint32_t n, max; bool schijf; } Vang;

static bool bron_goed(const char* b) {
#ifdef NET_PROEF
    if (!strncmp(b, "http://127.0.0.1", 16)) return true;
#endif
    return !strncmp(b, "https://", 8) && b[8] && b[8] != '/' && !strpbrk(b, " \t\"<>\\?#@");
}
bool net_begin(const char* bron_bestand) {
    s_curl = curl_global_init(CURL_GLOBAL_DEFAULT) == CURLE_OK;
    snprintf(s_bron, sizeof(s_bron), "%s", NET_BRON);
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
        goed = bron_goed(p);
        if (goed) snprintf(s_bron, sizeof(s_bron), "%s%s", p, p[n - 1] == '/' ? "" : "/");
        break;
    }
    fclose(f);
    return goed;
}
const char* net_bron(void) { return s_bron; }

static size_t vang_lijst(char* p, size_t een, size_t n, void* u) {
    (void)een; (void)u;
    if (s_lijst_n + n > LIJST_MAX) return 0;
    memcpy(s_lijst + s_lijst_n, p, n);
    s_lijst_n += n;
    return n;
}
static size_t vang_stad(char* p, size_t een, size_t n, void* u) {
    (void)een;
    Vang* v = u;
    if (n > v->max - v->n) return 0;
    if (fwrite(p, 1, n, v->f) != n) { v->schijf = true; return 0; }
    sha256_voeg(&v->sha, p, n);
    v->n += (uint32_t)n;
    atomic_store(&s_nu, v->n);
    return n;
}
static int kijk(void* u, curl_off_t a, curl_off_t b, curl_off_t c, curl_off_t d) {
    (void)u; (void)a; (void)b; (void)c; (void)d;
    return atomic_load(&s_stop);
}
static void fout(const char* t) { snprintf(s_fout, sizeof(s_fout), "%s", t); }

static bool haal(const char* pad, curl_write_callback vang, void* u) {
    CURL* c = curl_easy_init();
    if (!c) { fout("Het netwerk is niet beschikbaar."); return false; }
    char url[512];
    snprintf(url, sizeof(url), "%s%s", s_bron, pad);
    curl_easy_setopt(c, CURLOPT_URL, url);
    curl_easy_setopt(c, CURLOPT_USERAGENT, AGENT);
    curl_easy_setopt(c, CURLOPT_NOSIGNAL, 1L);
    curl_easy_setopt(c, CURLOPT_FAILONERROR, 1L);
    curl_easy_setopt(c, CURLOPT_FOLLOWLOCATION, 1L);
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
    long code = 0;
    curl_easy_getinfo(c, CURLINFO_RESPONSE_CODE, &code);
    curl_easy_cleanup(c);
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

static NetStand werk_stad(void) {
    char half[320], hex[65];
    if (!steden_klaar_voor(&s_stad, half, sizeof(half))) { fout("De stad heeft geen geldige naam."); return NET_MIS; }
    remove(half);
    Vang v = {.f = fopen(half, "wb"), .max = s_stad.grootte};
    if (!v.f) { fout("De SD-kaart laat zich niet beschrijven."); return NET_MIS; }
    sha256_begin(&v.sha);
    bool ok = haal(s_stad.pad, vang_stad, &v);
    if (fclose(v.f)) v.schijf = true;
    if (v.schijf) { ok = false; fout("Er is geen ruimte meer op de SD-kaart."); }
    if (ok && v.n != s_stad.grootte) { ok = false; fout("Het bestand is niet compleet binnengekomen."); }
    if (ok) {
        sha256_klaar(&v.sha, hex);
        if (strcmp(hex, s_stad.sha256)) { ok = false; fout("Het controlegetal klopt niet. Haal de lijst opnieuw op."); }
    }
    // het laatste moment waarop stoppen nog kan
    if (atomic_load(&s_stop)) { remove(half); return NET_GESTOPT; }
    if (!ok) { remove(half); return NET_MIS; }
    if (!steden_zet(&s_stad)) { fout("Dit is geen goede stad voor dit spel."); return NET_MIS; }
    return NET_KLAAR;
}
static void* werk(void* u) {
    (void)u;
    NetStand uit;
    if (s_taak == TAAK_LIJST) {
        s_lijst_n = 0;
        uit = haal("cities.json", vang_lijst, NULL) ? NET_KLAAR : NET_MIS;
        s_lijst[s_lijst_n] = '\0';
        if (atomic_load(&s_stop)) uit = NET_GESTOPT;
    } else uit = werk_stad();
    atomic_store(&s_stand, uit);
    return NULL;
}
static bool start(NetTaak t, uint32_t totaal) {
    s_taak = t;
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
bool net_haal_stad(const StadInfo* s) {
    if (!s_curl || net_stand() != NET_VRIJ || !s->grootte) return false;
    s_stad = *s;
    return start(TAAK_STAD, s->grootte);
}
void net_stop(void) { atomic_store(&s_stop, true); }
NetStand net_stand(void) { return (NetStand)atomic_load(&s_stand); }
NetTaak net_taak(void) { return s_taak; }
void net_voortgang(uint32_t* nu, uint32_t* totaal) { *nu = atomic_load(&s_nu); *totaal = atomic_load(&s_totaal); }
const char* net_fout(void) { return s_fout; }
const char* net_lijst(void) { return s_lijst; }
void net_weg(void) {
    if (net_stand() == NET_VRIJ) return;
    pthread_join(s_draad, NULL);
    atomic_store(&s_stand, NET_VRIJ);
}
void net_einde(void) {
    net_stop();
    net_weg();
    if (s_curl) curl_global_cleanup();
    s_curl = false;
}
