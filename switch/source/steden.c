#include "steden.h"
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include "web.h"

Stad g_steden[MAX_STEDEN];
int g_n_steden = 0;
static Stad s_aanbod[MAX_STEDEN];
static int s_n_aanbod = 0;
static bool s_brewser = false;

void steden_brewser(bool altijd) { s_brewser = altijd; }

bool steden_id_goed(const char* id) {
    const size_t n = strlen(id);
    if (n < 1 || n > 31) return false;
    for (const char* p = id; *p; p++) if (!isalnum((unsigned char)*p) && *p != '-' && *p != '_') return false;
    return true;
}
bool pad_goed(const char* p) {
    if (!*p || *p == '/' || strstr(p, "..") || strstr(p, "//")) return false;
    for (; *p; p++) if (!isalnum((unsigned char)*p) && !strchr("-_./", *p)) return false;
    return true;
}
bool sha_goed(const char* s) {
    return strlen(s) == 64 && strspn(s, "0123456789abcdef") == 64;
}
bool versie_goed(const char* v) { return *v >= '0' && *v <= '9' && strlen(v) < 16 && strspn(v, "0123456789.") == strlen(v); }
int versie_vergelijk(const char* a, const char* b) {
    for (int i = 0; i < 4; i++) {
        const long x = strtol(a, (char**)&a, 10), y = strtol(b, (char**)&b, 10);
        if (x != y) return x < y ? -1 : 1;
        if (*a == '.') a++;
        if (*b == '.') b++;
    }
    return 0;
}

int steden_index(const char* id) {
    for (int i = 0; i < g_n_steden; i++) if (!strcmp(g_steden[i].id, id)) return i;
    return -1;
}
void steden_aanbod(const Stad* lijst, int n) {
    s_n_aanbod = n < 0 ? 0 : n > MAX_STEDEN ? MAX_STEDEN : n;
    memcpy(s_aanbod, lijst, (size_t)s_n_aanbod * sizeof(Stad));
}
// Eerst wat al op de kaart staat, daarna op naam: zo blijft de eigen stad bovenaan een lange lijst.
static int op_naam(const void* a, const void* b) {
    const Stad *p = a, *q = b;
    const int d = !p->hier[0] - !q->hier[0];
    return d ? d : strcasecmp(p->naam, q->naam);
}
// De plek in de lijst van een stad die op de kaart staat; een nieuwe komt erbij. -1 als de lijst vol is.
static int van_kaart(const WebPak* p) {
    const int k = steden_index(p->id);
    if (k >= 0 || g_n_steden >= MAX_STEDEN) return k;
    Stad* s = &g_steden[g_n_steden];
    memset(s, 0, sizeof(*s));
    memcpy(s->id, p->id, sizeof(p->id));
    memcpy(s->naam, p->naam, sizeof(p->naam));
    memcpy(s->regio, p->regio, sizeof(p->regio));
    return g_n_steden++;
}
void steden_zoek(void) {
    g_n_steden = s_n_aanbod;
    memcpy(g_steden, s_aanbod, (size_t)s_n_aanbod * sizeof(Stad));
    const WebPak* p;
    const int n = web_pakketten(&p);
    for (int i = 0; i < n; i++) {
        if (strcmp(p[i].soort, "stad")) continue;
        const int k = van_kaart(&p[i]);
        if (k >= 0) memcpy(g_steden[k].hier, p[i].versie, sizeof(p[i].versie));
    }
    const int m = web_eigen(&p);
    for (int i = 0; i < m; i++) {
        const int k = van_kaart(&p[i]);
        if (k >= 0) memcpy(g_steden[k].eigen_hier, p[i].versie, sizeof(p[i].versie));
    }
    for (int i = 0; i < g_n_steden; i++) {
        Stad* s = &g_steden[i];
        s->eigen = !s_brewser && (s->eigen_hier[0] || s->eigen_daar[0]);
        if (!s->eigen) continue;
        memcpy(s->hier, s->eigen_hier, sizeof(s->hier));
        memcpy(s->daar, s->eigen_daar, sizeof(s->daar));
    }
    qsort(g_steden, (size_t)g_n_steden, sizeof(Stad), op_naam);
}
bool steden_nieuwer(const Stad* s) { return s->hier[0] && s->daar[0] && s->basis[0] && versie_vergelijk(s->daar, s->hier) > 0; }
