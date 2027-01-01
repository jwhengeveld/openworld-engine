// Karten (1-4 spelers splitscreen, Mario Kart-stijl): 8 karts op een baan door de stad,
// met native controllersteun voor P1..P4 (Pro / Dual Joy-Con / Handheld / GC / losse Joy-Con),
// 5 power-ups (Turbo, Schild, Banaan, Ster, Bliksem), Perfect Start, drift-lading en live circuit-minimap.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "kart.h"
#include "leven.h"
#include "rijtuig.h"
#include "schilder.h"
#include "speler.h"
#include "tekenen.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <math.h>
#include <stdio.h>
#include <string.h>

#define KARTS 8
#define TOP 23.5f
#define TREK 13.0f
#define SCHILDEN_MAX 12
#define BANANEN_MAX 24

enum { ITEM_GEEN = 0, ITEM_TURBO = 1, ITEM_SCHILD = 2, ITEM_BANAAN = 3, ITEM_STER = 4, ITEM_BLIKSEM = 5 };

typedef struct { float x, y, z, vx, vz, leven; int eigenaar, kaats; bool aan; } Schild;
typedef struct { float x, y, z, leven; int eigenaar; bool aan; } Banaan;

static int s_mensen = 1;
static Kart s_k[KARTS];
static float s_klaar[KARTS], s_wegM[128], s_wegK[64], s_ronde_t[4], s_beste_t[4];
static int s_vorig[KARTS], s_gas_start[4];
static float s_cam_h[4], s_cam_fov[4], s_flits;
static char s_melding[4][48];
static float s_melding_t[4];
static Schild s_schild[SCHILDEN_MAX];
static Banaan s_banaan[BANANEN_MAX];
static uint32_t s_rng = 0x51a7c31du;

static const Baan* s_b;
static float s_wacht, s_tijd, s_route;
static bool s_goed, s_alle_klaar;

static const Kleur SPELER_KL[4] = {
    { 0.94f, 0.27f, 0.27f, 1.0f }, // P1 Rood
    { 0.22f, 0.74f, 0.97f, 1.0f }, // P2 Blauw
    { 0.96f, 0.73f, 0.11f, 1.0f }, // P3 Geel
    { 0.12f, 0.66f, 0.44f, 1.0f }, // P4 Groen
};
#define DONKER_GLAS ((Kleur){ 0.03f, 0.07f, 0.16f, 0.80f })
#define WIT RGB(0xFFFFFF)
#define GEEL RGB(0xF4B91D)
#define GOUD RGB(0xFFD54F)
#define ZILVER RGB(0xD8E2EC)
#define BRONS RGB(0xDF9155)
#define GROEN_S RGB(0x22C55E)
#define ORANJE RGB(0xFB923C)
#define PAARS RGB(0xC084FC)
#define CYAAN RGB(0x38BDF8)

void taak_kart_spelers(int n) { s_mensen = n < 1 ? 1 : n > MAX_SPELERS ? MAX_SPELERS : n; }
int taak_kart_aantal(void) { return s_mensen; }

static uint32_t rnd(void) {
    s_rng = s_rng * 1664525u + 1013904223u;
    return s_rng >> 8;
}
static float ver(int i) { return (float)s_k[i].ronde * g_baan.L + s_k[i].s; }
static int plaats_van(int idx) {
    int n = 1;
    for (int i = 0; i < KARTS; i++) {
        if (i == idx) continue;
        if (s_klaar[i] > 0 && (s_klaar[idx] <= 0 || s_klaar[i] < s_klaar[idx])) n++;
        else if (s_klaar[i] <= 0 && s_klaar[idx] <= 0 && ver(i) > ver(idx)) n++;
    }
    return n;
}
static void meld(int p, float t, const char* tekst) {
    if (p < 0 || p >= 4) return;
    snprintf(s_melding[p], sizeof(s_melding[p]), "%s", tekst);
    s_melding_t[p] = t;
}
static int kies_item(int rang) {
    const uint32_t r = rnd() % 100;
    if (rang <= 2) return r < 45 ? ITEM_BANAAN : r < 80 ? ITEM_SCHILD : ITEM_TURBO;
    if (rang <= 5) return r < 35 ? ITEM_TURBO : r < 68 ? ITEM_SCHILD : r < 88 ? ITEM_BANAAN : ITEM_STER;
    return r < 38 ? ITEM_TURBO : r < 68 ? ITEM_STER : r < 88 ? ITEM_BLIKSEM : ITEM_SCHILD;
}
static const char* item_naam(int item) {
    switch (item) {
        case ITEM_TURBO: return "TURBO";
        case ITEM_SCHILD: return "SCHILD";
        case ITEM_BANAAN: return "BANAAN";
        case ITEM_STER: return "STER";
        case ITEM_BLIKSEM: return "BLIKSEM";
        default: return "";
    }
}
static bool plek(int k, float* x, float* z) {
    *x = g_kaart.kart[k].p[0];
    *z = g_kaart.kart[k].p[1];
    return true;
}
static void volg(void) {
    const Kart* k = &s_k[0];
    g_ik.x = k->x; g_ik.y = k->y; g_ik.z = k->z; g_ik.h = k->h; g_ik.v = k->v;
    g_ik.vx = cosf(k->h) * k->v; g_ik.vz = -sinf(k->h) * k->v;
    g_ik.draai = k->draai * -0.6f; g_ik.gas = 0.4f; g_ik.slip = k->drift ? 0.7f : 0;
}
static void begin(int nr) {
    s_b = &g_kaart.kart[nr];
    s_goed = rijtuig_baan(nr);
    if (!s_goed) { uitslag(s_b->naam, "Deze baan is er nog niet. Werk de stad bij."); return; }
    memset(s_k, 0, sizeof(s_k));
    memset(s_klaar, 0, sizeof(s_klaar));
    memset(s_wegM, 0, sizeof(s_wegM));
    memset(s_wegK, 0, sizeof(s_wegK));
    memset(s_schild, 0, sizeof(s_schild));
    memset(s_banaan, 0, sizeof(s_banaan));
    memset(s_melding, 0, sizeof(s_melding));
    memset(s_melding_t, 0, sizeof(s_melding_t));
    memset(s_ronde_t, 0, sizeof(s_ronde_t));
    memset(s_beste_t, 0, sizeof(s_beste_t));
    memset(s_gas_start, 0, sizeof(s_gas_start));

    // Mensen starten samen achteraan in het veld; AI ervoor
    for (int i = 0; i < KARTS; i++) {
        const int pos = i < s_mensen ? (KARTS - s_mensen + i) : (i - s_mensen);
        kart_zet(&s_k[i], 6.0f - 2.6f * (float)pos, pos & 1 ? 1.85f : -1.85f);
        s_k[i].tempo = i < s_mensen ? 1.0f : (0.985f - 0.012f * (float)i);
        s_k[i].mens = i < s_mensen;
        s_k[i].ronde = s_k[i].s > g_baan.L * 0.5f ? -1 : 0;
        s_vorig[i] = s_k[i].i;
        if (i < 4) { s_cam_h[i] = s_k[i].h; s_cam_fov[i] = s_mensen == 2 ? 64.0f : 58.0f; }
    }
    s_wacht = 4.0f;
    s_tijd = s_route = s_flits = 0.0f;
    s_alle_klaar = false;
    s_rng ^= (uint32_t)(nr * 977 + s_mensen * 131 + 17);
    speler_ander("mini21", 3.3f, 1.25f, 1.12f, -0.1f);
    volg();
    if (s_mensen == 1) zeg(4.0f, "ZR gas   B drift   A item   X terug op baan");
    else zeg_kop("%s", "");
}
static void stop(void) {
    rijtuig_baan(-1);
    s_goed = false;
    speler_uit_ander();
}
static int kart_schermen(void) { return s_goed ? s_mensen : 1; }
static void kart_focus(int beeld, float* x, float* z, float* vx, float* vz) {
    const int p = s_mensen > 1 ? (beeld % s_mensen) : 0;
    const Kart* k = &s_k[p];
    *x = k->x; *z = k->z; *vx = cosf(k->h) * k->v; *vz = -sinf(k->h) * k->v;
}
static bool kart_kijk(int speler, void* kijk_uit, float dt) {
    if (!s_goed || speler < 0 || speler >= s_mensen) return false;
    Kijk* out = (Kijk*)kijk_uit;
    const Kart* k = &s_k[speler];
    const float hd = remainderf(k->h - s_cam_h[speler], 2.0f * PI_F);
    s_cam_h[speler] += hd * (1.0f - expf(-dt * 8.5f));
    const float basis_fov = s_mensen == 2 ? 64.0f : s_mensen >= 3 ? 60.0f : 56.0f;
    const float doel_fov = basis_fov + (k->boost > 0 || k->ster > 0 ? 7.0f : clampf(fabsf(k->v) / TOP, 0, 1) * 3.0f);
    s_cam_fov[speler] += (doel_fov - s_cam_fov[speler]) * (1.0f - expf(-dt * 6.5f));

    const float ch = k->ogen ? k->h : s_cam_h[speler];
    const float co = cosf(ch), si = -sinf(ch);
    out->tijd = s_tijd + s_wacht;
    out->hoek = s_cam_fov[speler];
    out->auto_ = true;
    out->speler = (Plek){ k->x, k->y, k->z };
    if (k->ogen) {
        out->oog = (Plek){ k->x + co * 0.2f, k->y + 1.15f, k->z + si * 0.2f };
        out->doel = (Plek){ k->x + co * 12.0f, k->y + 1.0f, k->z + si * 12.0f };
    } else {
        const float ver_af = s_mensen == 2 ? 4.9f : 4.4f;
        const float hoog = s_mensen == 2 ? 2.15f : 2.35f;
        out->oog = (Plek){ k->x - co * ver_af, k->y + hoog, k->z - si * ver_af };
        out->doel = (Plek){ k->x + co * 5.2f, k->y + 0.85f, k->z + si * 5.2f };
    }
    return true;
}

static KartStuur denk(int i) {
    const Kart* k = &s_k[i];
    const int d = 3 + (int)(k->v * 0.26f);
    const float* p = g_baan.r[(k->i + d) % g_baan.n];
    float bocht = 0, kant = sinf((float)i * 2.1f + k->s * 0.012f) * (p[R_W] - 1.3f) * 0.7f;
    for (int j = 2; j < 5 + (int)(k->v * 0.7f); j++) bocht = fmaxf(bocht, fabsf(g_baan.r[(k->i + j) % g_baan.n][R_K]));
    for (int j = 0; j < KARTS; j++) {
        const float a = ver(j) - ver(i);
        if (j != i && a > 0.5f && a < 9 && fabsf(s_k[j].opzij - k->opzij) < 1.5f && s_k[j].v < k->v + 1)
            kant = clampf(s_k[j].opzij + (s_k[j].opzij > 0 ? -2.3f : 2.3f), -p[R_W] + 0.9f, p[R_W] - 0.9f);
    }
    const float x = p[R_X] + sinf(p[R_H]) * kant, z = p[R_Z] + cosf(p[R_H]) * kant;
    const float h = remainderf(atan2f(-(z - k->z), x - k->x) - k->h, 2.0f * PI_F);
    const float mag = fminf(60.0f, 1.22f / fmaxf(0.001f, bocht));
    return (KartStuur){ clampf(-h * 2.6f, -1, 1), k->v < mag ? 1 : 0, k->v > mag + 2.5f ? 1 : 0, false };
}

static void spin_kart(Kart* k) {
    if (k->ster > 0 || k->rust > 0 || k->spin > 0) return;
    k->spin = 1.35f;
    k->drift = 0;
    k->lading = 0;
    k->v *= 0.35f;
    k->klap = fmaxf(k->klap, 8.0f);
}

static void gebruik_item(int idx) {
    Kart* k = &s_k[idx];
    const int item = k->item;
    if (!item || k->rol_t > 0) return;
    k->item = ITEM_GEEN;
    const float co = cosf(k->h), si = -sinf(k->h);
    if (item == ITEM_TURBO) {
        kart_boost(k, 1.55f);
        meld(idx, 1.2f, "TURBO!");
    } else if (item == ITEM_SCHILD) {
        for (int i = 0; i < SCHILDEN_MAX; i++) {
            if (s_schild[i].aan) continue;
            s_schild[i] = (Schild){ k->x + co * 1.9f, k->y + 0.55f, k->z + si * 1.9f, co * 39.0f, si * 39.0f, 6.5f, idx, 3, true };
            meld(idx, 1.1f, "SCHILD!");
            break;
        }
    } else if (item == ITEM_BANAAN) {
        for (int i = 0; i < BANANEN_MAX; i++) {
            if (s_banaan[i].aan) continue;
            s_banaan[i] = (Banaan){ k->x - co * 2.0f, k->y + 0.35f, k->z - si * 2.0f, 35.0f, idx, true };
            meld(idx, 1.1f, "BANAAN!");
            break;
        }
    } else if (item == ITEM_STER) {
        k->ster = 4.5f;
        kart_boost(k, 1.0f);
        meld(idx, 1.6f, "STER!");
    } else if (item == ITEM_BLIKSEM) {
        s_flits = 0.55f;
        const float mijn = ver(idx);
        for (int i = 0; i < KARTS; i++) {
            if (i == idx || s_k[i].ster > 0) continue;
            if (ver(i) >= mijn - 5.0f) { s_k[i].schok = 3.6f; s_k[i].v *= 0.65f; if (i < s_mensen) meld(i, 1.4f, "BLIKSEM!"); }
        }
        meld(idx, 1.4f, "BLIKSEM!");
    }
}

static void botsen(void) {
    for (int i = 0; i < KARTS; i++) for (int j = i + 1; j < KARTS; j++) {
        Kart *a = &s_k[i], *b = &s_k[j];
        const float dx = b->x - a->x, dz = b->z - a->z, d = hypotf(dx, dz);
        if (d > 1.45f || d < 0.01f || fabsf(a->y - b->y) > 1.0f || a->rust > 0 || b->rust > 0) continue;
        if (a->ster > 0 && b->ster <= 0) { spin_kart(b); continue; }
        if (b->ster > 0 && a->ster <= 0) { spin_kart(a); continue; }
        const float nx = dx / d, nz = dz / d, diep = (1.45f - d) * 0.5f;
        a->x -= nx * diep; a->z -= nz * diep; b->x += nx * diep; b->z += nz * diep;
        const float v = (cosf(a->h) * a->v - cosf(b->h) * b->v) * nx + (-sinf(a->h) * a->v + sinf(b->h) * b->v) * nz;
        if (v <= 0) continue;
        a->px -= nx * v * 0.45f; a->pz -= nz * v * 0.45f; b->px += nx * v * 0.45f; b->pz += nz * v * 0.45f;
        if (v > 3.0f && i < s_mensen) a->klap = fmaxf(a->klap, v * 0.6f);
    }
}

static void items_stap(float dt) {
    for (int i = 0; i < SCHILDEN_MAX; i++) {
        Schild* s = &s_schild[i];
        if (!s->aan) continue;
        s->leven -= dt;
        if (s->leven <= 0) { s->aan = false; continue; }
        s->x += s->vx * dt; s->z += s->vz * dt;
        float nx = 0, nz = 0;
        if (grond_bots(&s->x, &s->z, 0.45f, s->y, 0.9f, &nx, &nz)) {
            if (--s->kaats < 0) { s->aan = false; continue; }
            const float vn = s->vx * nx + s->vz * nz;
            if (vn < 0) { s->vx -= 2.0f * vn * nx; s->vz -= 2.0f * vn * nz; }
        }
        s->y = grond(s->x, s->z, s->y + 1.0f).h + 0.55f;
        for (int k = 0; k < KARTS; k++) {
            if (k == s->eigenaar && s->leven > 6.0f) continue;
            if (hypotf(s->x - s_k[k].x, s->z - s_k[k].z) < 1.35f && fabsf(s->y - s_k[k].y) < 1.8f) {
                spin_kart(&s_k[k]);
                if (k < s_mensen) meld(k, 1.2f, "GERAAKT!");
                s->aan = false;
                break;
            }
        }
    }
    for (int i = 0; i < BANANEN_MAX; i++) {
        Banaan* b = &s_banaan[i];
        if (!b->aan) continue;
        b->leven -= dt;
        if (b->leven <= 0) { b->aan = false; continue; }
        for (int k = 0; k < KARTS; k++) {
            if (k == b->eigenaar && b->leven > 34.0f) continue;
            if (hypotf(b->x - s_k[k].x, b->z - s_k[k].z) < 1.15f && fabsf(b->y - s_k[k].y) < 1.6f) {
                spin_kart(&s_k[k]);
                if (k < s_mensen) meld(k, 1.2f, "UITGEGLEDEN!");
                b->aan = false;
                break;
            }
        }
    }
}

static void pakken(float dt) {
    for (int i = 0; i < g_baan.munten && i < 128; i++) s_wegM[i] = fmaxf(0, s_wegM[i] - dt);
    for (int i = 0; i < g_baan.kisten && i < 64; i++) s_wegK[i] = fmaxf(0, s_wegK[i] - dt);
    for (int p = 0; p < KARTS; p++) {
        Kart* k = &s_k[p];
        if (k->rol_t > 0) {
            k->rol_t -= dt;
            k->rol_item = 1 + (int)(rnd() % 5);
            if (k->rol_t <= 0) {
                k->item = kies_item(plaats_van(p));
                if (p < s_mensen) meld(p, 1.3f, item_naam(k->item));
            }
        }
        for (int i = 0; i < g_baan.munten && i < 128; i++) {
            if (s_wegM[i] > 0) continue;
            const float* m = g_baan.munt[i];
            if (hypotf(m[0] - k->x, m[2] - k->z) < 1.4f && fabsf(m[1] - k->y) < 1.8f) {
                s_wegM[i] = 12.0f;
                if (k->munten < 10) k->munten++;
            }
        }
        for (int i = 0; i < g_baan.kisten && i < 64; i++) {
            if (s_wegK[i] > 0) continue;
            const float* m = g_baan.kist[i];
            if (hypotf(m[0] - k->x, m[2] - k->z) < 1.6f && fabsf(m[1] - k->y) < 2.0f) {
                s_wegK[i] = 6.0f;
                if (p < s_mensen && k->item == ITEM_GEEN && k->rol_t <= 0) {
                    k->rol_t = 0.85f;
                    k->rol_item = 1 + (int)(rnd() % 5);
                } else if (p >= s_mensen && k->item == ITEM_GEEN) {
                    k->item = kies_item(plaats_van(p));
                }
            }
        }
    }
}

static void stap_alle(const Invoer in[MAX_SPELERS], float dt) {
    if (!s_goed) return;
    s_flits = fmaxf(0, s_flits - dt);
    for (int i = 0; i < 4; i++) s_melding_t[i] = fmaxf(0, s_melding_t[i] - dt);

    const bool was_wacht = s_wacht > 0;
    if (s_wacht > 0) {
        s_wacht -= dt;
        // Perfect Start: gas indrukken in de laatste seconde voor GO!
        for (int p = 0; p < s_mensen; p++) {
            const uint32_t gas = in[p].los ? K_A : K_ZR;
            if (s_wacht < 1.0f && (in[p].vast & gas)) s_gas_start[p] = 1;
        }
        if (s_wacht < 3.0f && s_wacht > 0.0f && s_mensen == 1) {
            char t[8]; snprintf(t, sizeof(t), "%d", (int)ceilf(s_wacht));
            groot_midden(t);
        }
        if (was_wacht && s_wacht <= 0) {
            for (int p = 0; p < s_mensen; p++) {
                if (s_gas_start[p]) { kart_boost(&s_k[p], 0.95f); meld(p, 1.4f, "TURBOSTART!"); }
                else meld(p, 1.0f, "GO!");
            }
        }
    } else {
        s_tijd += dt;
        for (int p = 0; p < s_mensen; p++) if (s_klaar[p] <= 0) s_ronde_t[p] += dt;
    }

    const bool rijdt = s_wacht <= 0;
    KartStuur st[KARTS];
    for (int p = 0; p < s_mensen; p++) {
        const Invoer* k = &in[p];
        const uint32_t gas = k->los ? K_A : K_ZR;
        const uint32_t rem = k->los ? K_B : K_ZL;
        const uint32_t dr = k->los ? K_SR : (K_B | K_R);
        const uint32_t it = k->los ? (K_SL | K_X) : (K_A | K_L);
        const uint32_t rst = k->los ? K_Y : K_X;
        if (s_klaar[p] > 0) {
            st[p] = denk(p);
            st[p].gas = 0.45f;
            continue;
        }
        st[p] = (KartStuur){ k->x, (k->vast & gas) ? 1.0f : 0.0f, (k->vast & rem) ? 1.0f : 0.0f, (k->vast & dr) != 0 };
        if (rijdt && (k->nieuw & it)) gebruik_item(p);
        if (rijdt && (k->nieuw & rst) && s_k[p].terug <= 0) s_k[p].terug = 0.4f;
        if (k->nieuw & K_RS) s_k[p].ogen = !s_k[p].ogen;
    }
    for (int i = s_mensen; i < KARTS; i++) {
        st[i] = denk(i);
        const float gat = ver(i) - ver(0);
        s_k[i].tempo = 0.96f - 0.014f * (float)i + clampf(-gat / 350.0f, -0.22f, 0.07f);
        if (rijdt && s_k[i].item != ITEM_GEEN && (rnd() % 180 == 0)) gebruik_item(i);
        if (s_klaar[i] > 0) st[i].gas = 0.35f;
    }

    const int n = (int)ceilf(dt * 60.0f - 0.25f) > 1 ? (int)ceilf(dt * 60.0f - 0.25f) : 1;
    for (int q = 0; q < n && rijdt; q++) {
        for (int i = 0; i < KARTS; i++) kart_stap(&s_k[i], &st[i], TOP, TREK, dt / (float)n);
        botsen();
    }
    if (rijdt) items_stap(dt);

    int klaar_mensen = 0;
    for (int i = 0; i < KARTS; i++) {
        const int nu = s_k[i].i, was = s_vorig[i], N = g_baan.n;
        if (was > N * 3 / 4 && nu < N / 4) {
            s_k[i].ronde++;
            if (i < s_mensen && s_k[i].ronde > 0) {
                if (!s_beste_t[i] || s_ronde_t[i] < s_beste_t[i]) s_beste_t[i] = s_ronde_t[i];
                s_ronde_t[i] = 0;
                if (s_k[i].ronde == s_b->rondes - 1) meld(i, 2.2f, "LAATSTE RONDE!");
            }
            if (s_k[i].ronde >= s_b->rondes && !s_klaar[i]) {
                s_klaar[i] = s_tijd;
                if (i < s_mensen) meld(i, 4.0f, plaats_van(i) == 1 ? "GEWONNEN!" : "FINISH!");
            }
        } else if (was < N / 4 && nu > N * 3 / 4) {
            s_k[i].ronde--;
        }
        s_vorig[i] = nu;
        if (i < s_mensen && s_klaar[i] > 0) klaar_mensen++;
    }
    pakken(dt);
    volg();
    g_ik.klap = fmaxf(g_ik.klap, s_k[0].klap);
    s_k[0].klap = 0;

    if (s_mensen == 1 && (s_route -= dt) <= 0) {
        s_route = 0.6f;
        static float R[420][2];
        const int tot = g_baan.n * 3 / 5 < 420 ? g_baan.n * 3 / 5 : 420;
        for (int i = 0; i < tot; i++) { const float* p = g_baan.r[(s_k[0].i + i) % g_baan.n]; R[i][0] = p[R_X]; R[i][1] = p[R_Z]; }
        doel_pad((const float (*)[2])R, tot, false);
    }

    if (s_mensen == 1) {
        char t[16];
        klok(s_tijd, t);
        const int nu = plaats_van(0), r = s_k[0].ronde < 0 ? 1 : s_k[0].ronde + 1;
        zeg_kop("%de van %d", nu, KARTS);
        zeg_onder("Ronde %d/%d   %s   %d munten", r > s_b->rondes ? s_b->rondes : r, s_b->rondes, t, s_k[0].munten);
    } else zeg_kop("%s", "");

    if (!s_alle_klaar && klaar_mensen == s_mensen) {
        s_alle_klaar = true;
        char tekst[360] = "", tijd_s[16], beste_s[16];
        size_t pos = 0;
        int volgorde[4] = { 0, 1, 2, 3 };
        for (int a = 0; a < s_mensen; a++) for (int b = a + 1; b < s_mensen; b++)
            if (plaats_van(volgorde[b]) < plaats_van(volgorde[a])) { int t = volgorde[a]; volgorde[a] = volgorde[b]; volgorde[b] = t; }
        for (int idx = 0; idx < s_mensen; idx++) {
            const int p = volgorde[idx];
            klok(s_klaar[p], tijd_s);
            klok(s_beste_t[p], beste_s);
            pos += (size_t)snprintf(tekst + pos, sizeof(tekst) - pos, "%de  P%d   Tijd %s   Beste %s\n", plaats_van(p), p + 1, tijd_s, beste_s);
        }
        uitslag(s_mensen == 1 ? (plaats_van(0) == 1 ? "Gewonnen!" : "Over de streep") : "Uitslag", "%s", tekst);
    }
}
static void stap(const Invoer* k, float dt) {
    Invoer in[MAX_SPELERS];
    memset(in, 0, sizeof(in));
    in[0] = *k;
    stap_alle(in, dt);
}

static void teken_voor(int cam_speler) {
    if (!s_goed) return;
    const float nu = s_tijd + s_wacht;
    for (int i = 0; i < KARTS; i++) {
        const Kart* k = &s_k[i];
        if (k->terug > 0 || (k->rust > 0 && ((int)(k->rust * 12) & 1))) continue;
        const float spin_h = k->spin > 0 ? k->spin * 14.0f : 0.0f;
        const float h = k->h + k->hoek + spin_h;
        const float tril = sinf(nu * 58.0f + (float)i) * 0.003f;
        const float schaal = k->schok > 0 ? 0.68f : 1.0f;
        const float vlam = (k->boost > 0 || k->ster > 0) ? 1.0f : (k->drift && k->lading > 0.75f ? 0.45f : 0.0f);
        const KartStand s = { k->x, k->y + tril, k->z, h, k->duik, k->rol * 0.8f, schaal, k->stuur, k->weg, vlam };
        rijtuig_kart(i, &s);
        if (k->ster > 0) rijtuig_munt(false, k->x, k->y + 1.55f, k->z, nu * 9.0f, 1.35f);
        if (i == cam_speler && k->ogen) continue;
        const float c = cosf(h), e = -sinf(h);
        const MensStand m = { k->x - c * 0.16f * schaal, k->y + 1.0f * schaal, k->z - e * 0.16f * schaal, h, 0.92f * schaal, k->duik, k->rol * 0.8f, 0, KLEREN[(i * 5 + 2) % 12], NULL };
        leven_bestuurder(i ? (i * 3 + 1) % g_figuren % 6 : 1, wagen_nr("mini21"), &m);
        leven_schaduw(k->x, k->y - tril, k->z, h, 0, 0.9f * schaal, 0.62f * schaal, 0.7f);
    }
    for (int i = 0; i < g_baan.munten && i < 128; i++) if (!s_wegM[i]) { const float* m = g_baan.munt[i]; rijtuig_munt(false, m[0], m[1] + sinf(nu * 2.2f + (float)i) * 0.08f, m[2], nu * 3.0f + (float)i * 0.7f, 1.0f); }
    for (int i = 0; i < g_baan.kisten && i < 64; i++) if (!s_wegK[i]) { const float* m = g_baan.kist[i]; rijtuig_munt(true, m[0], m[1] + sinf(nu * 2.2f + (float)i) * 0.08f, m[2], nu * 1.5f + (float)i * 0.7f, 1.0f); }
    for (int i = 0; i < SCHILDEN_MAX; i++) if (s_schild[i].aan) { const Schild* s = &s_schild[i]; rijtuig_munt(true, s->x, s->y, s->z, nu * 11.0f, 0.92f); }
    for (int i = 0; i < BANANEN_MAX; i++) if (s_banaan[i].aan) { const Banaan* b = &s_banaan[i]; rijtuig_munt(false, b->x, b->y, b->z, nu * 2.0f, 0.78f); }
}
static void teken(void) { teken_voor(0); }

// ---- HUD & Iconen ----
static void teken_item_icoon(int item, float cx, float cy, float s) {
    if (item == ITEM_TURBO) {
        ui_afgerond(cx - s * 0.22f, cy + s * 0.04f, s * 0.44f, s * 0.42f, s * 0.14f, RGB(0xF8F0DC));
        ui_rond(cx, cy - s * 0.04f, s * 0.44f, RGB(0xEF4444));
        ui_rond(cx - s * 0.18f, cy - s * 0.14f, s * 0.11f, WIT);
        ui_rond(cx + s * 0.18f, cy - s * 0.12f, s * 0.10f, WIT);
        ui_rond(cx, cy - s * 0.28f, s * 0.09f, WIT);
    } else if (item == ITEM_SCHILD) {
        ui_rond(cx, cy + s * 0.05f, s * 0.42f, GROEN_S);
        ui_rond(cx, cy + s * 0.02f, s * 0.26f, RGB(0x14532D));
        ui_afgerond(cx - s * 0.44f, cy + s * 0.18f, s * 0.88f, s * 0.18f, s * 0.09f, WIT);
    } else if (item == ITEM_BANAAN) {
        ui_rond(cx, cy, s * 0.40f, RGB(0xFACC15));
        ui_rond(cx + s * 0.18f, cy - s * 0.14f, s * 0.34f, RGB(0x0A1D42));
        ui_rect(cx - s * 0.06f, cy - s * 0.42f, s * 0.12f, s * 0.14f, RGB(0x78350F));
    } else if (item == ITEM_STER) {
        ui_rond(cx, cy, s * 0.44f, GOUD);
        ui_driehoek(cx, cy - s * 0.56f, cx - s * 0.18f, cy - s * 0.10f, cx + s * 0.18f, cy - s * 0.10f, GOUD);
        ui_driehoek(cx - s * 0.52f, cy - s * 0.06f, cx - s * 0.12f, cy - s * 0.12f, cx - s * 0.18f, cy + s * 0.24f, GOUD);
        ui_driehoek(cx + s * 0.52f, cy - s * 0.06f, cx + s * 0.12f, cy - s * 0.12f, cx + s * 0.18f, cy + s * 0.24f, GOUD);
        ui_rect(cx - s * 0.12f, cy - s * 0.08f, s * 0.07f, s * 0.20f, RGB(0x1E293B));
        ui_rect(cx + s * 0.05f, cy - s * 0.08f, s * 0.07f, s * 0.20f, RGB(0x1E293B));
    } else if (item == ITEM_BLIKSEM) {
        ui_driehoek(cx + s * 0.16f, cy - s * 0.46f, cx - s * 0.28f, cy + s * 0.04f, cx + s * 0.06f, cy + s * 0.04f, GEEL);
        ui_driehoek(cx - s * 0.04f, cy - s * 0.02f, cx + s * 0.30f, cy - s * 0.02f, cx - s * 0.18f, cy + s * 0.48f, GEEL);
    }
}

static void teken_minimap(float x, float y, float w, float h) {
    if (g_baan.n < 4) return;
    float minx = 1e9f, maxx = -1e9f, minz = 1e9f, maxz = -1e9f;
    const int stap = g_baan.n > 180 ? g_baan.n / 90 : 2;
    for (int i = 0; i < g_baan.n; i += stap) {
        const float* p = g_baan.r[i];
        if (p[R_X] < minx) minx = p[R_X]; if (p[R_X] > maxx) maxx = p[R_X];
        if (p[R_Z] < minz) minz = p[R_Z]; if (p[R_Z] > maxz) maxz = p[R_Z];
    }
    const float spanx = fmaxf(20.0f, maxx - minx), spanz = fmaxf(20.0f, maxz - minz);
    const float pad = 16.0f, sc = fminf((w - pad * 2) / spanx, (h - pad * 2) / spanz);
    const float ox = x + (w - spanx * sc) * 0.5f, oz = y + (h - spanz * sc) * 0.5f;

    ui_afgerond(x, y, w, h, 14, DONKER_GLAS);
    ui_kader(x, y, w, h, 14, 1.5f, (Kleur){ 1, 1, 1, 0.20f });
    for (int i = 0; i < g_baan.n; i += stap) {
        const float* a = g_baan.r[i];
        const float* b = g_baan.r[(i + stap) % g_baan.n];
        ui_lijn(ox + (a[R_X] - minx) * sc, oz + (a[R_Z] - minz) * sc, ox + (b[R_X] - minx) * sc, oz + (b[R_Z] - minz) * sc, 4.0f, (Kleur){ 0.85f, 0.90f, 0.98f, 0.72f });
    }
    for (int i = KARTS - 1; i >= 0; i--) {
        const float mx = ox + (s_k[i].x - minx) * sc, mz = oz + (s_k[i].z - minz) * sc;
        ui_rond(mx, mz, i < s_mensen ? 6.5f : 3.8f, i < s_mensen ? SPELER_KL[i] : (Kleur){ 1, 1, 1, 0.75f });
        if (i < s_mensen) ui_rond(mx, mz, 2.5f, WIT);
    }
}

static void teken_speler_hud(int p, float vx, float vy, float vw, float vh) {
    const Kart* k = &s_k[p];
    const int rang = plaats_van(p);
    const Kleur pk = SPELER_KL[p];
    const Kleur rk = rang == 1 ? GOUD : rang == 2 ? ZILVER : rang == 3 ? BRONS : WIT;
    char buf[48];
    const float m = s_mensen == 1 ? 24.0f : 14.0f;

    // Gekleurd spelerslabel + rang-badge (linksboven of rechtsboven in elk vak)
    if (s_mensen > 1) {
        ui_pil(vx + m, vy + m, 48, 28, pk);
        snprintf(buf, sizeof(buf), "P%d", p + 1);
        ui_tekst(vx + m + 24 - ui_breedte(2, buf) * 0.5f, vy + m + 7, 2, RGB(0x05132E), buf);

        ui_afgerond(vx + m + 56, vy + m - 2, 74, 34, 10, DONKER_GLAS);
        snprintf(buf, sizeof(buf), "%de", rang);
        ui_tekst(vx + m + 93 - ui_breedte(3, buf) * 0.5f, vy + m + 6, 3, rk, buf);

        const int rnd_nr = k->ronde < 0 ? 1 : (k->ronde + 1 > s_b->rondes ? s_b->rondes : k->ronde + 1);
        ui_pil(vx + m + 138, vy + m, 96, 28, DONKER_GLAS);
        snprintf(buf, sizeof(buf), "R%d/%d", rnd_nr, s_b->rondes);
        ui_tekst(vx + m + 186 - ui_breedte(2, buf) * 0.5f, vy + m + 7, 2, WIT, buf);
    }

    // Item-roulettevak rechtsboven in het vak
    const float box = s_mensen == 1 ? 82.0f : 66.0f;
    const float bx = vx + vw - m - box, by = vy + m;
    ui_afgerond(bx, by, box, box, 16, DONKER_GLAS);
    ui_kader(bx, by, box, box, 16, 2.5f, k->item || k->rol_t > 0 ? GEEL : (Kleur){ 1, 1, 1, 0.25f });
    const int toon_item = k->rol_t > 0 ? k->rol_item : k->item;
    if (toon_item) teken_item_icoon(toon_item, bx + box * 0.5f, by + box * 0.5f, box * 0.72f);

    // Snelheidsmeter + munten rechtsonder in het vak
    const float sw = 128.0f, sh = 42.0f;
    ui_afgerond(vx + vw - m - sw, vy + vh - m - sh, sw, sh, 12, DONKER_GLAS);
    snprintf(buf, sizeof(buf), "%d", (int)(fabsf(k->v) * 3.6f + 0.5f));
    ui_tekst(vx + vw - m - 52 - ui_breedte(3, buf), vy + vh - m - 30, 3, (k->boost > 0 || k->ster > 0) ? CYAAN : WIT, buf);
    ui_tekst(vx + vw - m - 46, vy + vh - m - 24, 2, ZILVER, "km/u");

    // Drift-lading balkje linksonder tijdens driften
    if (k->drift && k->lading > 0.1f) {
        const float bw = 112.0f, bh = 12.0f, frac = clampf(k->lading / 2.75f, 0, 1);
        const Kleur dk = k->lading > 2.75f ? PAARS : k->lading > 1.65f ? ORANJE : CYAAN;
        ui_pil(vx + m, vy + vh - m - bh, bw, bh, DONKER_GLAS);
        ui_pil(vx + m, vy + vh - m - bh, fmaxf(bh, bw * frac), bh, dk);
    } else {
        ui_pil(vx + m, vy + vh - m - 28, 86, 28, DONKER_GLAS);
        ui_rond(vx + m + 16, vy + vh - m - 14, 7, GOUD);
        snprintf(buf, sizeof(buf), "%d", k->munten);
        ui_tekst(vx + m + 30, vy + vh - m - 21, 2, WIT, buf);
    }

    // Aftellen of power-up melding midden in elk vak
    if (s_mensen > 1 && s_wacht > 0 && s_wacht < 3.0f) {
        snprintf(buf, sizeof(buf), "%d", (int)ceilf(s_wacht));
        ui_tekst(vx + vw * 0.5f - ui_breedte(10, buf) * 0.5f, vy + vh * 0.5f - 42, 10, GEEL, buf);
    } else if (s_melding_t[p] > 0) {
        const float mw = ui_breedte(3, s_melding[p]) + 36;
        ui_pil(vx + vw * 0.5f - mw * 0.5f, vy + vh * 0.24f, mw, 36, DONKER_GLAS);
        ui_kader(vx + vw * 0.5f - mw * 0.5f, vy + vh * 0.24f, mw, 36, 18, 1.5f, pk);
        ui_tekst(vx + vw * 0.5f - ui_breedte(3, s_melding[p]) * 0.5f, vy + vh * 0.24f + 9, 3, WIT, s_melding[p]);
    }
}

static void scherm(void) {
    if (!s_goed) return;
    if (s_flits > 0) ui_rect(0, 0, SCREEN_W, SCREEN_H, (Kleur){ 1, 1, 0.8f, s_flits * 0.7f });

    if (s_mensen == 1) {
        teken_speler_hud(0, 0, 0, SCREEN_W, SCREEN_H);
        teken_minimap(28, 520, 176, 168);
        return;
    }
    if (s_mensen == 2) {
        teken_speler_hud(0, 0, 0, SCREEN_W, 360);
        teken_speler_hud(1, 0, 360, SCREEN_W, 360);
        teken_minimap(SCREEN_W * 0.5f - 66, 360 - 52, 132, 104);
        return;
    }
    if (s_mensen == 3) {
        teken_speler_hud(0, 0, 0, 640, 360);
        teken_speler_hud(1, 640, 0, 640, 360);
        teken_speler_hud(2, 0, 360, 640, 360);
        // 4e kwadrant: live circuit-minimap + tussenstand P1..P3
        ui_verloop(640, 360, 640, 360, RGB(0x07193B), RGB(0x0B2556));
        teken_minimap(668, 388, 300, 304);
        ui_afgerond(990, 388, 262, 304, 16, DONKER_GLAS);
        ui_kader(990, 388, 262, 304, 16, 1.5f, (Kleur){ 1, 1, 1, 0.18f });
        ui_tekst(1014, 412, 3, WIT, "Stand");
        ui_rect(1014, 444, 48, 3, GEEL);
        int ord[3] = { 0, 1, 2 };
        for (int a = 0; a < 3; a++) for (int b = a + 1; b < 3; b++)
            if (plaats_van(ord[b]) < plaats_van(ord[a])) { int t = ord[a]; ord[a] = ord[b]; ord[b] = t; }
        for (int i = 0; i < 3; i++) {
            const int p = ord[i];
            const float ry = 468 + (float)i * 68;
            char t[32];
            ui_afgerond(1010, ry, 222, 54, 12, (Kleur){ 1, 1, 1, 0.07f });
            ui_pil(1022, ry + 13, 44, 28, SPELER_KL[p]);
            snprintf(t, sizeof(t), "P%d", p + 1);
            ui_tekst(1044 - ui_breedte(2, t) * 0.5f, ry + 20, 2, RGB(0x05132E), t);
            snprintf(t, sizeof(t), "%de", plaats_van(p));
            ui_tekst(1082, ry + 17, 3, i == 0 ? GOUD : WIT, t);
            snprintf(t, sizeof(t), "%d m", s_k[p].munten);
            ui_tekst(1148, ry + 20, 2, ZILVER, t);
        }
        return;
    }
    teken_speler_hud(0, 0, 0, 640, 360);
    teken_speler_hud(1, 640, 0, 640, 360);
    teken_speler_hud(2, 0, 360, 640, 360);
    teken_speler_hud(3, 640, 360, 640, 360);
    teken_minimap(640 - 68, 360 - 54, 136, 108);
}

const Spel SPEL_KART = { begin, stop, stap, teken, scherm, plek, stap_alle, kart_schermen, kart_kijk, teken_voor, kart_focus };
