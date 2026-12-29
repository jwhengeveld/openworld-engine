#include "spel.h"
#include <stdlib.h>
#include <string.h>
#include "geluid.h"
#include "wiskunde.h"

Wereld g_wereld;
int g_mode = MODE_KART, g_players = 1;
NGTrackDef g_baan;
float g_time = 0.0f, g_flash = 0.0f;
Kart g_karts[MAX_KARTS];
ItemBox g_boxes[8];
Hazard g_haz[MAX_HAZARDS];
int g_haz_n = 0;
Proj g_proj[MAX_PROJ];
int g_proj_n = 0;

// 1 laat de stick de draaihoek vergroten, zoals altijd; met -1 stuurt hij de andere kant op.
#define STUURKANT 1.0f

NGTrackDef baan_voor(int nr, const Wereld* w, const char* stad) {
    static const char* const ANDERS[NG_TRACK_COUNT] = {"Rondje centrum", "Rondje zuid", "Rondje zuidwest", "Rondje noord", "Rondje oost"};
    NGTrackDef b = NG_TRACKS[nr];
    if (!strcmp(stad, "nieuwegein") || !strcmp(stad, "kaal")) return b;
    b.name = ANDERS[nr];
    for (int i = 0; w && i < b.count; i++) {
        float beste = 1e12f, x = b.pts[i].x, z = b.pts[i].z;
        for (uint32_t j = 0; j < w->n_roads; j++) {
            const float mx = (w->roads[j].x0 + w->roads[j].x1) * 0.5f, mz = (w->roads[j].z0 + w->roads[j].z1) * 0.5f;
            const float dx = mx - b.pts[i].x, dz = mz - b.pts[i].z, d = dx * dx + dz * dz;
            if (d < beste) { beste = d; x = mx; z = mz; }
        }
        b.pts[i] = (BaanPunt){x, z};
    }
    return b;
}

void setup_race(void) {
    const NGTrackDef* tr = &g_baan;
    g_haz_n = 0; g_proj_n = 0;
    float x0 = tr->pts[0].x, z0 = tr->pts[0].z, x1 = tr->pts[1].x, z1 = tr->pts[1].z;
    float h0 = atan2f(x1 - x0, z1 - z0), co = cosf(h0), si = sinf(h0);
    for (int i = 0; i < MAX_KARTS; i++) {
        float side = (i % 2 == 0) ? -2.6f : 2.6f, back = (i / 2) * 6.5f;
        float sx = x0 - si*back + co*side, sz = z0 - co*back - si*side;
        g_karts[i] = (Kart){ .x=sx, .z=sz, .h=h0, .is_human=(i<g_players), .lap=1, .pt=0, .rank=i+1,
                             .cam_x=sx-si*11.0f, .cam_z=sz-co*11.0f, .cam_y=5.6f };
    }
    for (int i = 0; i < tr->count && i < 8; i++) g_boxes[i] = (ItemBox){tr->pts[i].x, tr->pts[i].z, 0.0f};
}

static void use_item(int idx) {
    Kart* k = &g_karts[idx];
    if (k->item == ITEM_NONE) return;
    int it = k->item; k->item = ITEM_NONE;
    float sx = sinf(k->h), cz = cosf(k->h);
    if (it == ITEM_PADDO) { k->boost_t = 2.0f; geluid_bel(0.25f); }
    else if (it == ITEM_BANAAN && g_haz_n < MAX_HAZARDS) g_haz[g_haz_n++] = (Hazard){k->x-sx*3.2f, k->z-cz*3.2f, 35.0f, idx};
    else if ((it == ITEM_GROEN || it == ITEM_ROOD) && g_proj_n < MAX_PROJ) g_proj[g_proj_n++] = (Proj){k->x+sx*3.0f, k->z+cz*3.0f, sx*48.0f, cz*48.0f, 4.5f, idx, it};
    else if (it == ITEM_STER) { k->star_t = 6.0f; geluid_bel(0.45f); }
    else if (it == ITEM_BLIKSEM) {
        g_flash = 0.75f; geluid_klap(0.35f);
        for (int j = 0; j < MAX_KARTS; j++) if (j != idx && g_karts[j].star_t <= 0.0f) { g_karts[j].shrink_t = 4.0f; g_karts[j].spin_t = 0.9f; }
    }
}

void step_game(float dt, const Invoer in[MAX_SPELERS]) {
    g_time += dt;
    if (g_flash > 0.0f) g_flash = clampf(g_flash - dt * 2.0f, 0.0f, 1.0f);
    const NGTrackDef* tr = &g_baan;
    for (int i = 0; i < tr->count && i < 8; i++) if (g_boxes[i].resp > 0.0f) g_boxes[i].resp -= dt;

    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        if (k->boost_t > 0.0f) k->boost_t -= dt;
        if (k->spin_t > 0.0f)  k->spin_t  -= dt;
        if (k->star_t > 0.0f)  k->star_t  -= dt;
        if (k->shrink_t > 0.0f) k->shrink_t -= dt;

        float steer = 0.0f, throttle = 0.0f; bool drift = false;
        if (k->is_human) {
            const uint32_t held = in[i].vast;
            steer = in[i].x;
            if (held & K_LINKS) steer = -1.0f;
            if (held & K_RECHTS) steer = 1.0f;
            if (held & (K_ZR | K_A | K_OP)) throttle += 1.0f;
            if (held & (K_ZL | K_B | K_NEER)) throttle -= 1.0f;
            steer *= STUURKANT;
            drift = (held & (K_R | K_SR)) != 0;
            if (in[i].nieuw & (K_L | K_SL | K_X | K_Y)) use_item(i);
        } else {
            float tx = (g_mode == MODE_POLICE) ? g_karts[0].x : tr->pts[(k->pt + 1) % tr->count].x;
            float tz = (g_mode == MODE_POLICE) ? g_karts[0].z : tr->pts[(k->pt + 1) % tr->count].z;
            steer = clampf(ang_diff(k->h, atan2f(tx - k->x, tz - k->z)) * 1.9f, -1.0f, 1.0f);
            throttle = (g_mode == MODE_FREE) ? 0.45f : 0.88f;
            if (k->item != ITEM_NONE && ((int)(g_time*10.0f) + i*7) % 90 == 0) use_item(i);
        }

        float top = 42.0f * (k->boost_t > 0 ? 1.45f : 1.0f) * (k->star_t > 0 ? 1.32f : 1.0f) * (k->shrink_t > 0 ? 0.65f : 1.0f);
        if (k->spin_t > 0.0f) { k->h += dt * 7.5f; k->v *= expf(-2.5f * dt); }
        else {
            if (fabsf(throttle) > 0.05f) k->v += throttle * (throttle > 0 ? 29.0f : 33.0f) * dt;
            else k->v *= expf(-2.1f * dt);
            if (k->boost_t > 0.0f && k->v < top * 0.9f) k->v += 34.0f * dt;
            k->v = clampf(k->v, -14.0f, top);
            float turn = (drift ? 2.65f : 2.1f) * clampf(fabsf(k->v) / 12.0f, 0.25f, 1.0f) * (k->v >= 0 ? 1.0f : -1.0f);
            k->h += steer * turn * dt;
        }
        if (drift && fabsf(k->v) > 10.0f && fabsf(steer) > 0.15f) { k->drifting = true; k->drift_t += dt; }
        else {
            if (k->drifting && k->drift_t > 0.6f) {
                k->boost_t = (k->drift_t > 1.8f) ? 1.6f : (k->drift_t > 1.1f ? 1.05f : 0.65f);
                if (i == 0) geluid_bel(0.22f);
            }
            k->drifting = false; k->drift_t = 0.0f;
        }

        k->vx = sinf(k->h) * k->v; k->vz = cosf(k->h) * k->v;
        k->x = clampf(k->x + k->vx * dt, -1080.0f, 1080.0f);
        k->z = clampf(k->z + k->vz * dt, -1280.0f, 1280.0f);

        // Quick nearby building collision (distance-filtered for 60 FPS!)
        for (uint32_t b = 0; b < g_wereld.n_bldgs; b++) {
            float dx = k->x - g_wereld.bldgs[b].x, dz = k->z - g_wereld.bldgs[b].z;
            if (fabsf(dx) > 48.0f || fabsf(dz) > 48.0f) continue;
            float hx = g_wereld.bldgs[b].w * 0.5f + 1.4f, hz = g_wereld.bldgs[b].d * 0.5f + 1.4f;
            if (fabsf(dx) < hx && fabsf(dz) < hz) {
                if (hx - fabsf(dx) < hz - fabsf(dz)) k->x = g_wereld.bldgs[b].x + (dx >= 0 ? hx : -hx);
                else k->z = g_wereld.bldgs[b].z + (dz >= 0 ? hz : -hz);
                if (i == 0 && fabsf(k->v) > 8.0f) geluid_klap(0.14f);
                k->v *= 0.65f;
            }
        }

        int next = (k->pt + 1) % tr->count;
        if (hypotf(tr->pts[next].x - k->x, tr->pts[next].z - k->z) < 28.0f) { k->pt = next; if (next == 0) k->lap++; }
        if (g_mode == MODE_KART) {
            for (int b = 0; b < tr->count && b < 8; b++) {
                if (g_boxes[b].resp <= 0.0f && hypotf(g_boxes[b].x - k->x, g_boxes[b].z - k->z) < 6.5f) {
                    g_boxes[b].resp = 5.0f;
                    if (k->item == ITEM_NONE) { k->item = 1 + (rand() % 6); if (i == 0) geluid_bel(0.30f); }
                }
            }
        }
        float cdist = 11.2f + clampf(fabsf(k->v) * 0.08f, 0.0f, 3.0f);
        float tx = k->x - sinf(k->h)*cdist, tz = k->z - cosf(k->h)*cdist, lk = 1.0f - expf(-9.0f * dt);
        k->cam_x += (tx - k->cam_x)*lk; k->cam_z += (tz - k->cam_z)*lk; k->cam_y = 5.4f;
    }

    for (int i = g_haz_n - 1; i >= 0; i--) {
        g_haz[i].life -= dt; bool rem = g_haz[i].life <= 0.0f;
        for (int j = 0; !rem && j < MAX_KARTS; j++) {
            if (j == g_haz[i].owner && g_haz[i].life > 33.5f) continue;
            if (hypotf(g_karts[j].x - g_haz[i].x, g_karts[j].z - g_haz[i].z) < 3.0f) {
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.4f; if (j == 0) geluid_klap(0.25f); }
                rem = true;
            }
        }
        if (rem) g_haz[i] = g_haz[--g_haz_n];
    }
    for (int i = g_proj_n - 1; i >= 0; i--) {
        Proj* p = &g_proj[i]; p->life -= dt;
        if (p->kind == ITEM_ROOD) {
            int tgt = (p->owner + 1) % MAX_KARTS;
            float dx = g_karts[tgt].x - p->x, dz = g_karts[tgt].z - p->z, d = hypotf(dx, dz);
            if (d < 0.1f) d = 0.1f;
            p->vx += (dx/d*48.0f - p->vx)*clampf(dt*6.0f,0.0f,1.0f);
            p->vz += (dz/d*48.0f - p->vz)*clampf(dt*6.0f,0.0f,1.0f);
        }
        p->x += p->vx*dt; p->z += p->vz*dt; bool rem = p->life <= 0.0f;
        for (int j = 0; !rem && j < MAX_KARTS; j++) {
            if (j == p->owner && p->life > 4.0f) continue;
            if (hypotf(g_karts[j].x - p->x, g_karts[j].z - p->z) < 3.2f) {
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.6f; if (j == 0) geluid_klap(0.25f); }
                rem = true;
            }
        }
        if (rem) g_proj[i] = g_proj[--g_proj_n];
    }
    for (int i = 0; i < MAX_KARTS; i++) {
        int r = 1; float pi = g_karts[i].lap*100.0f + g_karts[i].pt;
        for (int j = 0; j < MAX_KARTS; j++) if (j != i && (g_karts[j].lap*100.0f + g_karts[j].pt) > pi) r++;
        g_karts[i].rank = r;
    }
    geluid_stap(fabsf(g_karts[0].v), g_karts[0].boost_t > 0.0f);
}
