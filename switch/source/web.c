#include "web.h"
#include <ctype.h>
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "aanbod.h"
#include "bestand.h"
#include "json.h"
#include "sha256.h"

#define PAD 330
#define APP "brewser/apps/com.jwh.openworld"
#define LIJST_SPEL "web-lijst.json"
#define LIJST_PAK "pack.json"

static char s_kaart[96] = ".";

void web_begin(const char* kaart) { snprintf(s_kaart, sizeof(s_kaart), "%s", kaart); }
static void app_pad(const char* naam, char uit[PAD]) { snprintf(uit, PAD, "%s/" APP "/%.120s", s_kaart, naam); }
// de map van het spel (id "") of van een pakket, zonder streep erachter
void web_eigen_map(const char* id, char uit[PAD]) { snprintf(uit, PAD, "%s/opencity/eigen/%.31s", s_kaart, id); }
static void map_van(const char* id, bool eigen, char uit[PAD]) {
    if (eigen) web_eigen_map(id, uit);
    else if (id[0]) snprintf(uit, PAD, "%s/" APP "/steden/%.31s", s_kaart, id);
    else snprintf(uit, PAD, "%s/" APP, s_kaart);
}
static const char* lijst_naam(const char* id) { return id[0] ? LIJST_PAK : LIJST_SPEL; }
bool web_brewser(char pad[320]) {
    snprintf(pad, 320, "%s/brewser.nro", s_kaart);
    return bestand_maat(pad) > 1000000;
}
// een nagekeken lijst van de kaart, of NULL; de aanroeper geeft hem weer vrij
static char* lees_lijst(const char* id, bool eigen) {
    char m[PAD], p[PAD + 20];
    map_van(id, eigen, m);
    snprintf(p, sizeof(p), "%s/%s", m, lijst_naam(id));
    const long n = bestand_maat(p);
    if (n < 2 || n > (long)WEB_LIJST_MAX) return NULL;
    char* t = malloc((size_t)n + 1);
    if (t && (!bestand_lees(p, t, (size_t)n + 1) || !json_goed(t))) { free(t); t = NULL; }
    return t;
}
bool web_versie(const char* id, char uit[16]) {
    char* t = lees_lijst(id, false);
    const bool ok = t && json_tekst(json_veld(t, "versie"), uit, 16) && versie_goed(uit);
    free(t);
    if (!ok) uit[0] = '\0';
    return ok;
}
static WebPak s_pak[MAX_STEDEN + MAX_EXTRAS];
static WebPak s_eigen[MAX_STEDEN];
static int s_n_pak = -1, s_n_eigen = -1;
void web_vergeet(void) { s_n_pak = s_n_eigen = -1; }
static int lees_map(const char* p, bool eigen, WebPak* L, int max) {
    int n = 0;
    DIR* d = opendir(p);
    if (!d) return 0;
    for (struct dirent* b; (b = readdir(d)) != NULL && n < max;) {
        if (!steden_id_goed(b->d_name)) continue;
        WebPak* w = &L[n];
        memset(w, 0, sizeof(*w));
        snprintf(w->id, sizeof(w->id), "%.31s", b->d_name);
        char* t = lees_lijst(w->id, eigen);
        if (!t) continue;
        const char* land = json_veld(t, "land");
        if (json_tekst(json_veld(t, "versie"), w->versie, sizeof(w->versie)) && versie_goed(w->versie) && json_tekst(json_veld(t, "soort"), w->soort, sizeof(w->soort))) {
            if (!aanbod_tekst(json_veld(t, "naam"), w->naam, sizeof(w->naam)) || !w->naam[0]) snprintf(w->naam, sizeof(w->naam), "%s", w->id);
            if (!aanbod_tekst(json_veld(t, "regio"), w->regio, sizeof(w->regio)) || !w->regio[0]) aanbod_tekst(land, w->regio, sizeof(w->regio));
            n++;
        }
        free(t);
    }
    closedir(d);
    return n;
}
int web_pakketten(const WebPak** uit) {
    char p[PAD];
    app_pad("steden", p);
    if (s_n_pak < 0) s_n_pak = lees_map(p, false, s_pak, MAX_STEDEN + MAX_EXTRAS);
    *uit = s_pak;
    return s_n_pak;
}
int web_eigen(const WebPak** uit) {
    char p[PAD];
    snprintf(p, sizeof(p), "%s/opencity/eigen", s_kaart);
    if (s_n_eigen < 0) s_n_eigen = lees_map(p, true, s_eigen, MAX_STEDEN);
    *uit = s_eigen;
    return s_n_eigen;
}

// ---- wat is er nodig ----
// van de map switch/ in een pakket naar het pakket zelf
static bool pak_basis(const char* sw, char* uit, size_t maat) {
    const size_t n = strlen(sw);
    if (n < 8 || strcmp(sw + n - 7, "switch/") || n - 7 >= maat) return false;
    memcpy(uit, sw, n - 7);
    uit[n - 7] = '\0';
    return true;
}
static bool pak_erbij(WebVraag* v, const char* id, const char* naam, const char* basis, const char* daar, bool nieuwer) {
    char hier[16];
    const bool er = web_versie(id, hier);
    if (er && !(nieuwer && daar[0] && versie_vergelijk(daar, hier) > 0)) return true;
    if (v->n > MAX_EXTRAS) return er;
    if (!pak_basis(basis, v->pak[v->n].basis, sizeof(v->pak[0].basis))) return er;
    snprintf(v->pak[v->n].id, sizeof(v->pak[0].id), "%s", id);
    snprintf(v->pak[v->n].naam, sizeof(v->pak[0].naam), "%s", naam);
    v->n++;
    return true;
}
// Een stad voor ons eigen programma: één pakket, en verder niets.
static bool eigen_erbij(WebVraag* v, const Stad* s, bool nieuwer) {
    if (s->hier[0] && !(nieuwer && steden_nieuwer(s))) return true;
    if (v->n > MAX_EXTRAS || !s->daar[0] || !aanbod_eigen_basis(s->basis, s->daar, v->pak[v->n].basis, sizeof(v->pak[0].basis))) return s->hier[0];
    snprintf(v->pak[v->n].id, sizeof(v->pak[0].id), "%s", s->id);
    snprintf(v->pak[v->n].naam, sizeof(v->pak[0].naam), "%s", s->naam);
    v->pak[v->n++].eigen = true;
    return true;
}
bool web_nodig(const Stad* stad, bool nieuwer, WebVraag* v, const char** uitleg) {
    char p[320], hier[16];
    memset(v, 0, sizeof(*v));
    *uitleg = "Hiervoor is een keer internet nodig. Zoek opnieuw als er verbinding is.";
    if (stad->eigen) return eigen_erbij(v, stad, nieuwer);
    if (!web_brewser(p)) {
        if (!g_overzicht.brewser.er) return false;
        v->brewser = g_overzicht.brewser;
    }
    const bool er = web_versie("", hier);
    const Deel* w = &g_overzicht.web;
    if (w->er && overzicht_past(w->vraagt) && (!er || (nieuwer && versie_vergelijk(w->versie, hier) > 0))) v->spel = *w;
    else if (!er) return false;
    if (!pak_erbij(v, stad->id, stad->naam, stad->basis, stad->daar, nieuwer)) return false;
    // het land van de stad en wat er aan staat; lukt dat niet, dan speelt het zonder
    const Extra* land = extras_land(stad->regio);
    if (land) pak_erbij(v, land->id, land->naam, land->basis, land->daar, nieuwer);
    for (int i = 0; i < g_n_extras; i++) {
        const Extra* e = &g_extras[i];
        if (!e->land && e->aan) pak_erbij(v, e->id, e->naam, e->basis, e->daar, nieuwer);
    }
    return true;
}
int web_nieuwer(WebVraag* v) {
    char hier[16];
    memset(v, 0, sizeof(*v));
    const Deel* w = &g_overzicht.web;
    if (web_versie("", hier) && w->er && overzicht_past(w->vraagt) && versie_vergelijk(w->versie, hier) > 0) v->spel = *w;
    for (int i = 0; i < g_n_steden && v->n <= MAX_EXTRAS; i++) {
        const Stad* s = &g_steden[i];
        if (s->hier[0]) { if (s->eigen) eigen_erbij(v, s, true); else pak_erbij(v, s->id, s->naam, s->basis, s->daar, true); }
    }
    for (int i = 0; i < g_n_extras && v->n <= MAX_EXTRAS; i++) {
        const Extra* e = &g_extras[i];
        if (e->hier[0]) pak_erbij(v, e->id, e->naam, e->basis, e->daar, true);
    }
    return v->n + v->spel.er;
}
bool web_los(const char* id, const char* naam, const char* basis, WebVraag* v) {
    memset(v, 0, sizeof(*v));
    if (!pak_basis(basis, v->pak[0].basis, sizeof(v->pak[0].basis))) return false;
    snprintf(v->pak[0].id, sizeof(v->pak[0].id), "%s", id);
    snprintf(v->pak[0].naam, sizeof(v->pak[0].naam), "%s", naam);
    v->n = 1;
    return true;
}
bool web_leeg(const WebVraag* v) { return !v->n && !v->spel.er && !v->brewser.er; }

// ---- ophalen ----
typedef struct { char pad[160], los[64], hash[65]; uint32_t grootte; } Regel;
typedef struct { char id[32]; char* json; Regel* r; int n; uint32_t samen; const char *basis, *los; bool volg, eigen; } Lijst;

static void vrij(Lijst* l) { free(l->json); free(l->r); l->json = NULL; l->r = NULL; }
static bool lees_regels(Lijst* l) {
    const char* b = json_veld(l->json, "bestanden");
    int max = 0;
    for (const char* o = json_eerste(b); o; o = json_volgende(o)) max++;
    if (!max || max > 6000 || !(l->r = calloc((size_t)max, sizeof(Regel)))) return false;
    for (const char* o = json_eerste(b); o; o = json_volgende(o)) {
        Regel* r = &l->r[l->n];
        const long long g = json_getal(json_veld(o, "grootte"));
        if (!json_tekst(json_veld(o, "pad"), r->pad, sizeof(r->pad)) || !pad_goed(r->pad)) return false;
        // de lijsten zelf en wat dit programma ernaast zet zijn geen bestanden uit een pakket
        if (!strcmp(r->pad, lijst_naam(l->id)) || !strcmp(r->pad, "bron.txt") || (!l->id[0] && !strncmp(r->pad, "steden/", 7) && strchr(r->pad + 7, '/'))) return false;
        if (!json_tekst(json_veld(o, "hash"), r->hash, sizeof(r->hash)) || !sha_goed(r->hash) || g < 0 || g > WEB_BESTAND_MAX) return false;
        if (json_tekst(json_veld(o, "los"), r->los, sizeof(r->los)) && (!pad_goed(r->los) || strchr(r->los, '/'))) return false;
        r->grootte = (uint32_t)g;
        if (l->samen + (uint64_t)g > 1500u * 1000 * 1000) return false;
        l->samen += r->grootte;
        l->n++;
    }
    return true;
}
static bool haal_lijst(Lijst* l, const char* basis, const char* naam, const char* sha256, uint32_t grootte) {
    l->json = malloc(WEB_LIJST_MAX + 1);
    if (!l->json) { net_zeg("Er is te weinig geheugen."); return false; }
    if (!net_tekst(basis, naam, l->json, WEB_LIJST_MAX, l->volg)) return false;
    if (sha256) {
        char hex[65];
        Sha256 s;
        sha256_begin(&s);
        sha256_voeg(&s, l->json, strlen(l->json));
        sha256_klaar(&s, hex);
        if (strlen(l->json) != grootte || strcmp(hex, sha256)) { net_zeg("Het controlegetal klopt niet. Zoek opnieuw naar updates."); return false; }
    }
    char id[32], v[16];
    const bool ok = json_goed(l->json) && json_tekst(json_veld(l->json, "id"), id, sizeof(id)) && !strcmp(id, l->id[0] ? l->id : "webspel") &&
                    json_tekst(json_veld(l->json, "versie"), v, sizeof(v)) && versie_goed(v) && lees_regels(l);
    if (!ok) net_zeg("Dit pakket is niet te lezen.");
    return ok;
}
static bool staat_goed(const char* pad, const Regel* r) {
    char hex[65];
    return bestand_maat(pad) == (long)r->grootte && bestand_sha256(pad, hex) && !strcmp(hex, r->hash);
}
static void wis_map(const char* pad, int diep) {
    DIR* d = diep < 12 ? opendir(pad) : NULL;
    if (!d) return;
    for (struct dirent* b; (b = readdir(d)) != NULL;) {
        char p[PAD];
        struct stat st;
        if (!strcmp(b->d_name, ".") || !strcmp(b->d_name, "..") || (size_t)snprintf(p, sizeof(p), "%s/%s", pad, b->d_name) >= sizeof(p)) continue;
        if (!stat(p, &st) && S_ISDIR(st.st_mode)) wis_map(p, diep + 1); else remove(p);
    }
    closedir(d);
    rmdir(pad);
}
bool web_verwijder(const char* id, bool eigen) {
    char m[PAD], p[PAD + 20];
    if (!steden_id_goed(id)) return false;
    map_van(id, eigen, m);
    // zonder lijst telt het pakket niet meer, ook als het wissen halverwege stopt
    snprintf(p, sizeof(p), "%s/" LIJST_PAK, m);
    remove(p);
    wis_map(m, 0);
    web_vergeet();
    return bestand_maat(p) < 0;
}
static int op_pad(const void* a, const void* b) { return strcmp(((const Regel*)a)->pad, ((const Regel*)b)->pad); }
// Alles wat nieuw is komt eerst in <map>/nieuw~ te staan. Pas als het compleet is gaat het op zijn plek, met de lijst als laatste: zonder lijst telt
// een map niet. Valt de stroom ertussen uit, dan staat elk bestand op een van de twee plekken en gaat het de volgende keer verder waar het was.
static NetStand haal_bestanden(Lijst* l, uint32_t* voor, uint32_t totaal) {
    char m[PAD], doel[PAD * 2], half[PAD * 2], deel[PAD * 2 + 8];
    map_van(l->id, l->eigen, m);
    for (int i = 0; i < l->n; i++) {
        const Regel* r = &l->r[i];
        if (net_gestopt()) return NET_GESTOPT;
        net_tel(*voor, totaal);
        snprintf(doel, sizeof(doel), "%s/%s", m, r->pad);
        snprintf(half, sizeof(half), "%s/nieuw~/%s", m, r->pad);
        if (strlen(half) + 6 > PAD) { net_zeg("Een bestandsnaam in dit pakket is te lang."); return NET_MIS; }
        if (!staat_goed(doel, r) && !staat_goed(half, r)) {
            snprintf(deel, sizeof(deel), "%s.deel", half);
            map_voor(deel);
            NetStand st = NET_MIS;
            // duizend bestanden achter elkaar: een hapering in de verbinding mag niet meteen het einde zijn
            for (int keer = 0; keer < 3 && st == NET_MIS && !net_gestopt(); keer++) st = net_bestand(r->los[0] ? l->los : l->basis, r->los[0] ? r->los : r->pad, deel, r->grootte, r->hash, r->los[0] || l->volg);
            if (st != NET_KLAAR) return st;
            remove(half);
            if (rename(deel, half)) { net_zeg("De SD-kaart laat zich niet beschrijven."); return NET_MIS; }
        }
        *voor += r->grootte;
    }
    // vanaf hier niet meer stoppen
    char* oud = lees_lijst(l->id, l->eigen);
    snprintf(doel, sizeof(doel), "%s/%s", m, lijst_naam(l->id));
    remove(doel);
    for (int i = 0; i < l->n; i++) {
        snprintf(half, sizeof(half), "%s/nieuw~/%s", m, l->r[i].pad);
        if (bestand_maat(half) < 0) continue;
        snprintf(doel, sizeof(doel), "%s/%s", m, l->r[i].pad);
        map_voor(doel);
        remove(doel);
        if (rename(half, doel)) { free(oud); net_zeg("De SD-kaart laat zich niet beschrijven."); return NET_MIS; }
    }
    snprintf(half, sizeof(half), "%s/nieuw~", m);
    wis_map(half, 0);
    // wat er in de vorige versie zat en nu niet meer
    qsort(l->r, (size_t)l->n, sizeof(Regel), op_pad);
    for (const char* o = json_eerste(json_veld(oud ? oud : "{}", "bestanden")); o; o = json_volgende(o)) {
        Regel z;
        if (!json_tekst(json_veld(o, "pad"), z.pad, sizeof(z.pad)) || !pad_goed(z.pad) || bsearch(&z, l->r, (size_t)l->n, sizeof(Regel), op_pad)) continue;
        snprintf(doel, sizeof(doel), "%s/%s", m, z.pad);
        remove(doel);
    }
    free(oud);
    bool ok = true;
    if (l->id[0]) {
        snprintf(doel, sizeof(doel), "%s/bron.txt", m);
        ok = bestand_schrijf(doel, l->basis);
    }
    snprintf(doel, sizeof(doel), "%s/%s", m, lijst_naam(l->id));
    if (ok && bestand_schrijf(doel, l->json)) return NET_KLAAR;
    net_zeg("De SD-kaart laat zich niet beschrijven.");
    return NET_MIS;
}
NetStand web_haal(const WebVraag* v, const char* web_basis, const char* bestand_basis, const char* brewser_basis, bool volg) {
    static Lijst L[MAX_EXTRAS + 2];
    int n = 0;
    uint32_t totaal = v->brewser.er ? v->brewser.grootte : 0, voor = 0;
    NetStand st = NET_KLAAR;
    memset(L, 0, sizeof(L));
    // eerst alle lijsten: dan is bekend hoeveel het samen is
    if (v->spel.er) {
        L[n] = (Lijst){.basis = bestand_basis, .los = web_basis, .volg = volg};
        if (!haal_lijst(&L[n++], web_basis, v->spel.pad, v->spel.sha256, v->spel.grootte)) st = NET_MIS;
    }
    for (int i = 0; i < v->n && st == NET_KLAAR; i++) {
        L[n] = (Lijst){.basis = v->pak[i].basis, .volg = v->pak[i].eigen, .eigen = v->pak[i].eigen};
        snprintf(L[n].id, sizeof(L[n].id), "%s", v->pak[i].id);
        if (!haal_lijst(&L[n++], v->pak[i].basis, LIJST_PAK, NULL, 0)) st = NET_MIS;
    }
    for (int i = 0; i < n; i++) totaal += L[i].samen;
    for (int i = 0; i < n && st == NET_KLAAR; i++) st = haal_bestanden(&L[i], &voor, totaal);
    for (int i = 0; i < n; i++) vrij(&L[i]);
    if (st == NET_KLAAR && v->brewser.er) {
        char p[320], half[330];
        web_brewser(p);
        snprintf(half, sizeof(half), "%s.deel", p);
        net_tel(voor, totaal);
        st = net_bestand(brewser_basis, v->brewser.pad, half, v->brewser.grootte, v->brewser.sha256, true);
        if (st == NET_KLAAR && !bestand_wissel(half, p)) { net_zeg("De SD-kaart laat zich niet beschrijven."); st = NET_MIS; }
    }
    return net_gestopt() && st != NET_KLAAR ? NET_GESTOPT : st;
}

// ---- openen ----
// de vraag in het adres: alleen gewone tekens, want hij gaat ongewijzigd in een json-tekst
static bool zoek_goed(const char* z) {
    if (z[0] && z[0] != '?') return false;
    for (const char* c = z; *c; c++) if (!isalnum((unsigned char)*c) && !strchr("?&=._,%:/+-~", *c)) return false;
    return strlen(z) < WEB_ZOEK_MAX;
}
bool web_zet_start(const char* stad, const char* zoek, const char* terug) {
    char p[PAD], v[16], t[WEB_ZOEK_MAX + 700 + (MAX_EXTRAS + MAX_STEDEN) * 36];
    if (!steden_id_goed(stad) || strpbrk(terug, "\"\\\n")) return false;
    size_t n = (size_t)snprintf(t, sizeof(t), "{\"stad\":\"%s\",\"zoek\":\"%s\",\"terug\":\"%.500s\",\"pakketten\":[\"%s\"", stad, zoek_goed(zoek) ? zoek : "", terug, stad);
    // alle landen en steden die er staan, en de uitbreidingen die aan staan
    for (int i = 0; i < g_n_extras; i++)
        if ((g_extras[i].land || g_extras[i].aan) && web_versie(g_extras[i].id, v)) n += (size_t)snprintf(t + n, sizeof(t) - n, ",\"%s\"", g_extras[i].id);
    for (int i = 0; i < g_n_steden; i++)
        if (strcmp(g_steden[i].id, stad) && web_versie(g_steden[i].id, v)) n += (size_t)snprintf(t + n, sizeof(t) - n, ",\"%s\"", g_steden[i].id);
    snprintf(t + n, sizeof(t) - n, "]}\n");
    app_pad("start.json", p);
    return bestand_schrijf(p, t);
}
bool web_wens(char stad[32], char zoek[WEB_ZOEK_MAX]) {
    char p[PAD], t[1200];
    app_pad("wens.json", p);
    const bool er = bestand_maat(p) >= 0, ok = er && bestand_lees(p, t, sizeof(t)) && json_goed(t);
    if (er) remove(p);  // hoe dan ook: een wens die niet werkt mag niet elke start terugkomen
    if (!ok || !json_tekst(json_veld(t, "stad"), stad, 32) || !steden_id_goed(stad)) return false;
    if (!json_tekst(json_veld(t, "zoek"), zoek, WEB_ZOEK_MAX) || !zoek_goed(zoek)) zoek[0] = '\0';
    return true;
}
// stap.txt: het onderdeel, het percentage, en vier getallen in MB (tools/switch/standboek.js)
bool web_gestopt(char* uit, size_t maat) {
    char p[PAD], t[200], naam[64], pct[8];
    int js, js_max, rest, rest_max;
    app_pad("stap.txt", p);
    if (bestand_maat(p) < 0) return false;
    const bool ok = bestand_lees(p, t, sizeof(t)) && sscanf(t, "%63[^\n]\n%7[^\n]\n%d %d %d %d", naam, pct, &js, &js_max, &rest, &rest_max) == 6;
    remove(p);
    if (!ok || !strcmp(naam, "klaar")) return false;
    snprintf(uit, maat, "De vorige keer stopte het laden op %s, bij: %s. Geheugen: %d van %d MB en %d van %d MB. "
        "Probeer het nog eens. Blijft het zo, geef deze regels dan door aan de maker.", pct, naam, js, js_max, rest, rest_max);
    return true;
}
// meting.txt: gewone regels over hoe vlot het spel de laatste keer liep, klaar om te tonen (tools/switch/standboek.js)
bool web_meting(char* uit, size_t maat) {
    char p[PAD];
    app_pad("meting.txt", p);
    if (bestand_maat(p) <= 0 || !bestand_lees(p, uit, maat)) return false;
    for (char* c = uit; *c; c++) if (*c == '\n') *c = ' ';
    return true;
}
