#include "spel.h"
#include "extras.h"
#include <stdlib.h>
#include <string.h>
#include "geluid.h"
#include "wiskunde.h"

Wereld g_wereld;
SpelDef g_spel;
int g_mode = MODE_KART, g_players = 1, g_n_karts = 1;
Route g_route;
Thema g_thema = THEMA_DAG;
float g_time = 0.0f, g_flash = 0.0f, g_aftel = 0.0f;
bool g_afgelopen = false, g_zelf = false;
Kart g_karts[MAX_KARTS];
ItemBox g_boxes[MAX_BLOKKEN];
int g_n_boxes = 0;
Hazard g_haz[MAX_HAZARDS];
int g_haz_n = 0;
Proj g_proj[MAX_PROJ];
int g_proj_n = 0;
static float s_rest = 0.0f, s_einde_t = 0.0f, s_gepakt_t = 0.0f, s_zoek_t = 0.0f;
static int s_beurt = 0;
static uint32_t s_nieuw[MAX_SPELERS];

// Assen: x naar het oosten, y omhoog, z naar het zuiden. Een kart kijkt naar (sin h, cos h), en mat_look in tekenen.c
// neemt als rechterkant (-fz, fx) = (-cos h, sin h). Bij h = 0 (zuid) is rechts dus het westen, -x. Een grotere h draait
// de neus naar +x, dat is links. Stick naar rechts moet h daarom kleiner maken. test/schermen.c rekent dit na met de
// echte camera, voor de stick, het kruisje en elke losse Joy-Con.
#define STUURKANT -1.0f
#define KART_STRAAL 1.35f

static float route_richting(int i) {
    const Route* r = &g_route;
    const P2 a = r->p[i % r->n], b = r->p[(i + 2) % r->n];
    return atan2f(b.x - a.x, b.z - a.z);
}
static void zet_neer(Kart* k, float x, float z, float h) {
    float nx, nz;
    for (int i = 0; i < 3 && gebouw_duw(&x, &z, KART_STRAAL + 0.1f, &nx, &nz); i++) {}
    k->x = k->px = k->tx = x; k->z = k->pz = k->tz = z; k->h = k->ph = k->th = h;
    k->cam_d = 11.0f;
    k->cam_x = k->cam_px = k->tcx = x - sinf(h) * 11.0f; k->cam_z = k->cam_pz = k->tcz = z - cosf(h) * 11.0f; k->cam_y = 5.4f;
    k->v = 0.0f; k->vast_t = 0.0f; k->achteruit = 0.0f; k->draai = 0.0f;
}
static bool plek_vrij(int ik, float x, float z) {
    for (int j = 0; j < g_n_karts; j++) if (j != ik && hypotf(g_karts[j].x - x, g_karts[j].z - z) < 4.5f) return false;
    return true;
}
void spel_terug(int i) {
    Kart* k = &g_karts[i];
    if (g_mode == MODE_KART && g_route.n) {
        for (int n = 0; n < 12; n++) {
            const int j = (k->ri + g_route.n - n * 2) % g_route.n;
            if (n < 11 && !plek_vrij(i, g_route.p[j].x, g_route.p[j].z)) continue;
            zet_neer(k, g_route.p[j].x, g_route.p[j].z, route_richting(j));
            return;
        }
    }
    const int kn = vnet_dichtst(k->x, k->z);
    if (kn < 0) return;
    const P2 p = vnet_plek(kn);
    const int b = vnet_buur(kn, 0);
    zet_neer(k, p.x, p.z, b < 0 ? k->h : atan2f(vnet_plek(b).x - p.x, vnet_plek(b).z - p.z));
    k->pad_n = 0;
    k->knoop = kn;
    k->van_knoop = -1;
}
// Een knoop op ongeveer deze afstand, voor de andere auto's
static int knoop_op(float x, float z, float van, float tot) {
    for (int i = 0; i < 40; i++) {
        const float a = (float)(rand() % 628) * 0.01f, r = van + (tot - van) * (float)(rand() % 100) * 0.01f;
        const int k = vnet_dichtst(x + sinf(a) * r, z + cosf(a) * r);
        if (k >= 0 && hypotf(vnet_plek(k).x - x, vnet_plek(k).z - z) > van * 0.7f && plek_vrij(-1, vnet_plek(k).x, vnet_plek(k).z)) return k;
    }
    return vnet_dichtst(x, z);
}

void setup_race(void) {
    g_haz_n = 0; g_proj_n = 0; g_time = 0.0f; g_flash = 0.0f; g_n_boxes = 0;
    g_afgelopen = false; s_einde_t = s_gepakt_t = s_zoek_t = s_rest = 0.0f;
    memset(s_nieuw, 0, sizeof(s_nieuw));
    g_aftel = g_mode == MODE_KART ? 3.0f : 0.0f;
    memset(g_karts, 0, sizeof(g_karts));
    const Route* r = &g_route;
    for (int i = 0; i < g_n_karts; i++) g_karts[i].x = 1e6f;
    for (int i = 0; i < g_n_karts; i++) {
        Kart* k = &g_karts[i];
        k->is_human = i < g_players;
        k->lap = 1; k->rank = i + 1; k->knoop = k->van_knoop = -1;
        k->lijn = ((i * 5) % 7 - 3) / 3.0f;
        if (g_mode == MODE_KART) {
            const int j = r->n - 2 - (i / 2) * 2;
            const float h = route_richting(j), kant = (i % 2 ? 1.0f : -1.0f) * fminf(1.7f, r->half[j] - 1.1f);
            zet_neer(k, r->p[j].x - cosf(h) * kant, r->p[j].z + sinf(h) * kant, h);
            k->ri = j - r->n;  // onder nul: nog voor de streep
        } else if (k->is_human) {
            const int kn = vnet_dichtst(0, 0);
            const P2 p = kn >= 0 ? vnet_plek(kn) : (P2){0, 0};
            const int b = kn >= 0 ? vnet_buur(kn, 0) : -1;
            const float h = b >= 0 ? atan2f(vnet_plek(b).x - p.x, vnet_plek(b).z - p.z) : 0.0f;
            zet_neer(k, p.x - sinf(h) * 6.0f * i, p.z - cosf(h) * 6.0f * i, h);
        } else {
            const int kn = knoop_op(g_karts[0].x, g_karts[0].z, 140.0f, g_mode == MODE_POLICE ? 260.0f : 400.0f);
            const P2 p = kn >= 0 ? vnet_plek(kn) : (P2){0, 0};
            zet_neer(k, p.x, p.z, 0.0f);
            k->knoop = kn;
        }
    }
    if (g_mode == MODE_KART && g_spel.spullen) {
        g_n_boxes = clampf(r->lengte / 140.0f, 3, MAX_BLOKKEN);
        for (int i = 0; i < g_n_boxes; i++) {
            const int j = (int)((i + 0.5f) * r->n / g_n_boxes) % r->n;
            const float h = route_richting(j), kant = (i % 3 - 1) * (r->half[j] - 1.6f) * 0.6f;
            g_boxes[i] = (ItemBox){r->p[j].x - cosf(h) * kant, r->p[j].z + sinf(h) * kant, 0.0f};
        }
    }
}
bool spel_begin(const SpelDef* s, int baan, int spelers) {
    g_spel = *s;
    g_mode = s->soort;
    g_players = spelers;
    g_n_karts = spelers + s->anderen > MAX_KARTS ? MAX_KARTS : spelers + s->anderen;
    // in een race rijden altijd evenveel karts mee, met hoeveel spelers je ook bent
    if (g_mode == MODE_KART && s->anderen) g_n_karts = s->anderen + 1 > spelers ? s->anderen + 1 : spelers;
    g_route.n = 0;
    g_thema = THEMA_DAG;
    if (g_mode == MODE_KART) {
        if (baan < 0 || baan >= g_sg.n_banen || !vnet_route(&g_sg.banen[baan], &g_route)) return false;
        g_thema = g_sg.banen[baan].thema;
    }
    setup_race();
    return true;
}

static void tril(Kart* k, float sterk) { if (sterk > k->tril) k->tril = sterk; }

static void use_item(int idx) {
    Kart* k = &g_karts[idx];
    if (k->item == ITEM_NONE) return;
    int it = k->item; k->item = ITEM_NONE;
    float sx = sinf(k->h), cz = cosf(k->h);
    if (it == ITEM_PADDO) { k->boost_t = 2.0f; if (k->is_human) geluid_bel(0.25f); }
    else if (it == ITEM_BANAAN && g_haz_n < MAX_HAZARDS) g_haz[g_haz_n++] = (Hazard){k->x-sx*3.2f, k->z-cz*3.2f, 35.0f, idx};
    else if ((it == ITEM_GROEN || it == ITEM_ROOD) && g_proj_n < MAX_PROJ) g_proj[g_proj_n++] = (Proj){k->x+sx*3.0f, k->z+cz*3.0f, sx*48.0f, cz*48.0f, 4.5f, idx, it};
    else if (it == ITEM_STER) { k->star_t = 6.0f; if (k->is_human) geluid_bel(0.45f); }
    else if (it == ITEM_BLIKSEM) {
        g_flash = 0.75f; geluid_klap(0.35f);
        for (int j = 0; j < g_n_karts; j++) if (j != idx && g_karts[j].star_t <= 0.0f) { g_karts[j].shrink_t = 4.0f; g_karts[j].spin_t = 0.9f; tril(&g_karts[j], 0.7f); }
    }
}

// ---- de computer ----
static void stuur_race(Kart* k, float* sturen, float* gas) {
    const Route* r = &g_route;
    const int nu = ((k->ri % r->n) + r->n) % r->n;
    const int ver = nu + 2 + (int)((3.0f + fabsf(k->v) * 0.42f) / ROUTE_STAP);
    const float h = route_richting(ver), ruim = fmaxf(r->half[ver % r->n] - 1.6f, 0.0f);
    // komt er verkeer tegemoet, dan rechts houden, of links in een land waar dat hoort
    const float zij = g_uiterlijk.links ? -1.0f : 1.0f;
    const float kant = (r->tegen[ver % r->n] ? zij * (0.75f + 0.25f * k->lijn * zij) : k->lijn) * ruim;
    const float dx = r->p[ver % r->n].x - cosf(h) * kant - k->x, dz = r->p[ver % r->n].z + sinf(h) * kant - k->z;
    const float hoek = ang_diff(k->h, atan2f(dx, dz));
    *sturen = clampf(hoek * 2.6f, -1.0f, 1.0f);
    // wie achterligt mag iets harder, wie ver voor ligt iets zachter; zo blijft het een race
    const int achter = g_karts[0].lap * r->n + g_karts[0].ri - (k->lap * r->n + k->ri);
    const float top = g_sg.rijden.top * g_spel.vaart * (1.0f + clampf(achter / 400.0f, -0.08f, 0.10f)) * (1.0f - (float)(k - g_karts) * 0.008f);
    const float doel = fminf(top, r->vaart[(nu + 1 + (int)(fabsf(k->v) * 0.12f / ROUTE_STAP)) % r->n] * 1.02f) * (fabsf(hoek) > 0.9f ? 0.45f : 1.0f);
    *gas = k->v < doel ? 1.0f : k->v > doel * 1.08f ? -0.7f : 0.0f;
}
// Rijdt over de straten naar de volgende knoop.
static void stuur_straat(int i, Kart* k, float* sturen, float* gas) {
    const float top = g_sg.rijden.top * g_spel.vaart;
    *sturen = *gas = 0.0f;
    if (g_mode == MODE_POLICE) {
        int wie = 0;
        float beste = 1e9f;
        for (int j = 0; j < g_players; j++) { const float d = hypotf(g_karts[j].x - k->x, g_karts[j].z - k->z); if (d < beste) { beste = d; wie = j; } }
        const Kart* p = &g_karts[wie];
        // recht erop af als dat over straat kan, en van heel dichtbij altijd; anders over het net
        bool recht = beste < 45.0f && !gebouw_tussen(k->x, k->z, p->x, p->z);
        for (int a = 1; recht && beste > 12.0f && a < 5; a++) recht = weg_afstand(k->x + (p->x - k->x) * a * 0.2f, k->z + (p->z - k->z) * a * 0.2f) < 2.0f;
        if (recht) {
            const float voor = clampf(beste * 0.03f, 0.0f, 0.8f) * p->v;
            const float hoek = ang_diff(k->h, atan2f(p->x + sinf(p->h) * voor - k->x, p->z + cosf(p->h) * voor - k->z));
            *sturen = clampf(hoek * 2.4f, -1.0f, 1.0f);
            *gas = fabsf(hoek) > 1.4f && k->v > 9.0f ? -0.6f : 1.0f;
            k->pad_n = 0;
            k->knoop = -1;
            return;
        }
    }
    if (k->knoop < 0) k->knoop = vnet_dichtst(k->x, k->z);
    if (k->knoop < 0) return;
    P2 p = vnet_plek(k->knoop);
    float dx = p.x - k->x, dz = p.z - k->z, d = hypotf(dx, dz);
    if (d < 3.5f + fabsf(k->v) * 0.16f) {
        int volgende = -1;
        if (k->pad_n) { volgende = k->pad[0]; k->pad_n--; memmove(k->pad, k->pad + 1, (size_t)k->pad_n * sizeof(int)); }
        else {
            // kies een andere straat dan waar je vandaan komt; alleen aan het eind van een straat keer je om
            int n = 0, keus[12];
            for (int b; n < 12 && (b = vnet_buur(k->knoop, n)) >= 0; n++) keus[n] = b;
            for (int m = 0, begin = rand(); m < n; m++) { const int b = keus[(begin + m) % n]; if (b != k->van_knoop || n == 1) { volgende = b; break; } }
        }
        if (volgende >= 0 && volgende != k->knoop) { k->van_knoop = k->knoop; k->knoop = volgende; p = vnet_plek(volgende); dx = p.x - k->x; dz = p.z - k->z; d = hypotf(dx, dz); }
    }
    // rechts houden, behalve de politie
    if (g_mode == MODE_FREE && d > 8.0f) { p.x -= dz / d * -1.3f; p.z -= dx / d * 1.3f; dx = p.x - k->x; dz = p.z - k->z; }
    const float hoek = ang_diff(k->h, atan2f(dx, dz));
    float doel = top;
    const int na = k->pad_n ? k->pad[0] : -1;
    if (na >= 0 && d < 30.0f) {
        const float bocht = fabsf(ang_diff(atan2f(dx, dz), atan2f(vnet_plek(na).x - p.x, vnet_plek(na).z - p.z)));
        doel = fminf(doel, sqrtf(powf(clampf(26.0f - bocht * 12.0f, 7.0f, 26.0f), 2.0f) + 24.0f * d));
    } else if (na < 0) doel = fminf(doel, 8.0f + d * 0.7f);
    if (fabsf(hoek) > 0.7f) doel = fminf(doel, 7.0f);
    (void)i;
    *sturen = clampf(hoek * 2.6f, -1.0f, 1.0f);
    *gas = k->v < doel ? 1.0f : k->v > doel * 1.1f ? -0.8f : 0.0f;
}
// Om de beurt zoekt één politieauto de weg naar de dichtstbijzijnde speler; zo kost dat nooit veel in één beeld.
static void zoek_de_weg(void) {
    if (g_mode != MODE_POLICE || g_n_karts <= g_players) return;
    if ((s_zoek_t -= STAP) > 0.0f) return;
    s_zoek_t = 0.2f;
    const int i = g_players + s_beurt++ % (g_n_karts - g_players);
    Kart* k = &g_karts[i];
    int wie = 0;
    float beste = 1e9f;
    for (int j = 0; j < g_players; j++) { const float d = hypotf(g_karts[j].x - k->x, g_karts[j].z - k->z); if (d < beste) { beste = d; wie = j; } }
    const int doel = vnet_dichtst(g_karts[wie].x, g_karts[wie].z);
    if (k->knoop < 0) k->knoop = vnet_dichtst(k->x, k->z);
    if (doel < 0 || k->knoop < 0) return;
    vnet_wijs(doel);
    k->pad_n = 0;
    for (int n = vnet_heen(k->knoop); n >= 0 && k->pad_n < 16; n = vnet_heen(n)) k->pad[k->pad_n++] = n;
}

// ---- meetellen op de route ----
static void volg_route(Kart* k) {
    const Route* r = &g_route;
    const int nu = ((k->ri % r->n) + r->n) % r->n;
    int beste = 0;
    float bd = 1e9f;
    for (int d = -3; d <= 40; d++) {
        const P2 p = r->p[(nu + d + r->n) % r->n];
        const float a = hypotf(p.x - k->x, p.z - k->z) + (d > 12 ? 4.0f : 0.0f);
        if (a < bd) { bd = a; beste = d; }
    }
    if (bd > 26.0f) return;  // te ver van de baan: dat telt niet
    k->ri += beste;
    if (k->ri >= r->n) {
        k->ri -= r->n;
        if (k->ronde_t > 5.0f && (k->beste_t <= 0.0f || k->ronde_t < k->beste_t)) k->beste_t = k->ronde_t;
        k->ronde_t = 0.0f;
        k->lap++;
        if (k->lap > g_spel.ronden && !k->klaar) {
            k->klaar = true;
            k->lap = g_spel.ronden;
            k->eind_t = g_time;
            if (k->is_human) geluid_bel(0.45f);
        } else if (k->is_human) geluid_bel(0.2f);
    }
}

static void rijd(int i, float sturen, float gas, float rem, bool drift) {
    Kart* k = &g_karts[i];
    const Rijden* r = &g_sg.rijden;
    float top = r->top * (k->boost_t > 0 ? 1.4f : 1.0f) * (k->star_t > 0 ? 1.25f : 1.0f) * (k->shrink_t > 0 ? 0.65f : 1.0f);
    // naast de weg gaat het langzamer; op de baan van de race telt de volle breedte
    float naast = weg_afstand(k->x, k->z);
    if (g_mode == MODE_KART && naast > 0.0f) {
        const int nu = ((k->ri % g_route.n) + g_route.n) % g_route.n;
        naast = fminf(naast, hypotf(g_route.p[nu].x - k->x, g_route.p[nu].z - k->z) - g_route.half[nu]);
    }
    const bool gras = naast > 1.2f;
    if (gras && !k->op_gras && k->v > 8.0f) tril(k, 0.35f);
    if (gras && k->v > 5.0f) tril(k, 0.12f);
    k->op_gras = gras;
    if (gras && k->star_t <= 0.0f) top *= r->gras;

    if (k->spin_t > 0.0f) { k->h += STAP * 7.5f; k->v *= expf(-2.5f * STAP); }
    else {
        if (gas > 0.02f && k->v < top) k->v += gas * r->gas * (1.25f - 0.6f * clampf(k->v / top, 0.0f, 1.0f)) * STAP;
        if (rem > 0.02f) {
            if (k->v > 14.0f && rem > 0.8f) tril(k, 0.18f);
            k->v -= rem * (k->v > 0.0f ? r->rem : r->gas * 0.6f) * STAP;
        }
        if (gas <= 0.02f && rem <= 0.02f) k->v *= expf(-r->uitrol * STAP);
        if (k->boost_t > 0.0f && k->v < top) k->v += 24.0f * STAP;
        if (k->v > top) k->v = fmaxf(top, k->v - 30.0f * STAP);
        if (k->v < -9.0f) k->v = -9.0f;
        // de neus volgt de stick met een korte aanloop, dat stuurt rustiger dan meteen vol
        k->draai += (sturen - k->draai) * (1.0f - expf(-14.0f * STAP));
        const float vv = fabsf(k->v);
        const float bocht = (drift ? r->driften : r->sturen) * clampf(vv / 9.0f, 0.0f, 1.0f) * (1.0f - 0.35f * clampf(vv / 45.0f, 0.0f, 1.0f)) * (k->v >= 0 ? 1.0f : -1.0f);
        k->h += k->draai * bocht * STAP;
    }
    if (drift && fabsf(k->v) > 10.0f && fabsf(sturen) > 0.15f) { k->drifting = true; k->drift_t += STAP; }
    else {
        if (k->drifting && k->drift_t > 0.6f) {
            k->boost_t = (k->drift_t > 1.8f) ? 1.6f : (k->drift_t > 1.1f ? 1.05f : 0.65f);
            if (k->is_human) geluid_bel(0.22f);
            tril(k, 0.45f);
        }
        k->drifting = false; k->drift_t = 0.0f;
    }
    k->x = clampf(k->x + sinf(k->h) * k->v * STAP, -NET_RAND_X, NET_RAND_X);
    k->z = clampf(k->z + cosf(k->h) * k->v * STAP, -NET_RAND_Z, NET_RAND_Z);
    float nx, nz;
    if (gebouw_duw(&k->x, &k->z, KART_STRAAL, &nx, &nz)) {
        // recht erop is een klap, schuin erlangs is schuren
        const float raak = -(sinf(k->h) * nx + cosf(k->h) * nz) * (k->v >= 0 ? 1.0f : -1.0f);
        if (raak > 0.0f) {
            const float hard = raak * fabsf(k->v);
            if (hard > 5.0f) { tril(k, clampf(hard / 24.0f, 0.3f, 1.0f)); if (k->is_human) geluid_klap(0.14f); }
            k->v *= 1.0f - 0.55f * raak * raak - 0.02f;
            // schuin tegen een muur: de neus draait vanzelf langs de muur
            if (raak < 0.85f && k->v > 0.0f) {
                float lx = -nz, lz = nx;
                if (lx * sinf(k->h) + lz * cosf(k->h) < 0.0f) { lx = -lx; lz = -lz; }
                k->h += ang_diff(k->h, atan2f(lx, lz)) * 0.12f;
            }
        }
    }
}
static void karts_tegen_elkaar(void) {
    for (int i = 0; i < g_n_karts; i++) for (int j = i + 1; j < g_n_karts; j++) {
        Kart *a = &g_karts[i], *b = &g_karts[j];
        const float dx = b->x - a->x, dz = b->z - a->z, dd = dx * dx + dz * dz, m = KART_STRAAL * 2.0f;
        if (dd >= m * m || dd < 1e-4f) continue;
        const float d = sqrtf(dd), nx = dx / d, nz = dz / d, over = (m - d) * 0.5f;
        a->x -= nx * over; a->z -= nz * over; b->x += nx * over; b->z += nz * over;
        const float va = (sinf(a->h) * nx + cosf(a->h) * nz) * a->v, vb = (sinf(b->h) * nx + cosf(b->h) * nz) * b->v, klap = va - vb;
        if (klap <= 0.0f) continue;
        a->v -= klap * 0.5f * (sinf(a->h) * nx + cosf(a->h) * nz);
        b->v += klap * 0.5f * (sinf(b->h) * nx + cosf(b->h) * nz);
        if (klap > 3.0f) { tril(a, clampf(klap / 20.0f, 0.2f, 0.8f)); tril(b, clampf(klap / 20.0f, 0.2f, 0.8f)); if (a->is_human || b->is_human) geluid_klap(0.1f); }
        if (a->star_t > 0.0f && b->star_t <= 0.0f) b->spin_t = 1.2f;
        if (b->star_t > 0.0f && a->star_t <= 0.0f) a->spin_t = 1.2f;
    }
}
static void camera(Kart* k) {
    // staat er een gebouw achter de kart, dan schuift de camera naar voren
    float d = 10.6f + clampf(fabsf(k->v) * 0.08f, 0.0f, 3.0f);
    for (float a = 4.0f; a < d; a += 1.5f) if (gebouw_ruimte(k->x - sinf(k->h) * a, k->z - cosf(k->h) * a, 1.0f) < 0.7f) { d = a - 1.0f; break; }
    k->cam_d += (d - k->cam_d) * (1.0f - expf((d < k->cam_d ? -14.0f : -3.0f) * STAP));
    const float tx = k->x - sinf(k->h) * k->cam_d, tz = k->z - cosf(k->h) * k->cam_d, lk = 1.0f - expf(-10.0f * STAP);
    k->cam_x += (tx - k->cam_x) * lk; k->cam_z += (tz - k->cam_z) * lk;
    k->cam_y = 5.4f + clampf((10.0f - k->cam_d) * 0.35f, 0.0f, 2.2f);
}

static void spullen(void) {
    for (int i = g_haz_n - 1; i >= 0; i--) {
        g_haz[i].life -= STAP; bool rem = g_haz[i].life <= 0.0f;
        for (int j = 0; !rem && j < g_n_karts; j++) {
            if (j == g_haz[i].owner && g_haz[i].life > 33.5f) continue;
            if (hypotf(g_karts[j].x - g_haz[i].x, g_karts[j].z - g_haz[i].z) < 2.4f) {
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.4f; tril(&g_karts[j], 0.8f); if (g_karts[j].is_human) geluid_klap(0.25f); }
                rem = true;
            }
        }
        if (rem) g_haz[i] = g_haz[--g_haz_n];
    }
    for (int i = g_proj_n - 1; i >= 0; i--) {
        Proj* p = &g_proj[i]; p->life -= STAP;
        if (p->kind == ITEM_ROOD) {
            // volgt de kart die net voor de gooier ligt
            int tgt = -1;
            for (int j = 0; j < g_n_karts; j++) if (j != p->owner && g_karts[j].rank == g_karts[p->owner].rank - 1) tgt = j;
            if (tgt >= 0) {
                float dx = g_karts[tgt].x - p->x, dz = g_karts[tgt].z - p->z, d = hypotf(dx, dz);
                if (d < 0.1f) d = 0.1f;
                if (d < 60.0f) { p->vx += (dx/d*48.0f - p->vx)*0.1f; p->vz += (dz/d*48.0f - p->vz)*0.1f; }
            }
        }
        p->x += p->vx*STAP; p->z += p->vz*STAP;
        bool rem = p->life <= 0.0f;
        float nx, nz;
        if (gebouw_duw(&p->x, &p->z, 0.6f, &nx, &nz)) {
            // een groen schild kaatst, een rood breekt
            if (p->kind == ITEM_ROOD) rem = true;
            else { const float n = 2.0f * (p->vx * nx + p->vz * nz); p->vx -= n * nx; p->vz -= n * nz; }
        }
        for (int j = 0; !rem && j < g_n_karts; j++) {
            if (j == p->owner && p->life > 4.0f) continue;
            if (hypotf(g_karts[j].x - p->x, g_karts[j].z - p->z) < 2.6f) {
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.4f; tril(&g_karts[j], 1.0f); if (g_karts[j].is_human) geluid_klap(0.25f); }
                rem = true;
            }
        }
        if (rem) g_proj[i] = g_proj[--g_proj_n];
    }
}
static int stand_van(const Kart* k) { return k->klaar ? 2000000 - (int)(k->eind_t * 60.0f) : k->lap * g_route.n + k->ri; }

void step_game(const Invoer in[MAX_SPELERS]) {
    for (int i = 0; i < g_n_karts; i++) {
        Kart* k = &g_karts[i];
        k->px = k->x; k->pz = k->z; k->ph = k->h; k->cam_px = k->cam_x; k->cam_pz = k->cam_z;
    }
    if (g_aftel > 0.0f) {
        const int was = (int)ceilf(g_aftel);
        g_aftel -= STAP;
        if ((int)ceilf(g_aftel) != was) geluid_bel(g_aftel <= 0.0f ? 0.4f : 0.15f);
        for (int i = 0; i < g_n_karts; i++) camera(&g_karts[i]);
        geluid_stap(0.0f, false);
        return;
    }
    if (g_aftel > -2.0f) g_aftel -= STAP;
    g_time += STAP;
    if (g_flash > 0.0f) g_flash = clampf(g_flash - STAP * 2.0f, 0.0f, 1.0f);
    for (int i = 0; i < g_n_boxes; i++) if (g_boxes[i].resp > 0.0f) g_boxes[i].resp -= STAP;
    zoek_de_weg();

    for (int i = 0; i < g_n_karts; i++) {
        Kart* k = &g_karts[i];
        if (k->boost_t > 0.0f) k->boost_t -= STAP;
        if (k->spin_t > 0.0f)  k->spin_t  -= STAP;
        if (k->star_t > 0.0f)  k->star_t  -= STAP;
        if (k->shrink_t > 0.0f) k->shrink_t -= STAP;
        k->ronde_t += STAP;

        float steer = 0.0f, gas = 0.0f, rem = 0.0f; bool drift = false;
        const bool zelf = k->is_human && !k->klaar && !g_zelf;
        if (zelf) {
            const uint32_t held = in[i].vast;
            steer = stuurcurve(in[i].x, k->v);
            if (held & K_LINKS) steer = -1.0f;
            if (held & K_RECHTS) steer = 1.0f;
            steer *= STUURKANT;
            gas = in[i].gas; rem = in[i].rem;
            drift = (held & (K_R | K_SR)) != 0;
            if (in[i].nieuw & (K_L | K_SL | K_X | K_Y)) use_item(i);
            k->kijk = in[i].kijk;
        } else {
            float g;
            if (g_mode == MODE_KART) stuur_race(k, &steer, &g); else stuur_straat(i, k, &steer, &g);
            gas = g > 0 ? g : 0; rem = g < 0 ? -g : 0;
            if (k->item != ITEM_NONE && ((int)(g_time * 60.0f) + i * 97) % 240 == 0) use_item(i);
            k->kijk = 0.0f;
            // staat hij stil terwijl hij wil rijden, dan zit hij vast: eerst een stukje achteruit, en helpt dat niet dan terug op de weg
            if (k->achteruit > 0.0f) { k->achteruit -= STAP; steer = -steer; gas = 0.0f; rem = 1.0f; }
            else if (fabsf(k->v) < 2.0f && k->spin_t <= 0.0f && gas > 0.0f) {
                const float was = k->vast_t;
                k->vast_t += STAP;
                if (was < 0.5f && k->vast_t >= 0.5f) k->achteruit = 0.8f;
            } else if (fabsf(k->v) > 4.0f) k->vast_t = 0.0f;
            const Kart* p = &g_karts[0];
            if (k->vast_t > 1.5f && !(g_mode == MODE_POLICE && hypotf(p->x - k->x, p->z - k->z) < 8.0f)) { spel_terug(i); k->v = 4.0f; }
        }
        rijd(i, steer, gas, rem, drift);
        if (g_mode == MODE_KART) {
            volg_route(k);
            for (int b = 0; b < g_n_boxes; b++) {
                if (g_boxes[b].resp <= 0.0f && hypotf(g_boxes[b].x - k->x, g_boxes[b].z - k->z) < 2.6f) {
                    g_boxes[b].resp = 5.0f;
                    if (k->item == ITEM_NONE && !k->klaar) { k->item = 1 + (rand() % 6); if (k->is_human) geluid_bel(0.30f); }
                }
            }
        }
    }
    karts_tegen_elkaar();
    for (int i = 0; i < g_n_karts; i++) if (i < g_players) camera(&g_karts[i]);
    spullen();
    if (g_mode == MODE_KART) {
        bool binnen = true;
        for (int i = 0; i < g_n_karts; i++) {
            int r = 1; const int ik = stand_van(&g_karts[i]);
            for (int j = 0; j < g_n_karts; j++) { const int hij = stand_van(&g_karts[j]); if (j != i && (hij > ik || (hij == ik && j < i))) r++; }
            g_karts[i].rank = r;
            if (g_karts[i].is_human && !g_karts[i].klaar) binnen = false;
        }
        s_einde_t = binnen ? s_einde_t + STAP : 0.0f;
        if (s_einde_t > 3.0f) g_afgelopen = true;
    } else if (g_mode == MODE_POLICE && !g_afgelopen) {
        // gepakt: een politieauto naast je terwijl je bijna stilstaat
        bool klem = false;
        for (int i = 0; i < g_players; i++) for (int j = g_players; j < g_n_karts; j++)
            if (fabsf(g_karts[i].v) < 4.0f && hypotf(g_karts[i].x - g_karts[j].x, g_karts[i].z - g_karts[j].z) < 5.0f) klem = true;
        s_gepakt_t = klem ? s_gepakt_t + STAP : fmaxf(0.0f, s_gepakt_t - STAP);
        if (s_gepakt_t > 1.8f) { g_afgelopen = true; geluid_klap(0.35f); }
    }
    geluid_stap(fabsf(g_karts[0].v), g_karts[0].boost_t > 0.0f);
}

int spel_tijd(float dt, const Invoer in[MAX_SPELERS]) {
    Invoer hier[MAX_SPELERS];
    memcpy(hier, in, sizeof(hier));
    // een druk op een knop gaat nooit verloren, ook niet in een beeld zonder stap
    for (int i = 0; i < MAX_SPELERS; i++) { s_nieuw[i] |= in[i].nieuw; hier[i].nieuw = s_nieuw[i]; }
    s_rest += dt > 0.1f ? 0.1f : dt;
    int n = 0;
    while (s_rest >= STAP && n < 6) {
        step_game(hier);
        s_rest -= STAP;
        n++;
        for (int i = 0; i < MAX_SPELERS; i++) { hier[i].nieuw = 0; s_nieuw[i] = 0; }
    }
    if (n == 6) s_rest = 0.0f;
    const float a = s_rest / STAP;
    for (int i = 0; i < g_n_karts; i++) {
        Kart* k = &g_karts[i];
        k->tx = k->px + (k->x - k->px) * a; k->tz = k->pz + (k->z - k->pz) * a; k->th = k->ph + ang_diff(k->ph, k->h) * a;
        k->tcx = k->cam_px + (k->cam_x - k->cam_px) * a; k->tcz = k->cam_pz + (k->cam_z - k->cam_pz) * a;
    }
    return n;
}
