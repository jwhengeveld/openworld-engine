// Zie wegen.h.
#include "wegen.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>

Weg* g_weg; uint32_t g_wegen;
static WegPunt* s_punt;
static uint32_t *s_begin, *s_uit, s_knopen;   // per knoop de wegen die er beginnen (kant 1) of eindigen (kant -1): nummer * 2 + (kant < 0)

float kans(void) {
    static _Thread_local uint32_t z = 0;
    if (!z) z = (uint32_t)(uintptr_t)&z * 2654435761u | 1;
    z ^= z << 13; z ^= z >> 17; z ^= z << 5;
    return (float)(z >> 8) / 16777216.0f;
}
bool wegen_lees(Pak* p) {
    const uint32_t ks = pak_u32(p);
    int soort[32] = { 0 };
    if (ks > 32) return false;
    for (uint32_t i = 0; i < ks; i++) soort[i] = atoi(pak_tekst(p));
    g_wegen = pak_u32(p);
    if (p->fout || g_wegen > 200000) { g_wegen = 0; return false; }
    g_weg = calloc(g_wegen + 1, sizeof(Weg));
    uint32_t n = 0, ruimte = 1 << 14;
    s_punt = malloc(ruimte * sizeof(WegPunt));
    s_knopen = 0;
    for (uint32_t i = 0; i < g_wegen && !p->fout; i++) {
        Weg* e = &g_weg[i];
        e->a = pak_u32(p); e->b = pak_u32(p);
        const uint32_t k = pak_u32(p);
        e->k = k < ks ? soort[k] : 9;
        e->een = pak_i32(p) != 0; e->n = pak_u32(p);
        if (e->n < 2 || e->n > 100000 || e->a > 1000000 || e->b > 1000000) { p->fout = true; break; }
        while (n + e->n > ruimte) s_punt = realloc(s_punt, (ruimte *= 2) * sizeof(WegPunt));
        for (uint32_t q = 0; q < e->n; q++) pak_f32s(p, &s_punt[n + q].x, 4);
        for (uint32_t q = 1; q < e->n; q++) e->L += hypotf(s_punt[n + q].x - s_punt[n + q - 1].x, s_punt[n + q].z - s_punt[n + q - 1].z);
        n += e->n;
        if (e->a >= s_knopen) s_knopen = e->a + 1;
        if (e->b >= s_knopen) s_knopen = e->b + 1;
    }
    if (p->fout) { wegen_einde(); return false; }
    n = 0;
    for (uint32_t i = 0; i < g_wegen; i++) { g_weg[i].p = s_punt + n; n += g_weg[i].n; }
    s_begin = calloc(s_knopen + 2, 4); s_uit = malloc((g_wegen * 2 + 1) * 4);
    for (uint32_t i = 0; i < g_wegen; i++) { s_begin[g_weg[i].a + 2]++; s_begin[g_weg[i].b + 2]++; }
    for (uint32_t i = 2; i < s_knopen + 2; i++) s_begin[i] += s_begin[i - 1];
    for (uint32_t i = 0; i < g_wegen; i++) { s_uit[s_begin[g_weg[i].a + 1]++] = i * 2; s_uit[s_begin[g_weg[i].b + 1]++] = i * 2 + 1; }
    return true;
}
void wegen_einde(void) { free(g_weg); free(s_punt); free(s_begin); free(s_uit); g_weg = NULL; s_punt = NULL; s_begin = s_uit = NULL; g_wegen = s_knopen = 0; }

bool weg_mag(const Weg* e, WegVoor v) {
    return v == W_AUTO ? e->k <= 6 : v == W_FIETS ? e->k == 7 || (e->k >= 3 && e->k <= 6) : e->k >= 8 || e->k == 4 || e->k == 5;
}
static float tempo(int k) { static const float V[7] = { 17, 14, 13, 9.5f, 8, 4.5f, 5 }; return k < 7 ? V[k] : 5; }
static float naast(const Route* r, const Weg* e) {
    if (r->voor == W_AUTO) return e->een ? (e->k <= 2 ? 0 : 0.1f) : e->k <= 2 ? 1.75f : e->k == 6 ? 0.9f : 1.4f;
    if (r->voor == W_FIETS) return e->k == 7 ? 0.75f : e->een ? 1.2f : 2.3f;
    return e->k == 4 || e->k == 5 ? 3.9f + r->opzij * 0.4f : (r->opzij - 1) * 0.8f + 0.5f;
}
// punt i van weg e in rijrichting, op de juiste plek naast de as
static RoutePunt punt(const Route* r, const Weg* e, int kant, uint32_t i) {
    const uint32_t n = e->n;
#define W(q) e->p[kant > 0 ? (q) : n - 1 - (q)]
    const WegPunt a = W(i ? i - 1 : 0), b = W(i + 1 < n ? i + 1 : n - 1), p = W(i);
#undef W
    float dx = b.x - a.x, dz = b.z - a.z;
    const float L = hypotf(dx, dz) + 1e-6f, o = fmaxf(-p.ruim, fminf(p.ruim, naast(r, e)));
    dx /= L; dz /= L;
    return (RoutePunt){ p.x - dz * o, p.y, p.z + dx * o, dx, dz, 0, tempo(e->k), e->k };
}
static void erbij(Route* r, RoutePunt q) {
    if (r->n) {
        const RoutePunt* l = &r->p[r->n - 1];
        const float d = hypotf(q.x - l->x, q.z - l->z);
        if (d < 0.05f || r->n == ROUTE) return;
        q.s = l->s + d;
    }
    r->p[r->n++] = q;
}
// langzamer door een bocht
static void bochten(Route* r, int van) {
    for (int i = van < 1 ? 1 : van; i < r->n - 1; i++) {
        const RoutePunt *a = &r->p[i - 1], *c = &r->p[i + 1]; RoutePunt* b = &r->p[i];
        const float h0 = atan2f(b->z - a->z, b->x - a->x), h1 = atan2f(c->z - b->z, c->x - b->x), t = fabsf(remainderf(h1 - h0, 6.2831853f));
        b->v = fminf(tempo(b->k), fmaxf(2.2f, sqrtf(1.2f * (c->s - a->s) / fmaxf(t, 0.001f))));
    }
}
static void in_stukken(Route* r, uint32_t van) {
    const Weg* e = &g_weg[r->e];
    for (r->nog = van; r->nog < e->n && r->n < ROUTE - 16; r->nog++) erbij(r, punt(r, e, r->kant, r->nog));
}
void route_begin(Route* r, WegVoor voor, float opzij, uint32_t e, int kant, float deel) {
    memset(r, 0, sizeof(*r));
    r->voor = voor; r->opzij = opzij; r->e = e; r->kant = kant;
    const Weg* w = &g_weg[e];
    uint32_t van = (uint32_t)(deel * (float)(w->n - 1));
    if (van > w->n - 2) van = w->n - 2;
    in_stukken(r, van);
    bochten(r, 1);
    if (r->n < 2) { r->eind = true; return; }
    route_verder(r);
}
static bool volgende(const Route* r, uint32_t* e, int* kant) {
    const Weg* w = &g_weg[r->e];
    const uint32_t k = r->kant > 0 ? w->b : w->a;
    const RoutePunt* l = &r->p[r->n - 1];
    float som = 0, g[16]; uint32_t wie[16]; int n = 0;
    for (uint32_t i = s_begin[k]; i < s_begin[k + 1] && n < 16; i++) {
        const uint32_t q = s_uit[i] >> 1; const int d = s_uit[i] & 1 ? -1 : 1;
        const Weg* v = &g_weg[q];
        if (q == r->e || !weg_mag(v, r->voor) || (v->een && d < 0 && r->voor == W_AUTO)) continue;
        const WegPunt a = v->p[d > 0 ? 0 : v->n - 1], b = v->p[d > 0 ? 1 : v->n - 2];
        const float L = hypotf(b.x - a.x, b.z - a.z) + 1e-6f, c = ((b.x - a.x) * l->dx + (b.z - a.z) * l->dz) / L;
        g[n] = c < -0.75f ? 0.02f : 0.5f + fmaxf(0, c) * 2.2f;
        if (r->voor == W_AUTO) g[n] *= v->k <= 3 ? 1 : v->k <= 5 ? 0.55f : 0.1f;
        som += g[n]; wie[n++] = s_uit[i];
    }
    float t = kans() * som;
    for (int i = 0; i < n; i++) if ((t -= g[i]) <= 0 || i == n - 1) { *e = wie[i] >> 1; *kant = wie[i] & 1 ? -1 : 1; return true; }
    return false;
}
void route_verder(Route* r) {
    // wat achter ons ligt mag weg
    int weg = 0;
    while (weg < r->n - 3 && r->p[weg + 1].s < r->s - 12) weg++;
    if (weg > 12) { memmove(r->p, r->p + weg, (size_t)(r->n - weg) * sizeof(RoutePunt)); r->n -= weg; r->i = r->i > weg ? r->i - weg : 0; }
    for (int keer = 0; keer < 12 && !r->eind && r->p[r->n - 1].s - r->s < 70 && r->n < ROUTE - 26; keer++) {
        uint32_t e; int kant;
        if (r->nog < g_weg[r->e].n) { const int eerst = r->n; in_stukken(r, r->nog); bochten(r, eerst - 1); continue; }  // een lange weg gaat in delen
        if (!volgende(r, &e, &kant)) {
            if (r->voor == W_AUTO) { r->eind = true; return; }
            e = r->e; kant = -r->kant;
        }
        const Weg *w = &g_weg[e], *oud = &g_weg[r->e];
        const RoutePunt knoop = r->p[r->n - 1];
        const float hoek = r->voor == W_AUTO ? 7 : r->voor == W_FIETS ? 3 : 1.5f, snee = fminf(hoek, fminf(w->L * 0.3f, oud->L * 0.3f));
        while (r->n > 2 && knoop.s - r->p[r->n - 1].s < snee) r->n--;
        uint32_t van = 0;
        RoutePunt b = punt(r, w, kant, 0);
        for (float af = 0; van + 2 < w->n && af < snee;) { const RoutePunt c = punt(r, w, kant, ++van); af += hypotf(c.x - b.x, c.z - b.z); b = c; }
        const RoutePunt a = r->p[r->n - 1];
        const float kr = a.dx * b.dz - a.dz * b.dx;
        float cx = (knoop.x + (a.x + b.x) / 2) / 2, cz = (knoop.z + (a.z + b.z) / 2) / 2;
        if (fabsf(kr) > 0.15f) {
            const float t = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / kr;
            if (t > 0 && t < 16) { cx = a.x + a.dx * t; cz = a.z + a.dz * t; }
        }
        const int m = (int)fmaxf(1, fminf(8, roundf(hypotf(b.x - a.x, b.z - a.z) / 1.6f))), eerst = r->n;
        for (int i = 1; i < m; i++) {
            const float t = (float)i / (float)m, u = 1 - t;
            erbij(r, (RoutePunt){ u * u * a.x + 2 * u * t * cx + t * t * b.x, a.y + (b.y - a.y) * t, u * u * a.z + 2 * u * t * cz + t * t * b.z, b.dx, b.dz, 0, 0, w->k });
        }
        r->e = e; r->kant = kant;
        in_stukken(r, van);
        bochten(r, eerst - 1);
    }
}
void route_op(Route* r, float s, RoutePunt* u) {
    int i = r->i;
    if (i > r->n - 2) i = r->n - 2;
    while (i > 0 && r->p[i].s > s) i--;
    while (i < r->n - 2 && r->p[i + 1].s < s) i++;
    r->i = i;
    const RoutePunt *a = &r->p[i], *b = a + 1;
    const float L = b->s - a->s > 1e-5f ? b->s - a->s : 1, t = (s - a->s) / L;
    *u = (RoutePunt){ a->x + (b->x - a->x) * t, a->y + (b->y - a->y) * t, a->z + (b->z - a->z) * t, (b->x - a->x) / L, (b->z - a->z) / L, s, fminf(a->v, b->v), a->k };
}
bool weg_bij(float x, float z, float r, WegVoor voor, uint32_t* e, uint32_t* k, float* px, float* py, float* pz, float* h) {
    float beste = r * r; bool er = false;
    for (uint32_t i = 0; i < g_wegen; i++) {
        const Weg* w = &g_weg[i];
        if (!weg_mag(w, voor)) continue;
        for (uint32_t q = 0; q + 1 < w->n; q++) {
            const WegPunt a = w->p[q], b = w->p[q + 1];
            if (fabsf(a.x - x) > 400 || fabsf(a.z - z) > 400) continue;
            const float vx = b.x - a.x, vz = b.z - a.z, l = vx * vx + vz * vz + 1e-6f, t = fmaxf(0, fminf(1, ((x - a.x) * vx + (z - a.z) * vz) / l));
            const float dx = a.x + vx * t - x, dz = a.z + vz * t - z, d = dx * dx + dz * dz;
            if (d >= beste) continue;
            beste = d; er = true;
            if (e) *e = i;
            if (k) *k = q;
            *px = x + dx; *py = a.y + (b.y - a.y) * t; *pz = z + dz; *h = atan2f(-vz, vx);
        }
    }
    return er;
}

// ---- de kortste rit: Dijkstra met een hoop. De tijd per weg is de lengte gedeeld door hoe hard je er mag.
typedef struct { float d; uint32_t k; } Hoop;
static int hoop_erbij(Hoop* h, int n, Hoop q) {
    int i = n;
    for (; i > 0 && h[(i - 1) / 2].d > q.d; i = (i - 1) / 2) h[i] = h[(i - 1) / 2];
    h[i] = q;
    return n + 1;
}
static Hoop hoop_eraf(Hoop* h, int* n) {
    const Hoop uit = h[0], q = h[--*n];
    int i = 0;
    for (int j; (j = i * 2 + 1) < *n; i = j) { if (j + 1 < *n && h[j + 1].d < h[j].d) j++; if (h[j].d >= q.d) break; h[i] = h[j]; }
    h[i] = q;
    return uit;
}
int weg_zoek(float x0, float z0, float x1, float z1, float (*uit)[2], int max) {
    uint32_t ea, qa, eb, qb; float ax, ay, az, bx, by, bz, h;
    if (max < 8 || !weg_bij(x0, z0, 300, W_AUTO, &ea, &qa, &ax, &ay, &az, &h) || !weg_bij(x1, z1, 300, W_AUTO, &eb, &qb, &bx, &by, &bz, &h)) return 0;
    if (ea == eb && (qa <= qb || !g_weg[ea].een)) {      // allebei aan dezelfde weg
        int n = 0;
        uit[n][0] = ax; uit[n++][1] = az;
        for (int i = (int)qa + (qb >= qa ? 1 : 0); qb >= qa ? i <= (int)qb : i > (int)qb; i += qb >= qa ? 1 : -1) if (n < max - 1) { uit[n][0] = g_weg[ea].p[i].x; uit[n++][1] = g_weg[ea].p[i].z; }
        uit[n][0] = bx; uit[n++][1] = bz;
        return n;
    }
    float* d = malloc(s_knopen * sizeof(float));
    uint32_t* via = malloc(s_knopen * 4);                // langs welke weg je hier kwam: nummer * 2 + (kant < 0)
    Hoop* hoop = malloc((size_t)(g_wegen * 2 + 8) * sizeof(Hoop));
    int n = 0, uitn = 0;
    if (!d || !via || !hoop) { free(d); free(via); free(hoop); return 0; }
    for (uint32_t i = 0; i < s_knopen; i++) { d[i] = 1e18f; via[i] = UINT32_MAX; }
#define KOST(e) ((e)->L / tempo((e)->k))
    float la = 0, lb = 0;
    const Weg *A = &g_weg[ea], *B = &g_weg[eb];
    for (uint32_t i = 1; i <= qa; i++) la += hypotf(A->p[i].x - A->p[i - 1].x, A->p[i].z - A->p[i - 1].z);
    la += hypotf(ax - A->p[qa].x, az - A->p[qa].z);
    for (uint32_t i = 1; i <= qb; i++) lb += hypotf(B->p[i].x - B->p[i - 1].x, B->p[i].z - B->p[i - 1].z);
    lb += hypotf(bx - B->p[qb].x, bz - B->p[qb].z);
    d[A->b] = (A->L - la) / tempo(A->k); n = hoop_erbij(hoop, n, (Hoop){ d[A->b], A->b });
    if (!A->een) { d[A->a] = fminf(d[A->a], la / tempo(A->k)); n = hoop_erbij(hoop, n, (Hoop){ d[A->a], A->a }); }
    while (n && (d[B->a] > hoop[0].d || (!B->een && d[B->b] > hoop[0].d))) {
        const Hoop q = hoop_eraf(hoop, &n);
        if (q.d > d[q.k]) continue;
        for (uint32_t i = s_begin[q.k]; i < s_begin[q.k + 1]; i++) {
            const Weg* w = &g_weg[s_uit[i] >> 1];
            const bool terug = s_uit[i] & 1;
            if (!weg_mag(w, W_AUTO) || (w->een && terug)) continue;
            const uint32_t naar = terug ? w->a : w->b;
            const float nd = q.d + KOST(w);
            if (nd >= d[naar] || n >= (int)(g_wegen * 2 + 7)) continue;
            d[naar] = nd; via[naar] = s_uit[i];
            n = hoop_erbij(hoop, n, (Hoop){ nd, naar });
        }
    }
#undef KOST
    const float da = d[B->a] + lb / tempo(B->k), db = B->een ? 1e18f : d[B->b] + (B->L - lb) / tempo(B->k);
    if (fminf(da, db) < 1e17f) {
        // van achter naar voren opschrijven en dan omdraaien
        uint32_t k = da <= db ? B->a : B->b, stap = 0;
        uit[uitn][0] = bx; uit[uitn++][1] = bz;
        if (da <= db) for (int i = (int)qb; i >= 0 && uitn < max; i--) { uit[uitn][0] = B->p[i].x; uit[uitn++][1] = B->p[i].z; }
        else for (uint32_t i = qb + 1; i < B->n && uitn < max; i++) { uit[uitn][0] = B->p[i].x; uit[uitn++][1] = B->p[i].z; }
        while (via[k] != UINT32_MAX && uitn < max - 1 && stap++ < s_knopen) {
            const Weg* w = &g_weg[via[k] >> 1];
            const bool terug = via[k] & 1;
            for (uint32_t i = 1; i < w->n && uitn < max; i++) {
                const WegPunt p = w->p[terug ? i : w->n - 1 - i], v = { uit[uitn - 1][0], 0, uit[uitn - 1][1], 0 };
                if (i + 1 < w->n && hypotf(p.x - v.x, p.z - v.z) < 6) continue;   // een bocht hoeft niet op de centimeter
                uit[uitn][0] = p.x; uit[uitn++][1] = p.z;
            }
            k = terug ? w->b : w->a;
        }
        if (uitn < max) {
            const bool voor = k == A->b;
            for (int i = voor ? (int)A->n - 1 : 0; voor ? i > (int)qa : i <= (int)qa; i += voor ? -1 : 1) if (uitn < max - 1) { uit[uitn][0] = A->p[i].x; uit[uitn++][1] = A->p[i].z; }
            uit[uitn][0] = ax; uit[uitn++][1] = az;
        }
        for (int i = 0, j = uitn - 1; i < j; i++, j--) { const float a = uit[i][0], b = uit[i][1]; uit[i][0] = uit[j][0]; uit[i][1] = uit[j][1]; uit[j][0] = a; uit[j][1] = b; }
    }
    free(d); free(via); free(hoop);
    return uitn;
}
