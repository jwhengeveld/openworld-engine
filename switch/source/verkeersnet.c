#include "verkeersnet.h"
#include <math.h>
#include <stdint.h>
#include <string.h>
#include "wiskunde.h"

#define MAX_K (WLD_MAX_ROADS + 2000)
#define MAX_R (WLD_MAX_ROADS * 2)
static P2 s_k[MAX_K];
static int s_nk = 0, s_groot = 0;
static int s_begin[MAX_K + 1], s_naar[MAX_R];
static float s_len[MAX_R];
static uint8_t s_mee[MAX_K];          // hoort bij het grote geheel en ligt binnen de rand
static uint8_t s_kern[MAX_K];         // ook zonder doodlopende straten; daar lopen de banen over
static float s_afst[MAX_K];
static int s_vorig[MAX_K];
static const Wereld* s_w;

// ---- rooster ----
#define VAK 32.0f
#define R_X 96
#define R_Z 152
#define R_N (R_X * R_Z)
#define MAX_IN_VAK 120000
typedef struct { int begin[R_N + 1]; uint16_t wat[MAX_IN_VAK]; } Rooster;
static Rooster s_rw, s_rg;
static int s_vak_a[WLD_MAX_ROADS], s_vak_b[WLD_MAX_ROADS];  // hulp bij het bouwen
static int vx(float x) { const int i = (int)floorf(x / VAK) + R_X / 2; return i < 0 ? 0 : i >= R_X ? R_X - 1 : i; }
static int vz(float z) { const int i = (int)floorf(z / VAK) + R_Z / 2; return i < 0 ? 0 : i >= R_Z ? R_Z - 1 : i; }

static float seg_afst2(float px, float pz, float ax, float az, float bx, float bz) {
    const float dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz;
    const float t = ll > 0.0f ? clampf(((px - ax) * dx + (pz - az) * dz) / ll, 0.0f, 1.0f) : 0.0f;
    const float qx = px - ax - t * dx, qz = pz - az - t * dz;
    return qx * qx + qz * qz;
}
// Twee keer over alle dingen: eerst tellen, dan neerzetten.
static void rooster(Rooster* r, uint32_t n, bool wegen) {
    memset(r->begin, 0, sizeof(r->begin));
    for (int keer = 0; keer < 2; keer++) {
        for (uint32_t i = 0; i < n; i++) {
            float x0, z0, x1, z1;
            if (wegen) {
                const WldRoad* q = &s_w->roads[i];
                const float m = q->w * 0.5f + 8.0f;
                x0 = fminf(q->x0, q->x1) - m; x1 = fmaxf(q->x0, q->x1) + m; z0 = fminf(q->z0, q->z1) - m; z1 = fmaxf(q->z0, q->z1) + m;
            } else {
                const WldBldg* q = &s_w->bldgs[i];
                x0 = q->x - q->w * 0.5f - 8.0f; x1 = q->x + q->w * 0.5f + 8.0f; z0 = q->z - q->d * 0.5f - 8.0f; z1 = q->z + q->d * 0.5f + 8.0f;
            }
            const int ax = vx(x0), bx = vx(x1), az = vz(z0), bz = vz(z1);
            for (int z = az; z <= bz; z++) for (int x = ax; x <= bx; x++) {
                if (wegen && bx - ax + bz - az > 2) {
                    // lange schuine wegen horen alleen in de vakken waar ze langs komen
                    const WldRoad* q = &s_w->roads[i];
                    const float mx = (x - R_X / 2 + 0.5f) * VAK, mz = (z - R_Z / 2 + 0.5f) * VAK, m = VAK * 0.7072f + q->w * 0.5f + 8.0f;
                    if (seg_afst2(mx, mz, q->x0, q->z0, q->x1, q->z1) > m * m) continue;
                }
                const int v = z * R_X + x;
                if (!keer) r->begin[v + 1]++;
                else if (r->begin[v] < MAX_IN_VAK) r->wat[r->begin[v]++] = (uint16_t)i;
            }
        }
        if (!keer) for (int v = 0; v < R_N; v++) r->begin[v + 1] += r->begin[v];
    }
    // begin[v] staat nu op het einde van vak v: een plek opschuiven
    for (int v = R_N; v > 0; v--) r->begin[v] = r->begin[v - 1];
    r->begin[0] = 0;
    for (int v = 0; v <= R_N; v++) if (r->begin[v] > MAX_IN_VAK) r->begin[v] = MAX_IN_VAK;
}
float weg_afstand(float x, float z) {
    if (!s_w) return 0.0f;
    const int v = vz(z) * R_X + vx(x);
    float d = 8.0f;
    for (int i = s_rw.begin[v]; i < s_rw.begin[v + 1]; i++) {
        const WldRoad* q = &s_w->roads[s_rw.wat[i]];
        const float e = sqrtf(seg_afst2(x, z, q->x0, q->z0, q->x1, q->z1)) - q->w * 0.5f;
        if (e < d) { d = e; if (d <= 0.0f) return 0.0f; }
    }
    return d;
}
bool gebouw_duw(float* x, float* z, float straal, float* nx, float* nz) {
    if (!s_w) return false;
    const int v = vz(*z) * R_X + vx(*x);
    bool raak = false;
    for (int i = s_rg.begin[v]; i < s_rg.begin[v + 1]; i++) {
        const WldBldg* q = &s_w->bldgs[s_rg.wat[i]];
        const float hx = q->w * 0.5f, hz = q->d * 0.5f, dx = *x - q->x, dz = *z - q->z;
        const float cx = clampf(dx, -hx, hx), cz = clampf(dz, -hz, hz), ex = dx - cx, ez = dz - cz, dd = ex * ex + ez * ez;
        if (dd >= straal * straal) continue;
        if (dd > 1e-6f) {
            const float d = sqrtf(dd);
            *nx = ex / d; *nz = ez / d;
            *x += *nx * (straal - d); *z += *nz * (straal - d);
        } else if (hx - fabsf(dx) < hz - fabsf(dz)) { *nx = dx >= 0 ? 1.0f : -1.0f; *nz = 0; *x = q->x + *nx * (hx + straal); }
        else { *nx = 0; *nz = dz >= 0 ? 1.0f : -1.0f; *z = q->z + *nz * (hz + straal); }
        raak = true;
    }
    return raak;
}
float gebouw_ruimte(float x, float z, float meest) {
    const int v = vz(z) * R_X + vx(x);
    for (int i = s_w ? s_rg.begin[v] : 0; s_w && i < s_rg.begin[v + 1]; i++) {
        const WldBldg* q = &s_w->bldgs[s_rg.wat[i]];
        const float ex = fmaxf(fabsf(x - q->x) - q->w * 0.5f, 0.0f), ez = fmaxf(fabsf(z - q->z) - q->d * 0.5f, 0.0f);
        const float d = sqrtf(ex * ex + ez * ez);
        if (d < meest) meest = d;
    }
    return meest;
}
bool gebouw_tussen(float ax, float az, float bx, float bz) {
    const float l = hypotf(bx - ax, bz - az);
    const int n = (int)(l / 3.0f) + 1;
    for (int i = 1; i < n; i++) if (gebouw_ruimte(ax + (bx - ax) * i / n, az + (bz - az) * i / n, 1.5f) < 1.2f) return true;
    return false;
}

// ---- net ----
#define HASJ 32768
static int s_hasj[HASJ], s_keten[MAX_K];
static unsigned hasj(int x, int z) { return ((unsigned)x * 73856093u ^ (unsigned)z * 19349663u) & (HASJ - 1); }
// punten die binnen een halve meter van elkaar liggen zijn hetzelfde kruispunt
static int knoop(float x, float z) {
    const int cx = (int)floorf(x), cz = (int)floorf(z);
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++)
        for (int i = s_hasj[hasj(cx + a, cz + b)]; i >= 0; i = s_keten[i])
            if (fabsf(s_k[i].x - x) < 0.5f && fabsf(s_k[i].z - z) < 0.5f) return i;
    if (s_nk >= MAX_K) return -1;
    const unsigned h = hasj(cx, cz);
    s_k[s_nk] = (P2){x, z};
    s_keten[s_nk] = s_hasj[h];
    s_hasj[h] = s_nk;
    return s_nk++;
}
static int s_rij[MAX_K];

void vnet_bouw(const Wereld* w) {
    s_w = w;
    rooster(&s_rw, w->n_roads, true);
    rooster(&s_rg, w->n_bldgs, false);
    s_nk = 0;
    for (int i = 0; i < HASJ; i++) s_hasj[i] = -1;
    memset(s_begin, 0, sizeof(s_begin));
    for (uint32_t i = 0; i < w->n_roads; i++) {
        const int a = knoop(w->roads[i].x0, w->roads[i].z0), b = knoop(w->roads[i].x1, w->roads[i].z1);
        s_vak_a[i] = a; s_vak_b[i] = b;
        if (a < 0 || b < 0 || a == b) { s_vak_a[i] = -1; continue; }
        s_begin[a + 1]++; s_begin[b + 1]++;
    }
    for (int i = 0; i < s_nk; i++) s_begin[i + 1] += s_begin[i];
    for (uint32_t i = 0; i < w->n_roads; i++) {
        const int a = s_vak_a[i], b = s_vak_b[i];
        if (a < 0) continue;
        const float l = hypotf(s_k[a].x - s_k[b].x, s_k[a].z - s_k[b].z);
        s_len[s_begin[a]] = l; s_naar[s_begin[a]++] = b;
        s_len[s_begin[b]] = l; s_naar[s_begin[b]++] = a;
    }
    for (int i = s_nk; i > 0; i--) s_begin[i] = s_begin[i - 1];
    s_begin[0] = 0;
    // het grootste deel dat aan elkaar vast zit
    memset(s_mee, 0, sizeof(s_mee));
    int beste = -1;
    s_groot = 0;
    for (int ronde = 0; ronde < 2; ronde++) {
        for (int i = ronde ? (beste < 0 ? 0 : beste) : 0; i < (ronde ? (beste < 0 ? 0 : beste + 1) : s_nk); i++) {
            if (!ronde && s_mee[i]) continue;
            int kop = 0, eind = 0;
            const uint8_t merk = ronde ? 2 : 1;
            s_rij[eind++] = i; s_mee[i] = merk;
            while (kop < eind) {
                const int k = s_rij[kop++];
                for (int e = s_begin[k]; e < s_begin[k + 1]; e++) if (s_mee[s_naar[e]] != merk) { s_mee[s_naar[e]] = merk; s_rij[eind++] = s_naar[e]; }
            }
            if (!ronde && eind > s_groot) { s_groot = eind; beste = i; }
        }
    }
    s_groot = 0;
    for (int i = 0; i < s_nk; i++) {
        s_mee[i] = s_mee[i] == 2 && fabsf(s_k[i].x) < NET_RAND_X && fabsf(s_k[i].z) < NET_RAND_Z;
        s_groot += s_mee[i];
    }
    // telkens de losse eindjes eraf tot er alleen straten over zijn waar je door kunt rijden
    memcpy(s_kern, s_mee, sizeof(s_kern));
    for (int i = 0; i < s_nk; i++) for (int k = i; k >= 0 && s_kern[k];) {
        int n = 0, door = -1;
        for (int e = s_begin[k]; e < s_begin[k + 1]; e++) if (s_kern[s_naar[e]]) { n++; door = s_naar[e]; }
        if (n > 1) break;
        s_kern[k] = 0;
        k = door;
    }
}
const Wereld* vnet_van(void) { return s_w; }
int vnet_knopen(void) { return s_groot; }
P2 vnet_plek(int k) { return s_k[k]; }
int vnet_buur(int k, int i) {
    for (int e = s_begin[k]; e < s_begin[k + 1]; e++) if (s_mee[s_naar[e]] && i-- == 0) return s_naar[e];
    return -1;
}
static int dichtst(float x, float z, const uint8_t* mee) {
    float beste = 1e12f;
    int uit = -1;
    for (int i = 0; i < s_nk; i++) {
        if (!mee[i]) continue;
        const float dx = s_k[i].x - x, dz = s_k[i].z - z, d = dx * dx + dz * dz;
        if (d < beste) { beste = d; uit = i; }
    }
    return uit;
}
int vnet_dichtst(float x, float z) { return dichtst(x, z, s_mee); }

// Dijkstra met een stapel; straf maakt al gebruikte stukken duurder zodat een rondje geen heen en weer wordt
static struct { float d; int k; } s_hoop[MAX_R];
static uint8_t s_straf[MAX_K];
static void zoek(int van, int tot, const uint8_t* mee) {
    int n = 0;
    for (int i = 0; i < s_nk; i++) { s_afst[i] = 1e12f; s_vorig[i] = -1; }
    s_afst[van] = 0.0f;
    s_hoop[n].d = 0.0f; s_hoop[n++].k = van;
    while (n) {
        const float d = s_hoop[0].d;
        const int k = s_hoop[0].k;
        n--;
        for (int i = 0;;) {
            int c = i * 2 + 1;
            if (c >= n) { s_hoop[i] = s_hoop[n]; break; }
            if (c + 1 < n && s_hoop[c + 1].d < s_hoop[c].d) c++;
            if (s_hoop[c].d >= s_hoop[n].d) { s_hoop[i] = s_hoop[n]; break; }
            s_hoop[i] = s_hoop[c];
            i = c;
        }
        if (d > s_afst[k]) continue;
        if (k == tot) return;
        for (int e = s_begin[k]; e < s_begin[k + 1]; e++) {
            const int b = s_naar[e];
            if (!mee[b]) continue;
            const float nd = d + s_len[e] * (s_straf[b] ? 4.0f : 1.0f);
            if (nd >= s_afst[b] || n >= MAX_R) continue;
            s_afst[b] = nd; s_vorig[b] = k;
            int i = n++;
            while (i && s_hoop[(i - 1) / 2].d > nd) { s_hoop[i] = s_hoop[(i - 1) / 2]; i = (i - 1) / 2; }
            s_hoop[i].d = nd; s_hoop[i].k = b;
        }
    }
}
void vnet_wijs(int doel) { memset(s_straf, 0, sizeof(s_straf)); zoek(doel, -1, s_mee); }
int vnet_heen(int k) { return s_vorig[k]; }

static int s_pad[MAX_K];
static P2 s_ruw[ROUTE_MAX * 2], s_glad[ROUTE_MAX * 2];
// verdeelt een gesloten lijn in gelijke stappen; geeft het aantal punten
static int verdeel(const P2* a, int n, P2* uit, int meest) {
    float l = 0.0f;
    for (int i = 0; i < n; i++) l += hypotf(a[(i + 1) % n].x - a[i].x, a[(i + 1) % n].z - a[i].z);
    int m = (int)(l / ROUTE_STAP + 0.5f);
    if (m > meest) m = meest;
    if (m < 8) return 0;
    const float stap = l / m;
    float af = 0.0f;
    int i = 0;
    for (int j = 0; j < m; j++) {
        const float wil = j * stap;
        for (;;) {
            const P2 p = a[i % n], q = a[(i + 1) % n];
            const float s = hypotf(q.x - p.x, q.z - p.z);
            if (wil <= af + s || i >= n) {
                const float t = s > 0.0f ? clampf((wil - af) / s, 0.0f, 1.0f) : 0.0f;
                uit[j] = (P2){p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t};
                break;
            }
            af += s;
            i++;
        }
    }
    return m;
}
bool vnet_route(const BaanDef* b, Route* r) {
    memset(r, 0, sizeof(*r));
    if (s_groot < 4) return false;
    int vast[SG_MAX_PUNTEN], nv = 0, n = 0;
    // niet elk punt van een baan is nodig: om de 90 meter is genoeg om de goede straat te vinden
    for (int i = 0; i < b->n; i++) {
        if (nv && hypotf(b->p[i].x - s_k[vast[nv - 1]].x, b->p[i].z - s_k[vast[nv - 1]].z) < 90.0f) continue;
        const int k = dichtst(b->p[i].x, b->p[i].z, s_kern);
        if (k < 0 || (nv && vast[nv - 1] == k)) continue;
        // een plek waar je met een auto niet kunt komen (een plein, een pad) slaan we over
        if (hypotf(b->p[i].x - s_k[k].x, b->p[i].z - s_k[k].z) > 120.0f) continue;
        vast[nv++] = k;
    }
    while (nv > 1 && hypotf(s_k[vast[nv - 1]].x - s_k[vast[0]].x, s_k[vast[nv - 1]].z - s_k[vast[0]].z) < 60.0f) nv--;
    if (nv < 3) return false;
    // punten waar je alleen met een grote omweg komt vallen weg, het ergste eerst
    memset(s_straf, 0, sizeof(s_straf));
    while (nv > 3) {
        float om[SG_MAX_PUNTEN];
        for (int i = 0; i < nv; i++) {
            const int a = vast[i], c = vast[(i + 1) % nv];
            zoek(a, c, s_kern);
            om[i] = s_afst[c] - 1.6f * hypotf(s_k[a].x - s_k[c].x, s_k[a].z - s_k[c].z) - 60.0f;
        }
        int erg = 0;
        float meest = -1e9f;
        for (int i = 0; i < nv; i++) { const float o = om[i] + om[(i + nv - 1) % nv]; if (o > meest) { meest = o; erg = i; } }
        if (om[erg] <= 0.0f && om[(erg + nv - 1) % nv] <= 0.0f) break;
        memmove(vast + erg, vast + erg + 1, (size_t)(nv - erg - 1) * sizeof(int));
        nv--;
    }
    for (int i = 0; i < nv; i++) {
        const int van = vast[i], naar = vast[(i + 1) % nv];
        // van achter naar voren zoeken, dan staat het pad meteen in de goede volgorde
        zoek(naar, van, s_kern);
        if (s_afst[van] > 1e11f) return false;
        for (int k = van; k != naar && n < MAX_K; k = s_vorig[k]) { s_pad[n++] = k; s_straf[k] = 1; }
    }
    // zijstraatjes waar je alleen in en weer uit zou rijden eruit
    for (bool weg = true; weg && n > 4;) {
        weg = false;
        int m = 0;
        for (int i = 0; i < n; i++) {
            if (m >= 2 && s_pad[m - 2] == s_pad[i]) { m--; weg = true; continue; }
            if (m >= 1 && s_pad[m - 1] == s_pad[i]) { weg = true; continue; }
            s_pad[m++] = s_pad[i];
        }
        while (m > 4 && s_pad[0] == s_pad[m - 1]) { m--; weg = true; }
        while (m > 4 && s_pad[1] == s_pad[m - 1]) { memmove(s_pad, s_pad + 1, (size_t)(m - 1) * sizeof(int)); m -= 2; weg = true; }
        n = m;
    }
    if (n < 4) return false;
    static P2 lijn[MAX_K];
    for (int i = 0; i < n; i++) lijn[i] = s_k[s_pad[i]];
    int m = verdeel(lijn, n, s_ruw, ROUTE_MAX);
    if (!m) return false;
    // bochten afronden, zolang dat niet tegen een gebouw aan komt
    for (int keer = 0; keer < 3; keer++) {
        for (int i = 0; i < m; i++) {
            const P2 a = s_ruw[(i + m - 1) % m], c = s_ruw[i], d = s_ruw[(i + 1) % m];
            const P2 q = {(a.x + 2 * c.x + d.x) * 0.25f, (a.z + 2 * c.z + d.z) * 0.25f};
            s_glad[i] = gebouw_ruimte(q.x, q.z, 3.0f) >= fminf(gebouw_ruimte(c.x, c.z, 3.0f), 2.6f) ? q : c;
        }
        memcpy(s_ruw, s_glad, (size_t)m * sizeof(P2));
    }
    r->n = m;
    for (int i = 0; i < m; i++) {
        r->p[i] = s_ruw[i];
        r->half[i] = clampf(gebouw_ruimte(s_ruw[i].x, s_ruw[i].z, 5.5f) - 0.3f, 2.5f, 5.0f);
        r->lengte += hypotf(s_ruw[(i + 1) % m].x - s_ruw[i].x, s_ruw[(i + 1) % m].z - s_ruw[i].z);
    }
    if (r->lengte < 500.0f) { r->n = 0; return false; }  // dat is een blokje om, geen baan
    // de baan wordt niet opeens breder of smaller
    for (int keer = 0; keer < 2; keer++) for (int i = 0; i < m * 2; i++) {
        const int a = i % m, c = (i + 1) % m;
        if (r->half[c] > r->half[a] + 0.3f) r->half[c] = r->half[a] + 0.3f;
        const int d = m - 1 - a, e = (d + m - 1) % m;
        if (r->half[e] > r->half[d] + 0.3f) r->half[e] = r->half[d] + 0.3f;
    }
    for (int i = 0; i < m; i++) {
        // de bocht over 12 meter voor en achter dit punt
        const P2 a = r->p[(i + m - 3) % m], c = r->p[i], d = r->p[(i + 3) % m];
        const float h = fabsf(ang_diff(atan2f(c.x - a.x, c.z - a.z), atan2f(d.x - c.x, d.z - c.z)));
        const float straal = 3.0f * ROUTE_STAP / (h > 0.02f ? h : 0.02f);
        r->vaart[i] = clampf(sqrtf(16.0f * straal), 9.0f, 90.0f);
    }
    memset(r->tegen, 0, sizeof(r->tegen));
    for (int i = 0; i < m; i++) for (int j = i + 8; j < m; j++) {
        const float dx = r->p[i].x - r->p[j].x, dz = r->p[i].z - r->p[j].z;
        if (dx * dx + dz * dz > 81.0f || m - j + i < 8) continue;
        const P2 a = r->p[(i + 1) % m], b = r->p[(j + 1) % m];
        if ((a.x - r->p[i].x) * (b.x - r->p[j].x) + (a.z - r->p[i].z) * (b.z - r->p[j].z) < 0.0f)
            for (int d = -4; d <= 4; d++) r->tegen[(i + d + m) % m] = r->tegen[(j + d + m) % m] = 1;
    }
    // op tijd remmen: terugrekenen met 14 m/s2
    for (int i = m * 2 - 1; i >= 0; i--) {
        const int a = i % m, c = (i + 1) % m;
        const float v = sqrtf(r->vaart[c] * r->vaart[c] + 2.0f * 14.0f * ROUTE_STAP);
        if (r->vaart[a] > v) r->vaart[a] = v;
    }
    return true;
}
