// Zie pak.h.
#include "pak.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

#define MEEST (256u << 20)

// De inhoudsopgave van een bundel: per stuk in welk bestand het staat en waar. pak_bundel zet hem op naam; daarna wordt hij alleen nog gelezen.
typedef struct { const char* naam; uint32_t deel, plek; } Stuk;
static char s_map[512]; static size_t s_lang;
static Pak s_inhoud; static Stuk* s_stuk; static uint32_t s_stukken;

static FILE* zoek(const char* pad) {
    if (!s_stukken || strncmp(pad, s_map, s_lang) || pad[s_lang] != '/') return fopen(pad, "rb");
    uint32_t a = 0, b = s_stukken;
    while (a < b) {
        const uint32_t m = (a + b) / 2;
        const int v = strcmp(s_stuk[m].naam, pad + s_lang + 1);
        if (!v) {
            char d[560];
            snprintf(d, sizeof(d), "%s/d%u.bin", s_map, (unsigned)s_stuk[m].deel);
            FILE* f = fopen(d, "rb");
            if (f && fseek(f, (long)s_stuk[m].plek, SEEK_SET)) { fclose(f); f = NULL; }
            return f;
        }
        if (v < 0) a = m + 1; else b = m;
    }
    return NULL;
}
static int op_naam(const void* a, const void* b) { return strcmp(((const Stuk*)a)->naam, ((const Stuk*)b)->naam); }
void pak_bundel(const char* map) {
    char pad[560];
    free(s_stuk); s_stuk = NULL; s_stukken = 0;
    pak_dicht(&s_inhoud);
    snprintf(pad, sizeof(pad), "%s/inhoud.bin", map);
    if (!pak_open(&s_inhoud, pad)) return;
    snprintf(s_map, sizeof(s_map), "%s", map); s_lang = strlen(s_map);
    const uint32_t n = pak_u32(&s_inhoud);
    if (n > 100000 || !(s_stuk = calloc((size_t)n + 1, sizeof(Stuk)))) return;
    for (uint32_t i = 0; i < n; i++) { s_stuk[i].naam = pak_tekst(&s_inhoud); s_stuk[i].deel = pak_u32(&s_inhoud); s_stuk[i].plek = pak_u32(&s_inhoud); }
    if (s_inhoud.fout) return;
    qsort(s_stuk, n, sizeof(Stuk), op_naam);
    s_stukken = n;
}

bool pak_open(Pak* p, const char* pad) {
    memset(p, 0, sizeof(*p));
    FILE* f = zoek(pad);
    if (!f) return false;
    uint8_t kop[8];
    static const size_t BROK = 1 << 18;
    uint8_t* in = NULL;
    z_stream z = {0};
    bool goed = false, open = false;
    if (fread(kop, 1, 8, f) != 8 || memcmp(kop, "OWL1", 4)) goto uit;
    uint32_t n;
    memcpy(&n, kop + 4, 4);
    if (!n || n > MEEST || !(in = malloc(BROK)) || !(p->b = malloc((size_t)n + 4))) goto uit;
    if (inflateInit(&z) != Z_OK) goto uit;
    open = true;
    z.next_out = p->b; z.avail_out = n;
    int r = Z_OK;
    while (r == Z_OK) {
        if (!z.avail_in) {
            z.avail_in = (uInt)fread(in, 1, BROK, f);
            z.next_in = in;
            if (!z.avail_in) break;
        }
        r = inflate(&z, Z_NO_FLUSH);
    }
    goed = r == Z_STREAM_END && !z.avail_out;
    p->n = n;
uit:
    if (open) inflateEnd(&z);
    free(in);
    fclose(f);
    if (!goed) pak_dicht(p);
    return goed;
}
void pak_dicht(Pak* p) { free(p->b); p->b = NULL; p->n = p->o = 0; }

static const uint8_t* neem(Pak* p, size_t n) {
    n = (n + 3) & ~(size_t)3;
    if (p->fout || n > p->n - p->o) { p->fout = true; return NULL; }
    const uint8_t* q = p->b + p->o;
    p->o += n;
    return q;
}
uint32_t pak_u32(Pak* p) { uint32_t v = 0; const uint8_t* q = neem(p, 4); if (q) memcpy(&v, q, 4); return v; }
int32_t pak_i32(Pak* p) { return (int32_t)pak_u32(p); }
float pak_f32(Pak* p) { float v = 0; const uint8_t* q = neem(p, 4); if (q) memcpy(&v, q, 4); return v; }
void pak_f32s(Pak* p, float* uit, uint32_t n) { for (uint32_t i = 0; i < n; i++) uit[i] = pak_f32(p); }
const char* pak_tekst(Pak* p) {
    const uint32_t n = pak_u32(p);
    const uint8_t* q = n < MEEST ? neem(p, (size_t)n + 1) : NULL;
    if (!q || q[n]) { p->fout = true; return ""; }
    return (const char*)q;
}
void* pak_rij(Pak* p, uint32_t* aantal, uint32_t* stap) {
    const uint32_t n = pak_u32(p), st = pak_u32(p);
    *aantal = n; *stap = st;
    if (!st || st > 256 || (uint64_t)n * st > MEEST) { p->fout = true; return NULL; }
    const uint8_t* q = neem(p, (size_t)n * st);
    uint8_t* u = q ? malloc((size_t)n * st + 4) : NULL;
    if (!u) { p->fout = true; return NULL; }
    if (st == 4) {  // verreweg het meest voorkomend, dus in één gang
        const uint8_t *a = q, *b = a + n, *c = b + n, *d = c + n;
        uint32_t* w = (uint32_t*)(void*)u;
        for (uint32_t i = 0; i < n; i++) w[i] = (uint32_t)a[i] | (uint32_t)b[i] << 8 | (uint32_t)c[i] << 16 | (uint32_t)d[i] << 24;
    } else
        for (uint32_t s = 0; s < st; s++) { uint8_t* d = u + s; for (uint32_t i = 0; i < n; i++, d += st) *d = *q++; }
    return u;
}
