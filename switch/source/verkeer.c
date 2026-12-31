// Zie verkeer.h. De regels komen uit game/engine/leven/{verkeer,aanvoer,voetgangers}.js: afstand houden, voorrang van rechts, uitwijken voor de speler.
#include "verkeer.h"
#include "draad.h"
#include "grond.h"
#include "leven.h"
#include "wegen.h"
#include <math.h>
#include <stdatomic.h>
#include <string.h>

const float KLEREN[18][3] = {
    { .03f, .05f, .1f }, { .02f, .02f, .022f }, { .1f, .11f, .12f }, { .18f, .03f, .03f }, { .05f, .1f, .06f }, { .24f, .17f, .09f }, { .05f, .14f, .24f },
    { .42f, .38f, .32f }, { .3f, .2f, .04f }, { .12f, .04f, .1f }, { .55f, .54f, .52f }, { .36f, .12f, .05f },
    { .035f, .055f, .11f }, { .03f, .045f, .09f }, { .018f, .018f, .02f }, { .09f, .09f, .1f }, { .2f, .16f, .1f }, { .06f, .08f, .13f } };
static const float LAK[12][3] = { { .02f, .02f, .024f }, { .30f, .31f, .33f }, { .55f, .56f, .57f }, { .74f, .75f, .76f }, { .06f, .07f, .085f }, { .015f, .04f, .13f },
    { .03f, .10f, .24f }, { .32f, .015f, .015f }, { .12f, .12f, .125f }, { .20f, .17f, .13f }, { .03f, .08f, .05f }, { .45f, .20f, .03f } };

typedef struct { VAuto u; Route r; float kijk, gat, lv, rood, wacht, vrij, tempo, ruim, vast, vx, vz, dr, los, zij; bool eigen; } Auto;
typedef struct { VFiets u; Route r; float tempo; } Fiets;
typedef struct { VMens u; Route r; float tempo, dx, dz, schrik; } Mens;
static Auto s_a[MAX_AUTO]; static int s_na;
static Fiets s_f[MAX_FIETS]; static int s_nf;
static Mens s_m[MAX_MENS]; static int s_nm;
static float s_tijd, s_nieuw; static int s_id = 1; static bool s_eerst;

// drie standen: één wordt gelezen, één is de laatste die af is, in één wordt geschreven
static Drukte s_stand[3]; static atomic_int s_af; static int s_lees, s_schrijf;
static Draad* s_draad; static atomic_bool s_stop, s_vraag; static VSpeler s_sp; static float s_dt;
typedef struct { int soort, id; float a, b, c; VAuto v; } Bericht;
static Bericht s_post[32]; static int s_posts;    // alleen aankomen als s_vraag uit staat

static float klem(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float hoekverschil(float a, float b) { return remainderf(b - a, 6.2831853f); }
static float naar(float a, float b, float t) { return a + (b - a) * t; }
static float hoogte(float x, float z, float y) {
    const Vloer g = grond(x, z, y + 1);
    return g.soort == 17 && !g.dek && y > g.h ? y : g.h;   // geen brug gebouwd: de hoogte van de route aanhouden
}
static bool te_zien(const VSpeler* s, float x, float z, float ver) {
    const float dx = x - s->x, dz = z - s->z, d = hypotf(dx, dz) + 0.01f;
    return d < ver && (d < 25 || (dx * s->kx + dz * s->kz) / d > 0.35f);
}
// ergens rond de speler een stuk weg, liefst buiten beeld
static bool plek(const VSpeler* s, WegVoor voor, float opzij, float van, float tot, float zicht, Route* r) {
    for (int t = 0; t < 10; t++) {
        const float h = kans() * 6.283f, d = naar(van, tot, kans()), x = s->x + cosf(h) * d, z = s->z + sinf(h) * d;
        uint32_t e, k; float px, py, pz, ph;
        if (te_zien(s, x, z, zicht) || !grond_er(x, z) || !weg_bij(x, z, 30, voor, &e, &k, &px, &py, &pz, &ph)) continue;
        const Weg* w = &g_weg[e];
        if (w->L < 6) continue;
        if (voor == W_AUTO && kans() > (w->k <= 3 ? 1 : w->k <= 5 ? 0.55f : 0.1f)) continue;
        if (voor == W_VOET && kans() > (w->k == 9 ? 1 : w->k <= 5 ? 0.45f : 0.7f)) continue;
        const int kant = (w->een && voor == W_AUTO) || kans() < 0.5f ? 1 : -1;
        route_begin(r, voor, opzij, e, kant, kant > 0 ? (float)k / (float)(w->n - 1) : 1 - (float)(k + 1) / (float)(w->n - 1));
        if (r->eind) continue;
        RoutePunt q; route_op(r, 0, &q);
        if (te_zien(s, q.x, q.z, zicht) || hypotf(q.x - s->x, q.z - s->z) < van * 0.7f || !grond_er(q.x, q.z)) continue;
        return true;
    }
    return false;
}
static int kies_auto(void) {
    float som = 0;
    for (int i = 0; i < g_wagens; i++) som += g_wagen[i].deel;
    const float t = kans();
    if (t < 0.05f) { const int b = wagen_nr("bus"); if (b >= 0) return b; }
    else if (t < 0.09f) { const int b = wagen_nr("hgv"); if (b >= 0) return b; }
    float r = kans() * som;
    for (int i = 0; i < g_wagens; i++) if (g_wagen[i].deel > 0 && (r -= g_wagen[i].deel) <= 0) return i;
    return 0;
}
static int kies_mens(void) {
    float som = 0;
    for (int i = 0; i < g_figuren; i++) if (!g_figuur[i].rol[0]) som += g_figuur[i].kans;
    float r = kans() * som;
    for (int i = 0; i < g_figuren; i++) if (!g_figuur[i].rol[0] && (r -= g_figuur[i].kans) <= 0) return i;
    return 0;
}
static void erbij(const VSpeler* s) {
    const float van = s_eerst ? 25 : 90;
    static Route r;
    if ((float)s_na < 26 * s->druk && s_na < MAX_AUTO && plek(s, W_AUTO, 0, van, 210, s_eerst ? 50 : 170, &r)) {
        RoutePunt q; route_op(&r, 0, &q);
        for (int i = 0; i < s_na; i++) if (hypotf(s_a[i].u.x - q.x, s_a[i].u.z - q.z) < 14) return;
        Auto* c = &s_a[s_na++];
        memset(c, 0, sizeof(*c));
        c->r = r;
        c->u.soort = kies_auto(); c->u.wie = kies_mens(); c->u.id = s_id++;
        memcpy(c->u.kleur, LAK[(int)(kans() * 11.99f)], 12);
        if (g_wagen[c->u.soort].groot) { static const float BUS[3] = { .8f, .42f, .004f }; if (!strcmp(g_wagen[c->u.soort].naam, "bus")) memcpy(c->u.kleur, BUS, 12); }
        c->u.x = q.x; c->u.z = q.z; c->u.y = hoogte(q.x, q.z, q.y); c->u.h = atan2f(-q.dz, q.dx); c->u.v = q.v * 0.7f;
        const float a = kans();
        c->tempo = (a < 0.2f ? 1.06f : a > 0.85f ? 0.86f : 0.96f) + (kans() - 0.5f) * 0.1f;
        c->ruim = a < 0.2f ? 0.88f : a > 0.85f ? 1.72f : 1.24f;
        c->gat = c->rood = 99;
    }
    if ((float)s_nm < 26 * s->druk && s_nm < MAX_MENS && plek(s, W_VOET, 0.4f + kans() * 1.2f, s_eerst ? 8 : 40, 95, s_eerst ? 10 : 80, &r)) {
        RoutePunt q; route_op(&r, 0, &q);
        Mens* m = &s_m[s_nm++];
        memset(m, 0, sizeof(*m));
        m->r = r; m->u.wie = kies_mens(); m->tempo = 1.05f + kans() * 0.6f; m->u.fase = kans(); m->u.maat = 0.95f + kans() * 0.1f;
        m->u.jas = g_figuur[m->u.wie].jas && kans() < 0.62f ? (int)(kans() * 11.99f) : -1;
        m->u.broek = g_figuur[m->u.wie].broek && kans() < 0.5f ? 12 + (int)(kans() * 5.99f) : -1;
        m->u.x = q.x; m->u.z = q.z; m->u.y = hoogte(q.x, q.z, q.y); m->u.h = atan2f(-q.dz, q.dx);
    }
    if ((float)s_nf < 8 * s->druk && s_nf < MAX_FIETS && plek(s, W_FIETS, 0, s_eerst ? 25 : 80, 170, s_eerst ? 35 : 130, &r)) {
        RoutePunt q; route_op(&r, 0, &q);
        Fiets* f = &s_f[s_nf++];
        memset(f, 0, sizeof(*f));
        const float t = kans();
        f->r = r; f->u.soort = wagen_nr(t < 0.75f ? "oma" : "cross"); f->u.wie = kies_mens(); f->tempo = 3.9f + kans() * 2;
        memcpy(f->u.kleur, LAK[(int)(kans() * 11.99f)], 12);
        f->u.x = q.x; f->u.z = q.z; f->u.y = hoogte(q.x, q.z, q.y); f->u.h = atan2f(-q.dz, q.dx); f->u.v = 4;
    }
}
// staat er op (x, z) iets in de weg? geeft de snelheid ervan langs (dx, dz)
static bool in_de_weg(const Auto* c, const VSpeler* s, float x, float z, float dx, float dz, float* lv, float* afstand) {
    for (int i = 0; i < s_na; i++) {
        const Auto* o = &s_a[i];
        const float ax = o->u.x - x, az = o->u.z - z;
        if (o == c || ax * ax + az * az > 60 || fabsf(o->u.y - c->u.y) > 3) continue;
        const float co = cosf(o->u.h), si = -sinf(o->u.h), hl = g_wagen[o->u.soort].L / 2;
        if (!o->eigen && cosf(o->u.h - c->u.h) > 0.5f) {   // half naast of achter mij: hij laat mij voor
            const float f = (o->u.x - c->u.x) * cosf(c->u.h) - (o->u.z - c->u.z) * sinf(c->u.h);
            if (f < 0.4f && (f < -0.4f || o->u.id > c->u.id)) continue;
        }
        if (fabsf(ax * co + az * si) < hl + 0.7f && fabsf(-ax * si + az * co) < 1.75f) {
            *lv = fmaxf(0, o->u.v * (co * dx + si * dz));
            if (cosf(o->u.h - c->u.h) > 0.8f) *afstand = fmaxf(0, hypotf(o->u.x - c->u.x, o->u.z - c->u.z) - g_wagen[c->u.soort].L / 2 - hl);
            return true;
        }
    }
    const float sx = s->x - x, sz = s->z - z;
    if (fabsf(s->y - c->u.y) < 3) {
        if (s->rijdt) {
            const float co = cosf(s->h), si = -sinf(s->h), hl = s->soort >= 0 ? g_wagen[s->soort].L / 2 : 1;
            if (fabsf(sx * co + sz * si) < hl + 0.7f && fabsf(-sx * si + sz * co) < 1.75f) { *lv = fmaxf(0, s->vx * dx + s->vz * dz); return true; }
        } else if (sx * sx + sz * sz < 3.6f) return true;
    }
    for (int i = 0; i < s->trams; i++) {
        const float *t = s->tram[i], co = cosf(t[2]), si = -sinf(t[2]), ax = x - t[0], az = z - t[1];
        if (fabsf(ax * co + az * si) > t[3] || fabsf(-ax * si + az * co) > 2.1f) continue;
        const float bx = c->u.x - t[0], bz = c->u.z - t[1];      // wie al op het spoor staat rijdt door
        if (fabsf(bx * co + bz * si) > t[3] + 2 || fabsf(-bx * si + bz * co) > 2.4f) return true;
    }
    for (int i = 0; i < s_nm; i++) if (fabsf(s_m[i].u.x - x) < 1.6f && fabsf(s_m[i].u.z - z) < 1.6f) return true;
    for (int i = 0; i < s_nf; i++) if (fabsf(s_f[i].u.x - x) < 1.7f && fabsf(s_f[i].u.z - z) < 1.7f) return true;
    return false;
}
static float rem_voor(float v, float g, float lv, float T, float s0) {   // Intelligent Driver Model
    const float s = (s0 + fmaxf(0, v * T + v * (v - lv) / 5.6f)) / fmaxf(0.4f, g);
    return 2.4f * s * s;
}
static void kijk(Auto* c, const VSpeler* s, const RoutePunt* q) {
    const float Lh = g_wagen[c->u.soort].L / 2;
    RoutePunt a, b;
    route_op(&c->r, c->r.s + 5, &a); route_op(&c->r, c->r.s + 17, &b);
    const float t = a.dx * b.dz - a.dz * b.dx;
    c->u.licht = t > 0.34f ? 2 : t < -0.34f ? 1 : 0;
    c->gat = c->rood = 99;
    for (float d = 3; d < 7 + c->u.v * 1.9f; d += 2.6f) {
        route_op(&c->r, c->r.s + Lh + d, &a);
        float lv = 0, af = d - 2.6f;
        if (in_de_weg(c, s, a.x - a.dz * c->zij, a.z + a.dx * c->zij, a.dx, a.dz, &lv, &af)) { c->gat = af; c->lv = lv; break; }
    }
    if (s_tijd < c->vrij) return;
    // snijden onze lijnen op hetzelfde moment, dan wacht er precies één; en wie van rechts komt op een even grote weg gaat voor
    bool rechts = false;
    for (int i = 0; i < s_na; i++) {
        const Auto* o = &s_a[i];
        const float rx = o->u.x - c->u.x, rz = o->u.z - c->u.z;
        if (o == c || o->eigen || o->u.v < 1 || rx * rx + rz * rz > 900 || fabsf(o->u.y - c->u.y) > 2) continue;
        const int ok = o->r.p[o->r.i].k;
        const float ox = cosf(o->u.h), oz = -sinf(o->u.h), det = q->dx * oz - q->dz * ox;
        if (fabsf(det) < 0.55f || (ok > q->k && c->u.v > 0.5f)) continue;
        const float s1 = (rx * oz - rz * ox) / det, s2 = (rx * q->dz - rz * q->dx) / det, stop = s1 - Lh - g_wagen[o->u.soort].half - 1.2f;
        if (stop > -0.5f && s1 < 8 + c->u.v * 2.5f && s2 > -g_wagen[o->u.soort].L / 2 - 1 && s2 < 4 + o->u.v * 3) {
            const float t1 = s1 / fmaxf(c->u.v, 3), t2 = s2 / o->u.v;
            if (fabsf(t1 - t2) < 1.8f && (ok < q->k || t2 < t1 - 0.4f || (t2 <= t1 + 0.4f && o->u.id > c->u.id)) && stop > c->u.v * c->u.v / 14 - 1) c->rood = fminf(c->rood, fmaxf(0, stop));
        }
        const float px = rx - q->dx * (Lh + 7), pz = rz - q->dz * (Lh + 7), zij = pz * q->dx - px * q->dz;
        if (o->u.v > 2.2f && ok <= q->k && zij > 2.5f && zij < 13 && px * ox + pz * oz < -1.5f && fabsf(px * oz - pz * ox) < 6) rechts = true;
    }
    if (!rechts) c->wacht = 0;
    else if ((c->wacht += 0.1f) > 4) { c->wacht = 0; c->vrij = s_tijd + 5; }
    else c->rood = fminf(c->rood, 3.2f);
}
static bool rijd(Auto* c, float dt, const VSpeler* s) {   // false: mag weg
    const float ver = hypotf(c->u.x - s->x, c->u.z - s->z);
    if (c->eigen) return ver < 260;
    if (ver > 250 || !grond_er(c->u.x, c->u.z)) return false;
    if (c->los > 0) {   // aangereden: hij glijdt en rolt uit, en rijdt daarna weer verder
        c->los -= dt;
        const float k = expf(-dt * 2.2f);
        c->vx *= k; c->vz *= k; c->dr *= expf(-dt * 3);
        c->u.x += c->vx * dt; c->u.z += c->vz * dt; c->u.h += c->dr * dt;
        float nx, nz; grond_bots(&c->u.x, &c->u.z, 0.9f, c->u.y + 0.1f, 1.2f, &nx, &nz);
        c->u.y = hoogte(c->u.x, c->u.z, c->u.y); c->u.v = 0; c->u.rem = true;
        return true;
    }
    route_verder(&c->r);
    if (c->r.eind && c->r.s > c->r.p[c->r.n - 1].s - 4) return ver < 60 ? (c->u.v = 0, true) : false;
    RoutePunt q, w;
    route_op(&c->r, c->r.s, &q); route_op(&c->r, c->r.s + 6 + c->u.v * 0.9f, &w);
    float vt = fminf(q.v * c->tempo, w.v * c->tempo + 1.5f);
    if ((c->kijk -= dt) < 0) { c->kijk = 0.1f; kijk(c, s, &q); }
    // hoort hij een sirene achter zich of van voren, dan gaat hij rustig aan de kant
    const float fx = cosf(c->u.h), fz = -sinf(c->u.h), sx = c->u.x - s->x, sz = c->u.z - s->z;
    const bool kant = s->sirene && ver < 75 && sx * cosf(s->h) - sz * sinf(s->h) > -6 && fabsf(fx * cosf(s->h) - fz * sinf(s->h)) > 0.7f;
    if (kant) vt = fminf(vt, ver < 40 ? 2.2f : 5);
    // komt de speler hem tegemoet op een smalle weg, dan houdt hij zoveel rechts als nodig is om er langs te kunnen
    const float voor = -sx * fx - sz * fz, naast = -sx * -fz - sz * fx + c->zij;
    float opzij = kant ? 1.5f : 0;
    if (s->rijdt && voor > -7 && voor < 45 && fabsf(naast) < 3.2f && fx * cosf(s->h) - fz * sinf(s->h) < -0.7f)
        opzij = fmaxf(opzij, klem(naast + g_wagen[c->u.soort].half + (s->soort >= 0 ? g_wagen[s->soort].half : 1) + 0.45f, 0, 1.6f));
    c->zij = naar(c->zij, opzij, 1 - expf(-dt * 1.4f));
    float rem = 0;
    if (c->gat < 90) { c->gat = fmaxf(0, c->gat - (c->u.v - c->lv) * dt); rem = rem_voor(c->u.v, c->gat, c->lv, c->ruim, 2); }
    if (c->rood < 90) { c->rood = fmaxf(0, c->rood - c->u.v * dt); rem = fmaxf(rem, rem_voor(c->u.v, c->rood + 1, 0, 0.5f, 1)); }
    const float a = klem(klem((vt - c->u.v) * 1.6f, -5, 2) - rem, -8, 2.4f);
    c->u.v = fmaxf(0, c->u.v + a * dt);
    c->u.rem = a < -0.8f || c->u.v < 0.2f;
    c->vast = c->u.v < 0.3f ? c->vast + dt : 0;
    if (c->vast > 20 && !te_zien(s, c->u.x, c->u.z, 160)) return false;
    c->r.s += c->u.v * dt; c->u.weg += c->u.v * dt;
    const float wb = g_wagen[c->u.soort].groot ? 2.8f : 1.3f;
    route_op(&c->r, c->r.s + wb, &q); route_op(&c->r, c->r.s - wb, &w);
    const float h = atan2f(-(q.z - w.z), q.x - w.x), dh = hoekverschil(c->u.h, h);
    c->u.stuur = naar(c->u.stuur, klem(dh * 6 / fmaxf(1, c->u.v * dt * 20), -0.5f, 0.5f), 0.15f);
    c->u.h += dh * fminf(1, dt * 12);
    // na een duw glijdt hij rustig terug naar zijn baan
    const float tx = (q.x + w.x) / 2 - q.dz * c->zij, tz = (q.z + w.z) / 2 + q.dx * c->zij, d = hypotf(tx - c->u.x, tz - c->u.z), k = d > 0.6f + c->u.v * dt * 2 ? fminf(1, dt * (1 + c->u.v)) : 1;
    c->u.x = naar(c->u.x, tx, k); c->u.z = naar(c->u.z, tz, k);
    const float g1 = hoogte(q.x, q.z, q.y), g2 = hoogte(w.x, w.z, w.y), y = (g1 + g2) / 2;
    c->u.y = fabsf(c->u.y - y) > 1 ? y : naar(c->u.y, y, fminf(1, dt * 14));
    c->u.op = atan2f(g1 - g2, wb * 2) - a * 0.006f;
    return true;
}
static bool fiets(Fiets* f, float dt, const VSpeler* s) {
    if (hypotf(f->u.x - s->x, f->u.z - s->z) > 200 || !grond_er(f->u.x, f->u.z)) return false;
    route_verder(&f->r);
    if (f->r.eind) return false;
    RoutePunt q, w;
    route_op(&f->r, f->r.s + 3, &w); route_op(&f->r, f->r.s, &q);
    float doel = f->tempo;
    for (int i = 0; i < s_na; i++) if (fabsf(s_a[i].u.x - w.x) < 2.2f && fabsf(s_a[i].u.z - w.z) < 2.2f && s_a[i].u.v > 0.5f) doel = 0;
    if (hypotf(s->x - w.x, s->z - w.z) < (s->rijdt ? 3.4f : 1.4f)) doel = 0;
    f->u.v = naar(f->u.v, doel, 1 - expf(-dt * (doel ? 1.2f : 5)));
    f->r.s += f->u.v * dt; f->u.weg += f->u.v * dt;
    route_op(&f->r, f->r.s, &q);
    const float dh = hoekverschil(f->u.h, atan2f(-(w.z - q.z), w.x - q.x));
    f->u.h += dh * fminf(1, dt * 7);
    f->u.helt = naar(f->u.helt, klem(-dh * f->u.v * 0.12f, -0.3f, 0.3f), fminf(1, dt * 5));
    f->u.x = q.x; f->u.z = q.z; f->u.y = naar(f->u.y, hoogte(q.x, q.z, q.y), fminf(1, dt * 14));
    return true;
}
static bool loop(Mens* m, float dt, const VSpeler* s) {
    if (hypotf(m->u.x - s->x, m->u.z - s->z) > 120 || !grond_er(m->u.x, m->u.z)) return false;
    route_verder(&m->r);
    if (m->r.eind) return false;
    // op tijd opzij: voor een auto ver uit de buurt, dwars op zijn richting
    float tx = 0, tz = 0;
    const float sv = hypotf(s->vx, s->vz);
    for (int k = 0; k < 2; k++) {
        const float ox = s->x + s->vx * 1.5f * (float)k, oz = s->z + s->vz * 1.5f * (float)k, R = k ? 3.8f : s->rijdt ? 3.2f + sv * 0.55f : 1.1f;
        const float dx = m->u.x - ox, dz = m->u.z - oz, d = hypotf(dx, dz);
        if (d > R || d < 0.01f || (k && (!s->rijdt || sv < 4))) continue;
        float nx = dx / d, nz = dz / d;
        if (sv > 2) { const float kant = dx * -s->vz + dz * s->vx < 0 ? -1.0f : 1.0f; nx = -s->vz / sv * kant; nz = s->vx / sv * kant; }
        tx += nx * (R - d) / R; tz += nz * (R - d) / R;
        if (sv > 4) m->schrik = 1.2f;
    }
    const float sp = m->schrik > 0 ? 6 : 2.2f;
    m->schrik = fmaxf(0, m->schrik - dt);
    m->dx += tx * sp * dt * 2; m->dz += tz * sp * dt * 2;
    if (tx == 0 && tz == 0) { const float k = expf(-dt * 0.7f); m->dx *= k; m->dz *= k; }
    const float l = hypotf(m->dx, m->dz);
    if (l > 3.2f) { m->dx *= 3.2f / l; m->dz *= 3.2f / l; }
    // wacht aan de kant als er een auto over het pad komt
    RoutePunt q;
    route_op(&m->r, m->r.s + 2.2f, &q);
    float v = m->schrik > 0 ? 0.4f : m->tempo;
    for (int i = 0; i < s_na && v > 0; i++) {
        const VAuto* a = &s_a[i].u;
        const float ax = q.x - a->x, az = q.z - a->z, voor = ax * cosf(a->h) - az * sinf(a->h), dwars = ax * sinf(a->h) + az * cosf(a->h);
        if (a->v > 0.6f && voor > -3 && voor < 4 + a->v * 2 && fabsf(dwars) < 1.9f && fabsf((m->u.x - a->x) * sinf(a->h) + (m->u.z - a->z) * cosf(a->h)) > 1.5f) v = 0;
    }
    m->r.s += v * dt;
    route_op(&m->r, m->r.s, &q);
    float x = q.x + m->dx, z = q.z + m->dz, nx, nz;
    grond_bots(&x, &z, 0.3f, m->u.y, 1.5f, &nx, &nz);
    const float vx = (x - m->u.x) / dt, vz = (z - m->u.z) / dt, w = hypotf(vx, vz);
    m->u.v = naar(m->u.v, fminf(w, 5), fminf(1, dt * 8));
    if (w > 0.25f) m->u.h += hoekverschil(m->u.h, atan2f(-vz, vx)) * fminf(1, dt * 7);
    m->u.x = x; m->u.z = z; m->u.y = naar(m->u.y, hoogte(x, z, q.y), fminf(1, dt * 12));
    const Houding h = m->u.v < 0.2f ? H_STA : m->u.v > 2.3f ? H_REN : H_LOOP;
    m->u.fase += h == H_STA ? dt / leven_pas(m->u.wie, H_STA) : m->u.v * dt / leven_pas(m->u.wie, h);
    return true;
}
static void stap(float dt, const VSpeler* s) {
    s_tijd += dt;

    for (int i = 0; i < s_posts; i++) {
        const Bericht* b = &s_post[i];
        if (b->soort == 3) { if (s_na == MAX_AUTO) s_na--; Auto* c = &s_a[s_na++]; memset(c, 0, sizeof(*c)); c->u = b->v; c->u.staat = c->eigen = true; c->u.v = 0; continue; }
        if (b->soort == 4) {
            int k = 0;
            while (k < s_na && s_a[k].u.id != b->id) k++;
            if (k == MAX_AUTO) continue;
            if (k == s_na) memset(&s_a[s_na++], 0, sizeof(Auto));
            s_a[k].u = b->v; s_a[k].eigen = true;
            continue;
        }
        for (int k = 0; k < s_na; k++) if (s_a[k].u.id == b->id) {
            if (b->soort == 1) { Auto* c = &s_a[k]; if (!c->eigen) c->los = 1.6f; c->vx = b->a; c->vz = b->b; c->dr = b->c; }
            else s_a[k] = s_a[--s_na];
            break;
        }
    }
    s_posts = 0;
    if ((s_nieuw -= dt) < 0) { s_nieuw = 0.12f; for (int k = 0; k < (s_eerst ? 60 : 1); k++) erbij(s); s_eerst = false; }
    // één stap van hooguit een dertigste tel, anders schieten auto's door elkaar heen
    for (; dt > 1e-4f; dt -= 1 / 30.0f) {
        const float d = fminf(dt, 1 / 30.0f);
        for (int i = s_na; i--;) if (!rijd(&s_a[i], d, s)) s_a[i] = s_a[--s_na];
        for (int i = s_nf; i--;) if (!fiets(&s_f[i], d, s)) s_f[i] = s_f[--s_nf];
        for (int i = s_nm; i--;) if (!loop(&s_m[i], d, s)) s_m[i] = s_m[--s_nm];
    }
    Drukte* u = &s_stand[s_schrijf];
    u->na = s_na; u->nf = s_nf; u->nm = s_nm;
    for (int i = 0; i < s_na; i++) u->a[i] = s_a[i].u;
    for (int i = 0; i < s_nf; i++) u->f[i] = s_f[i].u;
    for (int i = 0; i < s_nm; i++) u->m[i] = s_m[i].u;
    s_schrijf = atomic_exchange(&s_af, s_schrijf | 4) & 3;
}
static void werk(void* a) {
    (void)a;
    while (!atomic_load(&s_stop)) {
        if (!atomic_load(&s_vraag)) { draad_slaap(1); continue; }
        stap(s_dt, &s_sp);
        atomic_store(&s_vraag, false);
    }
}
void verkeer_begin(void) {
    s_na = s_nf = s_nm = s_posts = 0; s_tijd = s_nieuw = 0; s_eerst = true;
    memset(s_stand, 0, sizeof(s_stand));
    s_lees = 0; s_schrijf = 1; atomic_store(&s_af, 2);
    atomic_store(&s_stop, false); atomic_store(&s_vraag, false);
    s_dt = 0;
    s_draad = draad_start(werk, NULL, 2, false);
}
void verkeer_einde(void) { atomic_store(&s_stop, true); draad_wacht(s_draad); s_draad = NULL; }
static float s_over;
static Bericht s_wacht[32]; static int s_wachtend;
void verkeer_stap(float dt, const VSpeler* s) {
    s_over = fminf(s_over + dt, 0.2f);
    if (atomic_load(&s_vraag)) return;   // nog bezig met de vorige: dan de volgende keer een grotere stap
    memcpy(s_post, s_wacht, sizeof(Bericht) * (size_t)s_wachtend);
    s_posts = s_wachtend; s_wachtend = 0;
    grond_plek(s->x, s->z);              // nu rekent er niemand, dus er mogen tegels weg
    s_sp = *s; s_dt = s_over; s_over = 0;
    atomic_store(&s_vraag, true);
}
const Drukte* verkeer(void) {
    if (atomic_load(&s_af) & 4) s_lees = atomic_exchange(&s_af, s_lees) & 3;
    return &s_stand[s_lees];
}
static void post(Bericht b) { if (s_wachtend < 32) s_wacht[s_wachtend++] = b; }
void verkeer_duw(int id, float vx, float vz, float draai) { post((Bericht){ .soort = 1, .id = id, .a = vx, .b = vz, .c = draai }); }
int verkeer_neem(int id, VAuto* a) {
    const Drukte* d = verkeer();
    for (int i = 0; i < d->na; i++) if (d->a[i].id == id) { *a = d->a[i]; post((Bericht){ .soort = 2, .id = id }); return 1; }
    return 0;
}
void verkeer_zet(const VAuto* a) { post((Bericht){ .soort = 3, .id = a->id, .v = *a }); }
void verkeer_volg(const VAuto* a) {
    for (int i = 0; i < s_wachtend; i++) if (s_wacht[i].soort == 4 && s_wacht[i].id == a->id) { s_wacht[i].v = *a; return; }
    post((Bericht){ .soort = 4, .id = a->id, .v = *a });
}
void verkeer_haal(int id) {
    const Drukte* d = verkeer();
    for (int i = 0; i < s_wachtend; i++) if (s_wacht[i].soort == 4 && s_wacht[i].id == id) s_wacht[i--] = s_wacht[--s_wachtend];
    for (int i = 0; i < d->na; i++) if (d->a[i].id == id) { post((Bericht){ .soort = 2, .id = id }); return; }
}
