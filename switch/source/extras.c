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
#include "web.h"

#define PAD 330

Extra g_extras[MAX_EXTRAS];
int g_n_extras = 0;
static Extra s_aanbod[MAX_EXTRAS], s_bewaard[MAX_EXTRAS];  // wat het aanbod noemt, en wat er ooit aan of uit gezet is
static int s_n_aanbod = 0, s_n_bewaard = 0;
static char s_sd[128];

static bool soort_van(const char* soort, Extra* e) {
    e->land = !strcmp(soort, "land");
    e->spel = !strcmp(soort, "spel");
    return e->land || e->spel || !strcmp(soort, "uitbreiding");
}
int extras_lees(const char* json, Extra* uit, int max) {
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != 1) return -1;
    const char* veld = json_veld(json, "pakketten");
    if (!veld || *veld != '[') return -1;
    int n = 0;
    for (const char* o = json_eerste(veld); o && n < max; o = json_volgende(o)) {
        char soort[16], pakket[200];
        Extra* e = &uit[n];
        memset(e, 0, sizeof(*e));
        if (!json_tekst(json_veld(o, "soort"), soort, sizeof(soort)) || !soort_van(soort, e)) continue;
        if (!json_tekst(json_veld(o, "id"), e->id, sizeof(e->id)) || !steden_id_goed(e->id)) continue;
        // een land heet altijd land-<code>
        if (e->land != (strlen(e->id) == 7 && !strncmp(e->id, "land-", 5))) continue;
        if (!aanbod_tekst(json_veld(o, "naam"), e->naam, sizeof(e->naam)) || !e->naam[0]) continue;
        aanbod_tekst(json_veld(o, "beschrijving"), e->uitleg, sizeof(e->uitleg));
        bool dubbel = false;
        for (int i = 0; i < n; i++) if (!strcasecmp(uit[i].id, e->id)) dubbel = true;
        if (dubbel || !json_tekst(json_veld(o, "pakket"), pakket, sizeof(pakket)) || !aanbod_basis(pakket, e->basis, sizeof(e->basis))) continue;
        n++;
    }
    return n;
}

static int zoek(const Extra* L, int n, const char* id) {
    for (int i = 0; i < n; i++) if (!strcmp(L[i].id, id)) return i;
    return -1;
}
// Eerst wat je zelf kiest, dan de landen; daarbinnen op naam.
static int op_soort(const void* a, const void* b) {
    const Extra *p = a, *q = b;
    return p->land != q->land ? p->land - q->land : strcasecmp(p->naam, q->naam);
}
void extras_zoek(void) {
    g_n_extras = s_n_aanbod;
    memcpy(g_extras, s_aanbod, (size_t)s_n_aanbod * sizeof(Extra));
    const WebPak* p;
    const int n = web_pakketten(&p);
    for (int i = 0; i < n; i++) {
        Extra e = {0};
        if (!soort_van(p[i].soort, &e)) continue;
        int k = zoek(g_extras, g_n_extras, p[i].id);
        if (k < 0) {
            if (g_n_extras >= MAX_EXTRAS) break;
            memcpy(e.id, p[i].id, sizeof(e.id));
            memcpy(e.naam, p[i].naam, sizeof(e.naam));
            g_extras[k = g_n_extras++] = e;
        }
        memcpy(g_extras[k].hier, p[i].versie, sizeof(p[i].versie));
    }
    // wat aan staat blijft in beeld, ook zonder internet en als het nog niet opgehaald is
    for (int i = 0; i < s_n_bewaard; i++) {
        const Extra* b = &s_bewaard[i];
        int k = zoek(g_extras, g_n_extras, b->id);
        if (k < 0 && b->aan && b->naam[0] && g_n_extras < MAX_EXTRAS) g_extras[k = g_n_extras++] = *b;
        if (k < 0) continue;
        g_extras[k].aan = b->aan;
        if (!g_extras[k].uitleg[0]) memcpy(g_extras[k].uitleg, b->uitleg, sizeof(b->uitleg));
    }
    qsort(g_extras, (size_t)g_n_extras, sizeof(Extra), op_soort);
}
void extras_aanbod(const Extra* L, int n) {
    s_n_aanbod = n < 0 ? 0 : n > MAX_EXTRAS ? MAX_EXTRAS : n;
    memcpy(s_aanbod, L, (size_t)s_n_aanbod * sizeof(Extra));
}

static size_t citeer(char* uit, size_t n, size_t maat, const char* naam, const char* t) {
    n += (size_t)snprintf(uit + n, maat - n, ",\"%s\":\"", naam);
    for (; *t && n + 8 < maat; t++) {
        if ((unsigned char)*t < 32) continue;
        if (*t == '"' || *t == '\\') uit[n++] = '\\';
        uit[n++] = *t;
    }
    return n + (size_t)snprintf(uit + n, maat - n, "\"");
}
bool extras_zet(Extra* e, bool aan) {
    char p[PAD], t[640];
    if (e->land) return false;
    size_t n = (size_t)snprintf(t, sizeof(t), "{\"aan\":%s,\"los\":%s", aan ? "true" : "false", e->spel ? "true" : "false");
    n = citeer(t, n, sizeof(t), "naam", e->naam);
    n = citeer(t, n, sizeof(t), "uitleg", e->uitleg);
    snprintf(t + n, sizeof(t) - n, "}\n");
    snprintf(p, sizeof(p), "%s/extras/%.31s.json", s_sd, e->id);
    if (!bestand_schrijf(p, t)) return false;
    e->aan = aan;
    int k = zoek(s_bewaard, s_n_bewaard, e->id);
    if (k < 0 && s_n_bewaard < MAX_EXTRAS) k = s_n_bewaard++;
    if (k >= 0) { s_bewaard[k] = *e; s_bewaard[k].hier[0] = s_bewaard[k].daar[0] = s_bewaard[k].basis[0] = '\0'; }
    return true;
}
void extras_begin(const char* sd) {
    char p[PAD];
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    s_n_aanbod = s_n_bewaard = 0;
    snprintf(p, sizeof(p), "%s/extras", s_sd);
    DIR* d = opendir(p);
    if (d) {
        for (struct dirent* b; (b = readdir(d)) != NULL && s_n_bewaard < MAX_EXTRAS;) {
            const char* punt = strrchr(b->d_name, '.');
            if (!punt || strcmp(punt, ".json") || punt - b->d_name > 31) continue;
            Extra* e = &s_bewaard[s_n_bewaard];
            memset(e, 0, sizeof(*e));
            snprintf(e->id, sizeof(e->id), "%.*s", (int)(punt - b->d_name), b->d_name);
            if (!steden_id_goed(e->id) || !strncmp(e->id, "land-", 5)) continue;
            char t[1800];
            snprintf(p, sizeof(p), "%s/extras/%.31s.json", s_sd, e->id);
            if (!bestand_lees(p, t, sizeof(t)) || !json_goed(t)) continue;
            e->aan = json_waar(json_veld(t, "aan"));
            e->spel = json_waar(json_veld(t, "los"));
            aanbod_tekst(json_veld(t, "naam"), e->naam, sizeof(e->naam));
            aanbod_tekst(json_veld(t, "uitleg"), e->uitleg, sizeof(e->uitleg));
            s_n_bewaard++;
        }
        closedir(d);
    }
    extras_zoek();
}
Extra* extras_land(const char* regio) {
    const char* k = strrchr(regio, ',');
    k = k ? k + 1 : regio;
    while (*k == ' ') k++;
    if (strlen(k) != 2) return NULL;
    char id[8];
    snprintf(id, sizeof(id), "land-%c%c", tolower((unsigned char)k[0]), tolower((unsigned char)k[1]));
    const int i = zoek(g_extras, g_n_extras, id);
    return i < 0 ? NULL : &g_extras[i];
}
