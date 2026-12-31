// Zie kaart.h.
#include "kaart.h"
#include "gl3.h"
#include "pak.h"
#include "tekenen.h"
#include "toetsenbord.h"
#include "wegen.h"
#include "wiskunde.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define WIT RGB(0xffffff)
#define NACHT RGB(0x071D47)
#define DONKER ((Kleur){ 0.03f, 0.06f, 0.12f, 0.86f })
#define ROUTE_K RGB(0x1769e0)
#define DOEL_K RGB(0xd8001a)
#define PUNTEN 700

KaartGegevens g_kaart;
static Pak s_p; static bool s_er;
static GLuint s_plaat;
static uint16_t* s_naam; static uint32_t s_namen; static const char** s_heet;   // per weg het nummer van zijn straat
static bool s_doel, s_vastpad, s_stip; static float s_dx, s_dz, s_wacht, s_af; static char s_dnaam[64];
static float s_r[PUNTEN][2]; static int s_rn;
static const Punt** s_l; static int s_ln; static char s_zoek[64];   // wat er in de lijst staat, en waarop gezocht is
static bool s_lijst; static int s_soort, s_regel; static float s_x, s_z, s_k, s_tik, s_ox, s_oy;

bool kaart_er(void) { return s_er; }
static int op_naam(const void* a, const void* b) { return strcmp(((const Punt*)a)->naam, ((const Punt*)b)->naam); }
static Baan baan(bool kart) {
    Baan b = { .naam = pak_tekst(&s_p) };
    b.tekst = kart ? pak_tekst(&s_p) : "";
    b.rondes = (int)pak_u32(&s_p); b.n = (int)pak_u32(&s_p);
    if (b.n < 2 || b.n > 4000) { s_p.fout = true; b.n = 0; return b; }
    const uint32_t m = (uint32_t)b.n * (kart ? 3 : 2);
    b.p = malloc(m * 4); pak_f32s(&s_p, b.p, m);
    return b;
}
static uint32_t tel(uint32_t max) { const uint32_t n = pak_u32(&s_p); if (n > max) s_p.fout = true; return s_p.fout ? 0 : n; }
bool kaart_begin(const char* map) {
    char pad[600];
    KaartGegevens* k = &g_kaart;
    memset(k, 0, sizeof(*k));
    s_er = s_doel = false; s_rn = 0;
    snprintf(pad, sizeof(pad), "%s/spel.bin", map);
    if (!pak_open(&s_p, pad)) return false;
    if (pak_u32(&s_p) != 1) { pak_dicht(&s_p); return false; }
    k->b = (int)pak_u32(&s_p); k->h = (int)pak_u32(&s_p);
    k->x = pak_f32(&s_p); k->z = pak_f32(&s_p); k->m = pak_f32(&s_p);
    uint32_t n, st;
    void* beeld = pak_rij(&s_p, &n, &st);
    s_er = true;
    if (beeld && k->b > 0 && k->h > 0 && k->b <= 4096 && k->h <= 4096 && n == (uint32_t)(k->b * k->h) && st == 2) {
        glActiveTexture(GL_TEXTURE0);
        glGenTextures(1, &s_plaat);
        glBindTexture(GL_TEXTURE_2D, s_plaat);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 2);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, k->b, k->h, 0, GL_RGB, GL_UNSIGNED_SHORT_5_6_5, beeld);
        glGenerateMipmap(GL_TEXTURE_2D);
        glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR_MIPMAP_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    } else s_p.fout = true;
    free(beeld);
    s_namen = tel(60000);
    s_heet = calloc(s_namen + 1, sizeof(char*)); k->straat = calloc(s_namen + 1, sizeof(Punt));
    for (uint32_t i = 0; i < s_namen && !s_p.fout; i++) {
        Punt q = { .naam = pak_tekst(&s_p) }; q.x = pak_f32(&s_p); q.z = pak_f32(&s_p);
        s_heet[i] = q.naam;
        if (q.x < 1e8f) k->straat[k->straten++] = q;
    }
    qsort(k->straat, (size_t)k->straten, sizeof(Punt), op_naam);
    s_naam = pak_rij(&s_p, &n, &st);
    if (!s_naam || n != g_wegen || st != 2) s_p.fout = true;
    k->plekken = (int)tel(4000); k->plek = calloc((size_t)k->plekken + 1, sizeof(Punt));
    for (int i = 0; i < k->plekken; i++) { k->plek[i].naam = pak_tekst(&s_p); k->plek[i].x = pak_f32(&s_p); k->plek[i].z = pak_f32(&s_p); }
    k->ziekenhuis.naam = pak_tekst(&s_p); k->ziekenhuis.x = pak_f32(&s_p); k->ziekenhuis.z = pak_f32(&s_p);
    k->lijnen = (int)tel(200); k->lijn = calloc((size_t)k->lijnen + 1, sizeof(Lijn));
    for (int i = 0; i < k->lijnen && !s_p.fout; i++) {
        Lijn* l = &k->lijn[i];
        l->nr = pak_tekst(&s_p); l->naar = pak_tekst(&s_p); l->soort = (int)pak_u32(&s_p); l->kleur = pak_u32(&s_p); l->n = (int)pak_u32(&s_p);
        l->p = pak_rij(&s_p, &n, &st);
        if (!l->p || (int)n != l->n || st != 16 || l->n < 2) { s_p.fout = true; break; }
        l->hn = (int)tel(200); l->h = calloc((size_t)l->hn + 1, sizeof(Halte));
        for (int q = 0; q < l->hn; q++) { l->h[q].naam = pak_tekst(&s_p); l->h[q].s = pak_f32(&s_p); }
    }
    k->races = (int)tel(100); k->race = calloc((size_t)k->races + 1, sizeof(Baan));
    for (int i = 0; i < k->races && !s_p.fout; i++) k->race[i] = baan(false);
    k->karts = (int)tel(100); k->kart = calloc((size_t)k->karts + 1, sizeof(Baan));
    for (int i = 0; i < k->karts && !s_p.fout; i++) k->kart[i] = baan(true);
    if (s_p.fout) { fprintf(stderr, "spel.bin klopt niet\n"); kaart_einde(); return false; }
    return true;
}
void kaart_einde(void) {
    KaartGegevens* k = &g_kaart;
    if (!s_er) return;
    for (int i = 0; k->lijn && i < k->lijnen; i++) { free(k->lijn[i].p); free(k->lijn[i].h); }
    for (int i = 0; k->race && i < k->races; i++) free(k->race[i].p);
    for (int i = 0; k->kart && i < k->karts; i++) free(k->kart[i].p);
    free(k->straat); free(k->plek); free(k->lijn); free(k->race); free(k->kart); free(s_heet); free(s_naam); free(s_l); s_l = NULL;
    if (s_plaat) glDeleteTextures(1, &s_plaat);
    s_plaat = 0; s_heet = NULL; s_naam = NULL;
    memset(k, 0, sizeof(*k));
    pak_dicht(&s_p);
    s_er = s_doel = false;
}
const char* kaart_straat(float x, float z) {
    uint32_t e, q; float a, b, c, d;
    if (!s_er || !weg_bij(x, z, 40, W_AUTO, &e, &q, &a, &b, &c, &d) || s_naam[e] >= s_namen) return "";
    return s_heet[s_naam[e]];
}

// ---- waar je heen wilt
void doel_pad(const float (*p)[2], int n, bool stip) {
    if (n < 2) return;
    s_rn = n < PUNTEN ? n : PUNTEN; memcpy(s_r, p, (size_t)s_rn * sizeof(s_r[0]));
    s_stip = stip;
    s_doel = s_vastpad = true; s_dx = p[s_rn - 1][0]; s_dz = p[s_rn - 1][1]; s_dnaam[0] = 0;
}
void doel_zet(float x, float z, const char* naam) {
    // schuift het doel een stukje op, dan blijft de oude route staan tot de nieuwe er is
    if (!s_doel || s_vastpad || hypotf(x - s_dx, z - s_dz) > 120) { s_rn = 0; s_af = 0; }
    s_doel = s_stip = true; s_vastpad = false; s_dx = x; s_dz = z; s_wacht = 0; snprintf(s_dnaam, sizeof(s_dnaam), "%s", naam ? naam : ""); }
void doel_weg(void) { s_doel = s_vastpad = false; s_rn = 0; }
bool doel_er(void) { return s_doel; }
// waar op de route ben ik? Geeft de afstand tot de lijn en zet *v op het punt erna
static float bij_route(float x, float z, int* v) {
    float b = 1e9f;
    for (int i = 0; i + 1 < s_rn; i++) {
        const float vx = s_r[i + 1][0] - s_r[i][0], vz = s_r[i + 1][1] - s_r[i][1], t = clampf(((x - s_r[i][0]) * vx + (z - s_r[i][1]) * vz) / (vx * vx + vz * vz + 1e-6f), 0, 1);
        const float d = hypotf(s_r[i][0] + vx * t - x, s_r[i][1] + vz * t - z);
        if (d < b) { b = d; *v = i + 1; }
    }
    return b;
}
void doel_stap(float dt, float x, float z) {
    if (!s_doel) return;
    s_wacht -= dt;
    int v = 0;
    if (s_wacht <= 0 && !s_vastpad) { s_wacht = 2.5f; float b = 1e9f; if (s_rn) b = hypotf(s_r[s_rn - 1][0] - s_dx, s_r[s_rn - 1][1] - s_dz); if (b > 12 || bij_route(x, z, &v) >= 30) s_rn = weg_zoek(x, z, s_dx, s_dz, s_r, PUNTEN); }
    if (s_rn > 1 && bij_route(x, z, &v) < 30) {     // wat je gehad hebt gaat eraf
        if (v > 1) { memmove(s_r, s_r + v - 1, (size_t)(s_rn - v + 1) * sizeof(s_r[0])); s_rn -= v - 1; }
        s_af = hypotf(s_r[1][0] - x, s_r[1][1] - z);
        for (int i = 2; i < s_rn; i++) s_af += hypotf(s_r[i][0] - s_r[i - 1][0], s_r[i][1] - s_r[i - 1][1]);
    }
}
float doel_ver(void) { return s_af; }
bool doel_punt(float ver, float* x, float* z) {
    if (!s_doel || s_rn < 2) return false;
    int i = 1;
    for (float d; i < s_rn - 1 && (d = hypotf(s_r[i + 1][0] - s_r[i][0], s_r[i + 1][1] - s_r[i][1])) < ver; i++) ver -= d;
    const int j = i + 1 < s_rn ? i + 1 : i;
    const float d = hypotf(s_r[j][0] - s_r[i][0], s_r[j][1] - s_r[i][1]), t = d > 0.01f ? clampf(ver / d, 0, 1) : 0;
    *x = s_r[i][0] + (s_r[j][0] - s_r[i][0]) * t; *z = s_r[i][1] + (s_r[j][1] - s_r[i][1]) * t;
    return true;
}

// ---- tekenen: een venster op de kaart. mx, mz = midden, k = beeldpunten per meter
typedef struct { float x, y, b, h, mx, mz, k; } Venster;
static float vx(const Venster* v, float x) { return v->x + v->b / 2 + (x - v->mx) * v->k; }
static float vy(const Venster* v, float z) { return v->y + v->h / 2 + (z - v->mz) * v->k; }
static bool binnen(const Venster* v, float x, float y, float r) { return x > v->x + r && y > v->y + r && x < v->x + v->b - r && y < v->y + v->h - r; }
// een lijn die netjes ophoudt bij de rand van het venster
static void lijn(const Venster* v, float x0, float z0, float x1, float z1, float dik, Kleur k) {
    float a = vx(v, x0), b = vy(v, z0), t0 = 0, t1 = 1;
    const float dx = vx(v, x1) - a, dy = vy(v, z1) - b, P[4] = { -dx, dx, -dy, dy }, Q[4] = { a - v->x, v->x + v->b - a, b - v->y, v->y + v->h - b };
    for (int i = 0; i < 4; i++) {
        if (fabsf(P[i]) < 1e-6f) { if (Q[i] < 0) return; continue; }
        const float t = Q[i] / P[i];
        if (P[i] < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
    }
    if (t0 < t1) ui_lijn(a + dx * t0, b + dy * t0, a + dx * t1, b + dy * t1, dik, k);
}
static void pijl(float x, float y, float h, float r) {
    const float c = cosf(h), s = -sinf(h);
    for (int i = 0; i < 2; i++) {
        const float q = i ? r : r * 1.45f; const Kleur k = i ? ROUTE_K : WIT;
        ui_driehoek(x + c * q, y + s * q, x - c * q * 0.8f - s * q * 0.75f, y - s * q * 0.8f + c * q * 0.75f, x - c * q * 0.35f, y - s * q * 0.35f, k);
        ui_driehoek(x + c * q, y + s * q, x - c * q * 0.8f + s * q * 0.75f, y - s * q * 0.8f - c * q * 0.75f, x - c * q * 0.35f, y - s * q * 0.35f, k);
    }
}
static void ondergrond(const Venster* v) {
    const KaartGegevens* g = &g_kaart;
    const float bm = v->b / v->k, hm = v->h / v->k, W = (float)g->b * g->m, H = (float)g->h * g->m, u0 = (v->mx - bm / 2 - g->x) / W, w0 = (v->mz - hm / 2 - g->z) / H;
    ui_plaat(s_plaat, v->x, v->y, v->b, v->h, u0, w0, u0 + bm / W, w0 + hm / H);
}
static void route_teken(const Venster* v, float dik) {
    if (!s_doel) return;
    for (int i = 0; i + 1 < s_rn; i++) lijn(v, s_r[i][0], s_r[i][1], s_r[i + 1][0], s_r[i + 1][1], dik, ROUTE_K);
    if (!s_stip) return;
    // buiten beeld blijft de stip aan de rand staan, zodat je weet welke kant je op moet
    const float r = dik * 1.5f, x = clampf(vx(v, s_dx), v->x + r + 4, v->x + v->b - r - 4), y = clampf(vy(v, s_dz), v->y + r + 4, v->y + v->h - r - 4);
    ui_rond(x, y, r + 2.5f, WIT); ui_rond(x, y, r, DOEL_K);
}
void kaart_klein(float x, float z, float h) {
    if (!s_er) return;
    const Venster v = { 32, 508, 180, 180, x, z, 0.62f };
    ondergrond(&v); route_teken(&v, 5);
    for (int i = 0; i < 2; i++) { ui_rect(v.x - 3, i ? v.y + v.h : v.y - 3, v.b + 6, 3, WIT); ui_rect(i ? v.x + v.b : v.x - 3, v.y, 3, v.h, WIT); }
    pijl(v.x + v.b / 2, v.y + v.h / 2, h, 9);
    if (!s_doel || s_vastpad || s_af < 20) return;
    char t[96];
    if (s_af > 950) snprintf(t, sizeof(t), "%.1f km", s_af / 1000); else snprintf(t, sizeof(t), "%d m", (int)(s_af / 10 + 0.5f) * 10);
    for (char* p = t; *p; p++) if (*p == '.') *p = ',';
    ui_rect(224, 652, ui_breedte(3, t) + 28, 39, DONKER); ui_tekst(238, 661, 3, WIT, t);
}

// ---- het grote scherm
#define REGELS 11
// kleine letters zonder accenten, zodat "ijsselstein" en "beneden" ook gevonden worden als er tekens op staan
static void kaal(char* uit, size_t n, const char* s) {
    static const char L[] = "aaaaaaaceeeeiiiidnooooo-ouuuuypsaaaaaaaceeeeiiiidnooooo-ouuuuypy";
    size_t u = 0;
    for (const uint8_t* p = (const uint8_t*)s; *p && u + 1 < n; p++) {
        if (*p == 0xC3 && p[1] >= 0x80) { uit[u++] = L[*++p - 0x80]; continue; }
        if (*p == '.' || *p == '\'' || *p == '-') continue;
        uit[u++] = *p >= 'A' && *p <= 'Z' ? (char)(*p + 32) : (char)*p;
    }
    uit[u] = 0;
}
static void lijst_maak(void) {
    const KaartGegevens* g = &g_kaart;
    char q[64], t[128];
    kaal(q, sizeof(q), s_zoek);
    s_ln = 0; s_regel = 0; s_tik = s_oy = 0;
    if (!s_l && !(s_l = malloc((size_t)(g->straten + g->plekken + 1) * sizeof(*s_l)))) return;
    if (!q[0]) { for (int i = 0; i < (s_soort ? g->plekken : g->straten); i++) s_l[s_ln++] = (s_soort ? g->plek : g->straat) + i; return; }
    // gezocht wordt in straten en plekken samen; wat er precies mee begint staat bovenaan
    for (int beurt = 0; beurt < 2; beurt++) for (int s = 0; s < 2; s++) for (int i = 0; i < (s ? g->plekken : g->straten); i++) {
        const Punt* p = (s ? g->plek : g->straat) + i;
        kaal(t, sizeof(t), p->naam);
        const char* w = strstr(t, q);
        if (w && (w == t) == !beurt) s_l[s_ln++] = p;
    }
}
void kaart_open(float x, float z) { s_x = x; s_z = z; s_k = 0.8f; s_lijst = false; s_soort = 0; s_zoek[0] = 0; s_ox = s_oy = 0; }
static KaartVraag lijst_stap(const Invoer* k, float dt, float* x, float* z) {
    if (k->nieuw & K_MIN) { s_lijst = false; return KAART_DOOR; }
    if (k->nieuw & K_B) { if (s_zoek[0]) { s_zoek[0] = 0; lijst_maak(); } else s_lijst = false; return KAART_DOOR; }
    if (k->nieuw & K_X) { char t[64]; if (toetsenbord("Zoek een straat of plek", NULL, "Naam van de straat", s_zoek, t, sizeof(t))) { snprintf(s_zoek, sizeof(s_zoek), "%s", t); lijst_maak(); } return KAART_DOOR; }
    if ((k->nieuw & (K_ZL | K_ZR)) && g_kaart.plekken && !s_zoek[0]) { s_soort ^= 1; lijst_maak(); return KAART_DOOR; }
    const int n = s_ln;
    if (!n) return KAART_DOOR;
    // ingedrukt houden loopt door, en steeds vlugger. Op en neer per regel, links en rechts per letter, L en R per bladzijde
    const int op = (k->vast & K_NEER) || k->y < -0.5f ? 1 : (k->vast & K_OP) || k->y > 0.5f ? -1 : 0, zij = (k->vast & K_RECHTS) || k->x > 0.6f ? 1 : (k->vast & K_LINKS) || k->x < -0.6f ? -1 : 0;
    const int blad = (k->vast & K_R) ? 1 : (k->vast & K_L) ? -1 : 0;
    if (!op && !zij && !blad) s_tik = s_oy = 0;
    else if ((s_tik -= dt) <= 0) {
        s_tik = s_oy == 0 ? 0.35f : fmaxf(op ? 0.04f : 0.15f, 0.13f - s_oy * 0.004f); s_oy += 1;
        if (blad) s_regel = (int)clampf((float)(s_regel + blad * REGELS), 0, (float)n - 1);
        else if (op) s_regel = (s_regel + op + n) % n;
        else {
            const char c = s_l[s_regel]->naam[0];
            while (s_regel + zij >= 0 && s_regel + zij < n && s_l[s_regel]->naam[0] == c) s_regel += zij;
            if (zij < 0) { const char d = s_l[s_regel]->naam[0]; while (s_regel > 0 && s_l[s_regel - 1]->naam[0] == d) s_regel--; }
        }
    }
    s_x = s_l[s_regel]->x; s_z = s_l[s_regel]->z;
    if (k->nieuw & K_Y) { doel_zet(s_x, s_z, s_l[s_regel]->naam); return KAART_DICHT; }
    if (k->nieuw & K_A) { *x = s_x; *z = s_z; return KAART_REIS; }
    return KAART_DOOR;
}
KaartVraag kaart_scherm(const Invoer* k, float dt, float* x, float* z) {
    if (s_lijst) return lijst_stap(k, dt, x, z);
    if (k->nieuw & (K_B | K_MIN | K_PLUS)) return KAART_DICHT;
    if (k->nieuw & K_X) { s_lijst = true; lijst_maak(); return KAART_DOOR; }
    const float px = k->x + (k->vast & K_RECHTS ? 1 : 0) - (k->vast & K_LINKS ? 1 : 0), py = k->y + (k->vast & K_OP ? 1 : 0) - (k->vast & K_NEER ? 1 : 0);
    s_ox += (px - s_ox) * fminf(1, dt * 10); s_oy += (py - s_oy) * fminf(1, dt * 10);
    s_x = clampf(s_x + s_ox * dt * 620 / s_k, g_kaart.x, g_kaart.x + (float)g_kaart.b * g_kaart.m);
    s_z = clampf(s_z - s_oy * dt * 620 / s_k, g_kaart.z, g_kaart.z + (float)g_kaart.h * g_kaart.m);
    if (k->vast & (K_ZR | K_R | K_SR)) s_k = fminf(3, s_k * expf(dt * 1.6f));
    if (k->vast & (K_ZL | K_L | K_SL)) s_k = fmaxf(0.18f, s_k * expf(-dt * 1.6f));
    if (k->nieuw & K_Y) { if (s_doel && hypotf(s_dx - s_x, s_dz - s_z) < 40) doel_weg(); else { doel_zet(s_x, s_z, kaart_straat(s_x, s_z)); return KAART_DICHT; } }
    if (k->nieuw & K_A) { *x = s_x; *z = s_z; return KAART_REIS; }
    return KAART_DOOR;
}
static void naamplaat(float x, float y, const char* t) {
    const float b = ui_breedte(2, t);
    ui_rect(x - b / 2 - 7, y - 4, b + 14, 23, (Kleur){ 1, 1, 1, 0.92f }); ui_tekst(x - b / 2, y, 2, NACHT, t);
}
void kaart_teken(float x, float z, float h) {
    const Venster v = { s_lijst ? 520 : 0, 0, s_lijst ? 760 : 1280, 720, s_x, s_z, s_k };
    const float mx = v.x + v.b / 2, my = v.h / 2;
    tekenen_leeg(NACHT);
    ondergrond(&v); route_teken(&v, 8);
    if (s_k > 0.45f) {
        // namen die elkaar zouden raken blijven weg
        float bezet[60][4]; int n = 0;
        for (int s = 1; s >= 0; s--) {
            const Punt* L = s ? g_kaart.plek : g_kaart.straat;
            const int m = s ? g_kaart.plekken : s_k > 0.9f ? g_kaart.straten : 0;
            for (int i = 0; i < m && n < 60; i++) {
                const float a = vx(&v, L[i].x), c = vy(&v, L[i].z), hb = ui_breedte(2, L[i].naam) / 2 + 10;
                bool vrij = binnen(&v, a, c, 0) && a - hb > v.x && a + hb < v.x + v.b && c < 640 && (fabsf(a - mx) > hb + 16 || fabsf(c - my) > 34);
                for (int q = 0; vrij && q < n; q++) if (fabsf(bezet[q][0] - a) < bezet[q][2] + hb && fabsf(bezet[q][1] - c) < 32) vrij = false;
                if (!vrij) continue;
                bezet[n][0] = a; bezet[n][1] = c; bezet[n++][2] = hb;
                if (s) { ui_rond(a, c - 13, 6, WIT); ui_rond(a, c - 13, 4, DOEL_K); }
                naamplaat(a, c - 5, L[i].naam);
            }
        }
    }
    const float a = vx(&v, x), c = vy(&v, z);
    if (binnen(&v, a, c, 14)) pijl(a, c, h, 13);
    ui_lijn(mx - 14, my, mx + 14, my, 6, WIT); ui_lijn(mx, my - 14, mx, my + 14, 6, WIT);
    ui_lijn(mx - 12, my, mx + 12, my, 3, DOEL_K); ui_lijn(mx, my - 12, mx, my + 12, 3, DOEL_K);
    if (!s_lijst) {
        const char* st = kaart_straat(s_x, s_z);
        if (st[0]) { const float b = ui_breedte(3, st) + 40; ui_rect(640 - b / 2, 28, b, 45, DONKER); ui_tekst(640 - b / 2 + 20, 40, 3, WIT, st); }
        const char* u = "A hierheen   Y route   X straten   ZL en ZR zoom   B terug";
        const float b = ui_breedte(3, u) + 48;
        ui_rect(640 - b / 2, 652, b, 45, DONKER); ui_tekst(640 - b / 2 + 24, 664, 3, WIT, u);
        return;
    }
    const Kleur zacht = { 1, 1, 1, 0.7f };
    ui_rect(0, 0, 520, 720, NACHT);
    if (s_zoek[0]) { char q[90]; snprintf(q, sizeof(q), "Zoek: %s", s_zoek); ui_tekst_in(48, 40, 424, 4, WIT, q); }
    else {
        ui_tekst(48, 40, 4, s_soort ? (Kleur){ 1, 1, 1, 0.5f } : WIT, "Straten");
        if (g_kaart.plekken) ui_tekst(260, 40, 4, s_soort ? WIT : (Kleur){ 1, 1, 1, 0.5f }, "Plekken");
    }
    const int van = s_regel < 5 || s_ln <= REGELS ? 0 : s_regel + 6 > s_ln ? s_ln - REGELS : s_regel - 5;
    if (!s_ln) ui_tekst(48, 107, 3, WIT, "Niets gevonden");
    for (int i = 0; i < REGELS && van + i < s_ln; i++) {
        const float y = 92 + 45 * (float)i; const bool ik = van + i == s_regel;
        if (ik) ui_rect(32, y, 456, 41, WIT);
        ui_tekst_in(48, y + 11, 424, 3, ik ? NACHT : WIT, s_l[van + i]->naam);
    }
    ui_tekst(48, 604, 2, WIT, "A hierheen   Y route   X zoeken   B terug");
    ui_tekst(48, 634, 2, zacht, "L en R: vorige en volgende pagina");
    ui_tekst(48, 660, 2, zacht, "Links en rechts: vorige en volgende letter");
    if (g_kaart.plekken && !s_zoek[0]) ui_tekst(48, 686, 2, zacht, "ZL en ZR: straten of plekken");
}
