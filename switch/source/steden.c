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
void steden_zoek(void) {
    g_n_steden = s_n_aanbod;
    memcpy(g_steden, s_aanbod, (size_t)s_n_aanbod * sizeof(Stad));
    const WebPak* p;
    const int n = web_pakketten(&p);
    for (int i = 0; i < n; i++) {
        if (strcmp(p[i].soort, "stad")) continue;
        int k = steden_index(p[i].id);
        if (k < 0) {
            if (g_n_steden >= MAX_STEDEN) break;
            memset(&g_steden[k = g_n_steden++], 0, sizeof(Stad));
            memcpy(g_steden[k].id, p[i].id, sizeof(p[i].id));
            memcpy(g_steden[k].naam, p[i].naam, sizeof(p[i].naam));
            memcpy(g_steden[k].regio, p[i].regio, sizeof(p[i].regio));
        }
        memcpy(g_steden[k].hier, p[i].versie, sizeof(p[i].versie));
    }
    qsort(g_steden, (size_t)g_n_steden, sizeof(Stad), op_naam);
}
bool steden_nieuwer(const Stad* s) { return s->hier[0] && s->daar[0] && s->basis[0] && versie_vergelijk(s->daar, s->hier) > 0; }
