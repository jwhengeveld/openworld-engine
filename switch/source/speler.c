// Zie speler.h.
#include "speler.h"
#include "grond.h"
#include "leven.h"
#include "wegen.h"
#include <math.h>
#include <string.h>

#define PI 3.14159265f
Speler g_ik;

static float klem(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float naar(float a, float b, float t) { return a + (b - a) * t; }
static float glad(float a, float b, float x) { const float t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static float hoekverschil(float a, float b) { return remainderf(b - a, 2 * PI); }
static bool water(Vloer g) { return g.soort == 17 && !g.dek; }

void speler_begin(float x, float z, float h, int figuur) {
    memset(&g_ik, 0, sizeof(g_ik));
    g_ik.x = x; g_ik.z = z; g_ik.h = h; g_ik.y = grond(x, z, 1e9f).h;
    g_ik.figuur = figuur; g_ik.soort = -1; g_ik.kijk = h - PI / 2; g_ik.neer = -0.12f; g_ik.ver = 1; g_ik.hoek = 62; g_ik.rust = 9;
}
void speler_auto(int soort, const float kleur[3]) {
    if (soort < 0 || soort >= g_wagens) return;
    g_ik.stand = S_AUTO; g_ik.soort = soort; g_ik.id = -1;
    memcpy(g_ik.kleur, kleur, 12);
    g_ik.kijk = g_ik.h - PI / 2; g_ik.rust = 9;
}
void speler_ander(const char* lijkt_op, float ver, float hoog, float oog, float voor) {
    const int nr = wagen_nr(lijkt_op);
    g_ik.stand = S_ANDERS; g_ik.soort = nr < 0 ? 0 : nr; g_ik.id = -1; g_ik.rust = 9; g_ik.water = g_ik.rem = false;
    g_ik.veer = g_ik.veerV = g_ik.rol = g_ik.op = g_ik.lucht = g_ik.draai = 0;
    const float c[4] = { ver, hoog, oog, voor };
    memcpy(g_ik.cam, c, 16);
}
void speler_uit_ander(void) {
    if (g_ik.stand != S_ANDERS) return;
    static const float ROOD[3] = { 0.32f, 0.015f, 0.015f };
    const int nr = wagen_nr("mini21");
    speler_auto(nr < 0 ? 0 : nr, ROOD);
    g_ik.op = g_ik.rol = g_ik.slip = g_ik.gas = 0;
    speler_op_weg();
}
void speler_op_weg(void) {
    float x, y, z, h;
    if (!weg_bij(g_ik.x, g_ik.z, 300, W_AUTO, NULL, NULL, &x, &y, &z, &h)) return;
    if (cosf(h - g_ik.h) < 0) h += PI;
    g_ik.x = x; g_ik.z = z; g_ik.h = h; g_ik.y = grond(x, z, y + 1).h;
    g_ik.vx = g_ik.vz = g_ik.v = g_ik.draai = 0; g_ik.water = false; g_ik.rust = 9;
}
static void klap(float v) { if (v > 1.2f) { g_ik.klap = fmaxf(g_ik.klap, v); g_ik.schud = fmaxf(g_ik.schud, klem(v / 18, 0.05f, 0.9f)); } }
// alle auto's in de buurt als rij cirkels
static int cirkels(const VAuto* a, float uit[9][2]) {
    const float L = g_wagen[a->soort].L, c = cosf(a->h), s = -sinf(a->h);
    const int n = L > 8 ? 9 : 3;
    for (int i = 0; i < n; i++) { const float k = (n == 9 ? -0.44f + 0.11f * (float)i : -0.33f + 0.33f * (float)i) * L; uit[i][0] = a->x + c * k; uit[i][1] = a->z + s * k; }
    return n;
}

// ---- rijden
static float gewicht(const WagenSoort* w) { return w->L * fmaxf(0.7f, w->half) * 2 * (w->groot ? 380 : 185); }
static void rijden(const Sturing* in, float dt) {
    Speler* p = &g_ik;
    const WagenSoort* t = &g_wagen[p->soort];
    const bool van = t->groot || !strcmp(t->soort, "van");
    float co = cosf(p->h), si = -sinf(p->h), vf = p->vx * co + p->vz * si, vs = -p->vx * si + p->vz * co;
    const Vloer g = grond(p->x, p->z, p->y + 0.8f);
    const bool off = !g.dek && ((g.soort >= 10 && g.soort <= 13) || g.soort == 16 || g.soort == 23), hb = in->rem_hand;
    const float th = p->water ? 0 : in->gas;
    if (p->water) { vf *= expf(-dt * 2.4f); vs *= expf(-dt * 2.4f); }
    const float hel = grond(p->x + co, p->z + si, p->y + 1).h - grond(p->x - co, p->z - si, p->y + 1).h;
    const float pw = (van ? 3.4f : t->sport ? 5.6f : 4.7f) * 1.12f, vm = off ? 18.5f : van ? 36 : t->sport ? 50 : 44;
    float a = 0;
    if (th > 0) a = vf < -0.5f ? 9.5f : pw * (1 - fminf(1, vf / vm)) * th * (vf < 5 ? 1.25f : 1);
    else if (th < 0) a = vf > 0.6f ? 10 * th : vf > -7 ? 3.2f * th : 0;
    a -= vf * (0.048f + 0.0014f * fabsf(vf)) + (fabsf(th) < 0.05f ? klem(vf, -1, 1) * 0.7f : 0);
    if (off) a -= klem(vf, -1, 1) * 1.19f;
    if (hb) a -= klem(vf, -1, 1) * 4.2f;
    a -= klem(hel / 2, -0.25f, 0.25f) * 7;
    if (th == 0 && fabsf(vf) < 0.35f) { a = 0; vf *= 0.8f; }
    vf += a * dt;
    const float sp = fabsf(vf), ms = naar(0.62f, 0.11f, glad(3, 36, sp));
    p->stuur = naar(p->stuur, -in->stuur * ms, 1 - expf(-dt * (fabsf(in->stuur) > 0.05f ? 5.5f : 8.5f)));
    const float wb = fmaxf(1.2f, t->voor - t->achter);
    float yr = vf / wb * tanf(p->stuur);
    const bool drift = hb && sp > 4.5f;
    const float grip = (off ? 5 : 8.8f) * (off ? 0.68f : 1) * (drift ? 0.58f : 1), lim = grip / fmaxf(2, sp), slip = fmaxf(0, fabsf(yr) - lim);
    const float grens = t->groot ? 1.15f : drift ? 2.55f : 2.15f;
    yr = klem(yr, -lim * 1.22f, lim * 1.22f);
    float doel = yr * (drift ? 1.55f : 1);
    if (drift && fabsf(vs) > 2.2f) doel += vs > 0 ? -0.18f : 0.18f;
    p->draai = naar(p->draai, klem(doel, -grens, grens), 1 - expf(-dt * (t->groot ? 6 : 8.5f)));
    if (drift && sp > 6) vf = fmaxf(0, vf - fminf(1.8f, fabsf(p->draai) * 0.45f) * dt);
    vs *= expf(-dt * (drift ? 1.85f : off ? 4 : 7.2f));
    const float mv = fmaxf(2.5f, sp * (drift ? 0.82f : 0.42f));
    vs = klem(vs, -mv, mv);
    p->slip = klem((fabsf(vs) - 1.2f) / 3 + (hb && sp > 3 ? 0.5f : 0) + slip * 0.5f, 0, 1) * (off ? 0.35f : 1);
    p->h += p->draai * dt;
    co = cosf(p->h); si = -sinf(p->h);
    p->vx = co * vf - si * vs; p->vz = si * vf + co * vs;
    // wachten tot de stad er is, liever dan door het niets rijden
    if (sp > 9 && !grond_er(p->x + p->vx * 1.6f, p->z + p->vz * 1.6f)) { const float k = expf(-dt * 1.6f); p->vx *= k; p->vz *= k; }

    const Drukte* d = verkeer();
    const int n = (int)ceilf(hypotf(p->vx, p->vz) * dt / 0.4f) + 1;
    const float bx = p->x, bz = p->z;
    for (int i = 0; i < n; i++) {
        p->x += p->vx * dt / (float)n; p->z += p->vz * dt / (float)n;
        const float L = t->L;
        const float K5[5] = { L / 2 - 0.95f, 0.95f - L / 2, L * 0.21f, L * -0.21f, 0 }, K3[3] = { L * 0.34f, L * -0.34f, 0 };
        for (int q = 0; q < (L > 8 ? 5 : 3); q++) {
            const float k = L > 8 ? K5[q] : K3[q];
            float qx = p->x + co * k, qz = p->z + si * k, nx = 0, nz = 0;
            const float ox = qx, oz = qz;
            if (grond_bots(&qx, &qz, 0.9f, p->y + 0.1f, 1.2f, &nx, &nz)) {
                p->x += qx - ox; p->z += qz - oz;
                const float vn = p->vx * nx + p->vz * nz;
                if (vn < 0) {
                    p->vx = (p->vx - 1.25f * vn * nx) * 0.96f; p->vz = (p->vz - 1.25f * vn * nz) * 0.96f;
                    p->draai += (co * nz - si * nx) * (k > 0 ? 1.0f : k < 0 ? -1.0f : 0) * vn * 0.05f;
                    klap(-vn);
                }
            }
            for (int j = 0; j < d->na; j++) {
                const VAuto* o = &d->a[j];
                float c[9][2];
                if (o->id == p->id || fabsf(o->x - p->x) > 14 || fabsf(o->z - p->z) > 14 || fabsf(o->y - p->y) > 1.8f) continue;
                const int nc = cirkels(o, c);
                for (int e = 0; e < nc; e++) {
                    const float dx = p->x + co * k - c[e][0], dz = p->z + si * k - c[e][1], a_ = hypotf(dx, dz);
                    if (a_ >= 1.78f || a_ < 0.01f) continue;
                    const float ux = dx / a_, uz = dz / a_, ov = o->v, rn = (p->vx - cosf(o->h) * ov) * ux + (p->vz + sinf(o->h) * ov) * uz;
                    p->x += ux * (1.78f - a_) * 0.7f; p->z += uz * (1.78f - a_) * 0.7f;
                    if (rn > -0.4f) continue;
                    const float ma = gewicht(t), mo = gewicht(&g_wagen[o->soort]), J = -1.35f * rn / (1 / ma + 1 / mo);
                    p->vx += ux * J / ma; p->vz += uz * J / ma;
                    const float arm = (c[e][1] - o->z) * ux - (c[e][0] - o->x) * uz;
                    verkeer_duw(o->id, cosf(o->h) * ov - ux * J / mo, -sinf(o->h) * ov - uz * J / mo, klem(arm * J / (mo * 3), -3, 3));
                    klap(-rn); p->raak = o->id;
                }
            }
        }
    }
    // tegen een muur duwen is geen rijden: de snelheid is wat je echt aflegt
    const float echt = hypotf(p->x - bx, p->z - bz) / fmaxf(dt, 0.001f), w = hypotf(p->vx, p->vz);
    if (echt < w * 0.6f - 0.3f) { const float f = (echt + 0.3f) / w; p->vx *= f; p->vz *= f; vf *= f; }
    const float A = t->voor > 0.5f ? t->voor : 1.3f;
    const Vloer gf = grond(p->x + co * A, p->z + si * A, p->y + 0.9f), gr = grond(p->x - co * A, p->z - si * A, p->y + 0.9f);
    const Vloer gl = grond(p->x - si * 0.75f, p->z + co * 0.75f, p->y + 0.9f), gt = grond(p->x + si * 0.75f, p->z - co * 0.75f, p->y + 0.9f);
    p->water = water(gf) && water(gr);
    const float y = (gf.h + gr.h) / 2 - (p->water ? 0.62f : 0), bult = off ? sinf(p->x * 2.3f) * sinf(p->z * 2.9f) * 0.025f * fminf(1, sp / 5) : 0;
    if (p->y - y > 0.35f || p->lucht > 0) {
        if (p->lucht <= 0) p->vy = fmaxf(0, p->vy) * 1.25f;
        p->lucht += dt; p->vy -= 12 * dt; p->y = fmaxf(y, p->y + p->vy * dt);
        if (p->y <= y) { p->lucht = 0; p->veerV += klem(p->vy * 0.28f, -3.2f, 0); if (p->vy < -3) p->schud = fmaxf(p->schud, 0.35f); p->vy = 0; }
    } else {
        const float oud = p->y;
        p->y = naar(p->y, y + bult, 1 - expf(-dt * 18));
        p->vy = naar(p->vy, klem((p->y - oud) / fmaxf(dt, 0.004f), -9, 9), 0.45f);
    }
    p->veerV += (-p->veer * 46 - p->veerV * 7.6f + bult * 14) * dt;
    p->veer = klem(p->veer + p->veerV * dt, -0.14f, 0.14f);
    const float kk = 1 - expf(-dt * 9);
    p->op = naar(p->op, klem(atan2f(gf.h - gr.h, 2 * A), -0.4f, 0.4f) + klem(a, -9, 6) * 0.0054f + p->veer * 0.25f, kk);
    p->rol = naar(p->rol, klem(atan2f(gl.h - gt.h, 1.5f), -0.35f, 0.35f) + klem(p->draai * vf, -11, 11) * 0.008f, kk);
    p->v = vf; p->weg += vf * dt; p->gas = fmaxf(0, th); p->rem = (th < 0 && vf > 0.5f) || hb;
}

// ---- lopen
static void lopen(const Sturing* in, float dt) {
    Speler* p = &g_ik;
    const float m = fminf(1, hypotf(in->lx, in->ly)), s = sinf(p->kijk), c = cosf(p->kijk), l = hypotf(in->lx, in->ly) + 1e-6f;
    const Vloer g0 = grond(p->x, p->z, p->y + 0.6f);
    const bool zwem = water(g0) && p->y < g0.h - 0.35f;
    const float sp = (zwem ? 2.9f : in->ren ? 6.8f : 2.6f) * m, k = 1 - expf(-dt * (p->lucht > 0.1f ? 1.5f : 9));
    p->vx += ((-s * in->ly + c * in->lx) / l * sp - p->vx) * k;
    p->vz += ((-c * in->ly - s * in->lx) / l * sp - p->vz) * k;
    const int n = (int)ceilf(hypotf(p->vx, p->vz) * dt / 0.2f) + 1;
    const Drukte* d = verkeer();
    for (int i = 0; i < n; i++) {
        const float ox = p->x, oz = p->z;
        float x = ox + p->vx * dt / (float)n, z = oz + p->vz * dt / (float)n;
        const float hoog = p->y + (zwem ? 2.2f : 0.62f);
        if (grond(x, z, p->y + 0.6f).h > hoog) {
            if (grond(x, oz, p->y + 0.6f).h <= hoog) z = oz;
            else if (grond(ox, z, p->y + 0.6f).h <= hoog) x = ox;
            else { x = ox; z = oz; }
        }
        float nx, nz;
        grond_bots(&x, &z, 0.32f, p->y, 1.7f, &nx, &nz);
        for (int j = 0; j < d->na; j++) {
            float q[9][2];
            if (fabsf(d->a[j].x - x) > 9 || fabsf(d->a[j].z - z) > 9 || fabsf(d->a[j].y - p->y) > 1.6f) continue;
            for (int e = cirkels(&d->a[j], q); e--;) {
                const float dx = x - q[e][0], dz = z - q[e][1], a = hypotf(dx, dz);
                if (a < 1.2f && a > 0.01f) { x = q[e][0] + dx / a * 1.2f; z = q[e][1] + dz / a * 1.2f; }
            }
        }
        p->x = x; p->z = z;
    }
    const Vloer g = grond(p->x, p->z, p->y + 0.6f);
    const float gh = g.h - (water(g) ? 1.08f : 0);
    if (in->spring && p->lucht < 0.1f) { p->vy = 4.3f; p->lucht = 0.2f; }
    p->vy -= 11 * dt; p->y += p->vy * dt;
    if (p->y <= gh) { if (p->vy < -9) p->schud = 0.5f; p->y = gh; p->vy = 0; p->lucht = 0; }
    else if (p->vy <= 0 && p->y - gh < 0.45f && p->lucht < 0.15f) { p->y = gh; p->vy = 0; }
    else p->lucht += dt;
    const float v = hypotf(p->vx, p->vz);
    p->v = v;
    if (p->ogen) p->h = p->kijk + PI / 2;
    else if (v > 0.2f) p->h += hoekverschil(p->h, atan2f(-p->vz, p->vx)) * (1 - expf(-dt * 10));
    p->water = zwem;
}

int speler_instap(void) {
    if (g_ik.stand != S_LOPEN) return 0;
    const Drukte* d = verkeer();
    float beste = 4.2f; int id = 0;
    for (int i = 0; i < d->na; i++) {
        const VAuto* a = &d->a[i];
        const float dx = g_ik.x - a->x, dz = g_ik.z - a->z, u = dx * cosf(a->h) - dz * sinf(a->h), w = dx * sinf(a->h) + dz * cosf(a->h), hl = g_wagen[a->soort].L / 2;
        const float r = hypotf(fmaxf(0, fabsf(u) - hl), fmaxf(0, fabsf(w) - g_wagen[a->soort].half));
        if (r < beste && fabsf(a->y - g_ik.y) < 2 && fabsf(a->v) < 7) { beste = r; id = a->id; }
    }
    return id;
}
static void wissel(void) {
    Speler* p = &g_ik;
    if (p->stand == S_LOPEN) {
        VAuto a;
        const int id = speler_instap();
        if (!id || !verkeer_neem(id, &a)) return;
        p->x = a.x; p->y = a.y; p->z = a.z; p->h = a.h; p->vx = cosf(a.h) * a.v; p->vz = -sinf(a.h) * a.v; p->v = a.v; p->draai = p->stuur = 0;
        p->weg = a.weg; p->op = p->rol = p->veer = p->veerV = p->lucht = p->vy = 0;
        p->id = id; p->soort = a.soort; memcpy(p->kleur, a.kleur, 12);
        p->stand = S_AUTO; p->rust = 9; p->gewisseld = 1;
        return;
    }
    if (fabsf(p->v) > 7) return;
    // aan de kant van de bestuurder; staat daar een muur, dan aan de andere
    const WagenSoort* t = &g_wagen[p->soort];
    VAuto a = { .soort = p->soort, .wie = -1, .id = p->id > 0 ? p->id : 100000, .x = p->x, .y = p->y, .z = p->z, .h = p->h, .weg = p->weg };
    memcpy(a.kleur, p->kleur, 12);
    for (int i = 0; i < 2; i++) {
        const float kant = (i ? 1.0f : -1.0f) * (t->half + 0.65f);
        float x = p->x + sinf(p->h) * kant, z = p->z + cosf(p->h) * kant, nx, nz;
        const float x0 = x, z0 = z;
        grond_bots(&x, &z, 0.32f, p->y, 1.7f, &nx, &nz);
        if (!i && (hypotf(x - x0, z - z0) > 0.4f || grond_zicht(p->x, p->y + 1, p->z, x, p->y + 1, z) < 1)) continue;
        p->x = x; p->z = z;
        break;
    }
    p->y = grond(p->x, p->z, p->y + 1).h;
    p->vx = p->vz = p->vy = p->lucht = p->v = 0;
    p->stand = S_LOPEN; p->soort = -1; p->water = false; p->gewisseld = 2;
    verkeer_zet(&a);
}
void speler_stap(const Sturing* in, float dt) {
    Speler* p = &g_ik;
    if (in->stap && p->stand != S_ANDERS) wissel();
    if (in->wissel_oog) p->ogen = !p->ogen;
    if (in->kx || in->ky) p->rust = 0; else p->rust += dt;
    p->kijk -= in->kx * dt * 2.6f;
    p->neer = klem(p->neer + in->ky * dt * 1.8f, -1.35f, 1.2f);
    if (p->stand == S_AUTO) rijden(in, dt); else if (p->stand == S_LOPEN) lopen(in, dt);
    if (p->stand == S_LOPEN) {
        const Houding h = p->v < 0.2f ? H_STA : p->v < 2.85f ? H_LOOP : p->v < 4.9f ? H_REN : H_SPRINT;
        p->fase += h == H_STA ? dt / leven_pas(p->figuur, h) : p->v * dt / leven_pas(p->figuur, h);
    }
    p->los = in->achter;
}
void speler_kijk(Kijk* k, float dt) {
    Speler* p = &g_ik;
    const bool rijdt = p->stand != S_LOPEN, ander = p->stand == S_ANDERS;
    const float co = cosf(p->h), si = -sinf(p->h);
    if (rijdt && p->rust > 1.1f) {
        const float glij = p->v > 6 ? klem(atan2f(p->vz * co - p->vx * si, p->v), -0.65f, 0.65f) * 0.65f : 0;
        const float wil = p->h - glij - PI / 2 + (p->v < -1.5f ? PI : 0);
        p->kijk += hoekverschil(p->kijk, wil) * (p->rust > 8 ? 1 : 1 - expf(-dt * (1.2f + fminf(3, fabsf(p->v) * 0.25f))));
        if (p->rust > 8) p->rust = 1.2f;
        p->neer = naar(p->neer, p->ogen ? -0.06f : -0.225f, 1 - expf(-dt * 1.5f));
    }
    p->schud = fmaxf(0, p->schud - dt * 1.8f);
    const float sh = p->schud * p->schud * 0.12f, jx = sinf(k->tijd * 61) * sh, jy = sinf(k->tijd * 71 + 2) * sh;
    // de camera volgt een rustiger snelheid, anders pompt het beeld bij elk gas geven
    const float wil = fabsf(p->v), st = (wil - p->tempo) * (1 - expf(-dt * 0.4f));
    p->tempo = rijdt ? p->tempo + klem(st, -2 * dt, 2 * dt) : wil;
    const float yaw = p->kijk + (p->los ? PI : 0), s = sinf(yaw), c = cosf(yaw), cp = cosf(p->neer), sp = sinf(p->neer);
    const Plek kant = { -s * cp, sp, -c * cp };
    float hoek = 62;
    k->speler = (Plek){ p->x, p->y, p->z }; k->auto_ = rijdt;
    if (p->ogen) {
        Plek o = { p->x, p->y + (p->water ? 1.5f : 1.64f), p->z };
        if (ander) o = (Plek){ p->x + co * p->cam[3], p->y + p->cam[2], p->z + si * p->cam[3] };
        else if (rijdt) {   // over de motorkap, net voor de voorruit: de auto's hebben hier geen binnenkant die van dichtbij mooi is
            const WagenSoort* t = &g_wagen[p->soort];
            const float v = p->los ? -t->L / 2 - 0.1f : fminf(t->oog[0] + 0.85f, t->L / 2 - 0.15f);
            o = (Plek){ p->x + co * v, p->y + t->oog[1] + 0.10f + sinf(p->op) * v + p->veer * 0.45f, p->z + si * v };
        }
        k->oog = (Plek){ o.x + jx, o.y + jy, o.z };
        hoek = rijdt ? 68 + fminf(4, p->tempo * 0.1f) : 68;
    } else {
        const bool groot = rijdt && g_wagen[p->soort].groot, van = rijdt && !strcmp(g_wagen[p->soort].soort, "van");
        const float D = ander ? p->cam[0] + p->tempo * 0.04f : rijdt ? 6.4f + p->tempo * 0.055f + (van ? 1.3f : groot ? 6.5f : 0) : 3.3f, hy = ander ? p->cam[1] : groot ? 3 : rijdt ? 1.9f : 1.55f, zij = rijdt ? 0 : 0.42f;
        p->vooruit = naar(p->vooruit, rijdt ? klem(-p->draai * 0.28f, -0.28f, 0.28f) : 0, 1 - expf(-dt * 4.5f));
        const float tx = p->x + c * (zij + p->vooruit * 1.4f), tz = p->z - s * (zij + p->vooruit * 1.4f), ty = p->y + hy;
        const float px = tx - kant.x * D, py = ty - kant.y * D, pz = tz - kant.z * D;
        float f = grond_zicht(p->x, ty, p->z, px, py, pz);
        f = fminf(1, fmaxf(0.12f, f * 0.92f - 0.02f + (f >= 1 ? 0.1f : 0)));
        p->ver = f < p->ver ? f : naar(p->ver, f, 1 - expf(-dt * 4));
        const float x = naar(tx, px, p->ver), y = naar(ty, py, p->ver), z = naar(tz, pz, p->ver);
        const float g = grond(x, z, fmaxf(p->y + 1, y + 0.3f)).h + 0.28f;
        k->oog = (Plek){ x + jx, fmaxf(y, g) + jy, z };
        if (rijdt) hoek = 62 + fminf(9, p->tempo * 0.22f) + glad(12, 42, p->tempo) * 4;
    }
    p->hoek = naar(p->hoek, hoek, 1 - expf(-dt * 2));
    k->hoek = p->hoek;
    const float a = yaw + p->vooruit * 0.16f;
    k->doel = (Plek){ k->oog.x - sinf(a) * cp, k->oog.y + sp, k->oog.z - cosf(a) * cp };
}
void speler_teken(void) {
    const Speler* p = &g_ik;
    if (p->stand == S_ANDERS) return;
    if (p->stand == S_AUTO) {
        const WagenSoort* t = &g_wagen[p->soort];
        const WagenStand w = { p->x, p->y + p->veer * 0.45f, p->z, p->h, p->op, p->rol, { p->kleur[0], p->kleur[1], p->kleur[2] }, p->weg, 0.501f, klem(p->stuur, -0.7f, 0.7f) + (p->rem ? 10 : 0), p->licht, p->dienst };
        leven_wagen(p->soort, &w, true);
        leven_schaduw(p->x, p->y, p->z, p->h, tanf(p->op), t->L / 2 - 0.06f, t->half + 0.02f, 0.8f);
        if (!p->ogen) {
            const float c = cosf(p->h), s = -sinf(p->h);
            const MensStand m = { p->x + c * t->oog[0] - s * t->oog[2], p->y + t->oog[1] + p->veer * 0.45f, p->z + s * t->oog[0] + c * t->oog[2], p->h, 1, p->op, p->rol, 0, NULL, NULL };
            leven_bestuurder(p->figuur, p->soort, &m);
        }
        return;
    }
    if (p->ogen || p->ver * 3.3f < 0.9f) return;
    const MensStand m = { p->x, p->y, p->z, p->h, 1, 0, 0, 0, NULL, NULL };
    leven_mens(p->figuur, p->v < 0.2f ? H_STA : p->v < 2.85f ? H_LOOP : p->v < 4.9f ? H_REN : H_SPRINT, p->fase, &m);
    if (p->lucht < 0.1f) leven_schaduw(p->x, p->y, p->z, p->h, 0, 0.2f, 0.21f, 0.55f);
}
void speler_vraag(VSpeler* v) {
    const Speler* p = &g_ik;
    *v = (VSpeler){ p->x, p->z, p->y, p->vx, p->vz, p->h, -sinf(p->kijk), -cosf(p->kijk), p->stand != S_LOPEN, p->soort, 1, false, { { 0 } }, 0 };
}
