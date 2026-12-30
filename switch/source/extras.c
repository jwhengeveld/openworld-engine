#include "extras.h"
#include <ctype.h>
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include "aanbod.h"
#include "bestand.h"
#include "json.h"

#define PAD 330

Extra g_extras[MAX_EXTRAS];
int g_n_extras = 0;
Uiterlijk g_uiterlijk;
static char s_sd[128];

static bool tekst(const char* waarde, char* uit, size_t maat) {
    char t[400];
    if (!json_tekst(waarde, t, sizeof(t)) || strpbrk(t, "<>")) { uit[0] = '\0'; return false; }
    size_t n = strlen(t);
    if (n >= maat) for (n = maat - 1; n && ((unsigned char)t[n] & 0xC0) == 0x80; n--) {}
    memcpy(uit, t, n);
    uit[n] = '\0';
    return true;
}
static bool kleur(const char* w, float uit[3]) {
    int n = 0;
    if (!w || *w != '[') return false;
    for (const char* k = json_eerste(w); k; k = json_volgende(k)) {
        const long long v = json_getal(k);
        if (v < 0 || v > 255 || n == 3) return false;
        uit[n++] = (float)v / 255.0f;
    }
    return n == 3;
}
int extras_lees(const char* json, Extra* uit, int max) {
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != 1) return -1;
    const char* veld = json_veld(json, "pakketten");
    if (!veld || *veld != '[') return -1;
    int n = 0;
    for (const char* o = json_eerste(veld); o && n < max; o = json_volgende(o)) {
        char soort[16], pakket[200];
        if (!json_tekst(json_veld(o, "soort"), soort, sizeof(soort)) || (strcmp(soort, "land") && strcmp(soort, "uitbreiding"))) continue;
        Extra* e = &uit[n];
        memset(e, 0, sizeof(*e));
        e->land = soort[0] == 'l';
        if (!json_tekst(json_veld(o, "id"), e->id, sizeof(e->id)) || !steden_id_goed(e->id)) continue;
        // een land heet altijd land-<code>
        if (e->land != (strlen(e->id) == 7 && !strncmp(e->id, "land-", 5))) continue;
        if (!tekst(json_veld(o, "naam"), e->naam, sizeof(e->naam)) || !e->naam[0]) continue;
        tekst(json_veld(o, "beschrijving"), e->uitleg, sizeof(e->uitleg));
        bool dubbel = false;
        for (int i = 0; i < n; i++) if (!strcasecmp(uit[i].id, e->id)) dubbel = true;
        if (dubbel || !json_tekst(json_veld(o, "pakket"), pakket, sizeof(pakket)) || !aanbod_basis(pakket, e->basis, sizeof(e->basis))) continue;
        n++;
    }
    return n;
}
bool extras_lijstje(const char* json, Extra* e) {
    char id[32], v[16];
    e->niet = true;
    if (strlen(json) > EXTRA_MAX_BYTES || !json_goed(json) || json_getal(json_veld(json, "formaat")) != LIJSTJE_FORMAAT) return false;
    if (!json_tekst(json_veld(json, "id"), id, sizeof(id)) || strcmp(id, e->id)) return false;
    if (!json_tekst(json_veld(json, "versie"), v, sizeof(v)) || !versie_goed(v)) return false;
    const char* doet = json_veld(json, "doet");
    if (!doet || *doet != '{') return false;
    snprintf(e->daar, sizeof(e->daar), "%s", v);
    snprintf(e->nieuw, sizeof(e->nieuw), "%s", json);
    e->niet = false;
    return true;
}

static void waar(const Extra* e, char* uit) { snprintf(uit, PAD, "%s/extras/%.31s.json", s_sd, e->id); }
static size_t citeer(char* uit, size_t n, size_t maat, const char* naam, const char* t) {
    n += (size_t)snprintf(uit + n, maat - n, "\"%s\":\"", naam);
    for (; *t && n + 8 < maat; t++) {
        if ((unsigned char)*t < 32) continue;
        if (*t == '"' || *t == '\\') uit[n++] = '\\';
        uit[n++] = *t;
    }
    return n + (size_t)snprintf(uit + n, maat - n, "\",");
}
static bool bewaar(const Extra* e) {
    char p[PAD], t[EXTRA_MAX_BYTES + 640];
    size_t n = (size_t)snprintf(t, sizeof(t), "{\"aan\":%s,", e->aan ? "true" : "false");
    n = citeer(t, n, sizeof(t), "naam", e->naam);
    n = citeer(t, n, sizeof(t), "uitleg", e->uitleg);
    if (n + strlen(e->json) + 16 > sizeof(t)) return false;
    snprintf(t + n, sizeof(t) - n, "\"pakket\":%s}\n", e->json);
    waar(e, p);
    return bestand_schrijf(p, t);
}
static int op_soort(const void* a, const void* b) {
    const Extra *p = a, *q = b;
    return p->land != q->land ? p->land - q->land : strcasecmp(p->naam, q->naam);
}
void extras_begin(const char* sd) {
    char p[PAD];
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    g_n_extras = 0;
    memset(&g_uiterlijk, 0, sizeof(g_uiterlijk));
    snprintf(p, sizeof(p), "%s/extras", s_sd);
    DIR* d = opendir(p);
    if (!d) return;
    for (struct dirent* b; (b = readdir(d)) != NULL && g_n_extras < MAX_EXTRAS;) {
        const char* punt = strrchr(b->d_name, '.');
        if (!punt || strcmp(punt, ".json") || punt - b->d_name > 31) continue;
        Extra* e = &g_extras[g_n_extras];
        memset(e, 0, sizeof(*e));
        snprintf(e->id, sizeof(e->id), "%.*s", (int)(punt - b->d_name), b->d_name);
        if (!steden_id_goed(e->id)) continue;
        static char t[EXTRA_MAX_BYTES + 700];
        waar(e, p);
        if (!bestand_lees(p, t, sizeof(t)) || !json_goed(t)) continue;
        const char* pak = json_veld(t, "pakket");
        // het pakket staat als laatste: tot en met zijn eigen sluithaak
        const char* eind = strrchr(t, '}');
        if (!pak || *pak != '{' || !eind || eind <= pak || eind - pak > EXTRA_MAX_BYTES) continue;
        char los[EXTRA_MAX_BYTES + 1];
        snprintf(los, sizeof(los), "%.*s", (int)(eind - pak), pak);
        if (!extras_lijstje(los, e)) continue;
        memcpy(e->json, e->nieuw, sizeof(e->json));
        memcpy(e->hier, e->daar, sizeof(e->hier));
        e->nieuw[0] = e->daar[0] = '\0';
        e->land = !strncmp(e->id, "land-", 5);
        e->aan = json_waar(json_veld(t, "aan"));
        if (!tekst(json_veld(t, "naam"), e->naam, sizeof(e->naam)) || !e->naam[0]) snprintf(e->naam, sizeof(e->naam), "%s", e->id);
        tekst(json_veld(t, "uitleg"), e->uitleg, sizeof(e->uitleg));
        g_n_extras++;
    }
    closedir(d);
    qsort(g_extras, (size_t)g_n_extras, sizeof(Extra), op_soort);
}
void extras_aanbod(const Extra* L, int n, bool bijwerken) {
    // wat niet meer in het aanbod staat en niet op de kaart, gaat weg
    int m = 0;
    for (int i = 0; i < g_n_extras; i++) if (g_extras[i].hier[0]) { if (m != i) g_extras[m] = g_extras[i]; m++; }
    g_n_extras = m;
    for (int i = 0; i < n; i++) {
        int k = 0;
        while (k < g_n_extras && strcmp(g_extras[k].id, L[i].id)) k++;
        if (k == g_n_extras) {
            if (k == MAX_EXTRAS) break;
            g_extras[g_n_extras++] = L[i];
            continue;
        }
        Extra* e = &g_extras[k];
        memcpy(e->naam, L[i].naam, sizeof(e->naam));
        memcpy(e->uitleg, L[i].uitleg, sizeof(e->uitleg));
        memcpy(e->basis, L[i].basis, sizeof(e->basis));
        if (!L[i].daar[0]) continue;
        memcpy(e->daar, L[i].daar, sizeof(e->daar));
        memcpy(e->nieuw, L[i].nieuw, sizeof(e->nieuw));
        if (bijwerken && versie_vergelijk(e->daar, e->hier) > 0) {
            memcpy(e->json, e->nieuw, sizeof(e->json));
            memcpy(e->hier, e->daar, sizeof(e->hier));
            bewaar(e);
        }
    }
    qsort(g_extras, (size_t)g_n_extras, sizeof(Extra), op_soort);
}
bool extras_zet(Extra* e, bool aan) {
    const Extra was = *e;
    if (aan && e->nieuw[0] && (!e->hier[0] || versie_vergelijk(e->daar, e->hier) > 0)) {
        memcpy(e->json, e->nieuw, sizeof(e->json));
        memcpy(e->hier, e->daar, sizeof(e->hier));
    }
    if (!e->hier[0]) return false;
    e->aan = aan;
    if (bewaar(e)) return true;
    *e = was;
    return false;
}
Extra* extras_land(const char* regio) {
    const char* k = strrchr(regio, ',');
    k = k ? k + 1 : regio;
    while (*k == ' ') k++;
    if (strlen(k) != 2) return NULL;
    char id[8];
    snprintf(id, sizeof(id), "land-%c%c", tolower((unsigned char)k[0]), tolower((unsigned char)k[1]));
    for (int i = 0; i < g_n_extras; i++) if (!strcmp(g_extras[i].id, id)) return &g_extras[i];
    return NULL;
}
static void voeg(const Extra* e) {
    Uiterlijk* u = &g_uiterlijk;
    const char* d = json_veld(e->json, "doet");
    char t[16];
    if (!e->land) {
        if (kleur(json_veld(d, "muts"), u->muts_k)) u->muts = true;
        if (json_tekst(json_veld(d, "wagen"), t, sizeof(t)) && !strcmp(t, "sport")) u->sport = true;
        return;
    }
    u->links = json_tekst(json_veld(d, "rijdt"), t, sizeof(t)) && !strcmp(t, "links");
    u->plaat = kleur(json_veld(d, "kenteken"), u->plaat_k);
    u->politie = kleur(json_veld(d, "politie"), u->lak) && kleur(json_veld(d, "streep"), u->streep);
}
void extras_pas(const char* regio) {
    memset(&g_uiterlijk, 0, sizeof(g_uiterlijk));
    Extra* land = extras_land(regio);
    if (land && !land->hier[0] && land->nieuw[0]) extras_zet(land, true);
    if (land && land->aan) voeg(land);
    for (int i = 0; i < g_n_extras; i++) if (!g_extras[i].land && g_extras[i].aan) voeg(&g_extras[i]);
}
