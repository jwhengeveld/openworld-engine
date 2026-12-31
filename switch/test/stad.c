// Speelt het spel na op een computer, met ANGLE in plaats van de videokaart van de Switch, en bewaart beelden als PPM.
//   stad <map van de stad> <uit> <stap> ...
// Een stap is tellen:knoppen:x:y:kx:ky (- als er geen knop bij is), bijvoorbeeld 3:ZR:0.2 (drie tellen gas en een beetje naar rechts) of 1:Y (instappen of uitstappen).
// Met de knop ROBOT rijdt de proef zelf over de route naar het doel, remt voor anderen, en drukt op A als hij stilstaat.
// Na elke stap komt er een beeld bij en een regel met waar de speler is.
#include "draad.h"
#include "gl3.h"
#include "grond.h"
#include "treinen.h"
#include "kaart.h"
#include "schilder.h"
#include "speler.h"
#include "stadspel.h"
#include "taak.h"
#include "tekenen.h"
#include "trams.h"
#include "vakken.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <EGL/egl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define B 1280
#define H 720
static EGLDisplay s_d; static EGLSurface s_s;
static double nu(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (double)t.tv_sec * 1000 + (double)t.tv_nsec * 1e-6; }
static bool begin(void) {
    s_d = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (!eglInitialize(s_d, NULL, NULL)) return false;
    eglBindAPI(EGL_OPENGL_ES_API);
    const EGLint c[] = { EGL_RENDERABLE_TYPE, 0x40, EGL_SURFACE_TYPE, EGL_PBUFFER_BIT, EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_DEPTH_SIZE, 24, EGL_NONE };
    EGLConfig cf; EGLint n = 0;
    eglChooseConfig(s_d, c, &cf, 1, &n);
    const EGLint m[] = { EGL_WIDTH, B, EGL_HEIGHT, H, EGL_NONE }, a[] = { EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE };
    s_s = n ? eglCreatePbufferSurface(s_d, cf, m) : EGL_NO_SURFACE;
    return s_s && eglMakeCurrent(s_d, s_s, s_s, eglCreateContext(s_d, cf, EGL_NO_CONTEXT, a));
}
static void bewaar(const char* pad) {
    uint8_t* p = malloc(B * H * 4);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, B, H, GL_RGBA, GL_UNSIGNED_BYTE, p);
    FILE* f = fopen(pad, "wb");
    if (f) {
        fprintf(f, "P6\n%d %d\n255\n", B, H);
        for (int y = H - 1; y >= 0; y--) for (int x = 0; x < B; x++) fwrite(p + (y * B + x) * 4, 1, 3, f);
        fclose(f);
    }
    free(p);
}
static uint32_t knoppen(const char* s) {
    static const struct { const char* n; uint32_t k; } K[] = { { "A", K_A }, { "B", K_B }, { "X", K_X }, { "Y", K_Y }, { "ZR", K_ZR }, { "ZL", K_ZL }, { "L", K_L }, { "R", K_R },
        { "PLUS", K_PLUS }, { "MIN", K_MIN }, { "RS", K_RS }, { "LS", K_LS }, { "OP", K_OP }, { "NEER", K_NEER }, { "LINKS", K_LINKS }, { "RECHTS", K_RECHTS }, { "ROBOT", 1u << 31 } };
    uint32_t u = 0;
    char b[64];
    snprintf(b, sizeof(b), "%s", s);
    for (char* t = strtok(b, "+"); t; t = strtok(NULL, "+")) for (size_t i = 0; i < sizeof(K) / sizeof(K[0]); i++) if (!strcmp(t, K[i].n)) u |= K[i].k;
    return u;
}
// Op een toestel duurt geen beeld precies even lang; met een vaste maat bleef een fout in de laatste kleine tijdstap onzichtbaar.
static float maat(void) { static uint32_t z = 7; z = z * 1103515245 + 12345; const float r = (float)((z >> 16) & 1023) / 1023; return (r < 0.6f ? 1 : 2) / 60.0f + (r - 0.3f) * 0.0011f; }
static void robot(Invoer* k, float dt) {
    const float TOP = g_taak == T_RACE ? 24 : 15;
    static float stil, terug; static int om;
    float x, z, x2, z2;
    k->vast = 0; k->x = 0;
    if (taak_klaar()) return;
    stil = fabsf(g_ik.v) < 0.5f ? stil + dt : 0;
    if (stil > 1.2f && ((om = (om + 1) % 40) == 0)) k->nieuw = K_A;
    if (!doel_punt(5 + fabsf(g_ik.v) * 0.5f, &x, &z) || !doel_punt(12 + fabsf(g_ik.v) * 1.5f, &x2, &z2)) { k->vast = g_ik.v > 0.3f ? K_ZL : 0; return; }
    if (g_taak == T_KART) { float x3 = x2, z3 = z2; doel_punt(16 + g_ik.v * 1.3f, &x3, &z3); const float d3 = remainderf(atan2f(-(z3 - z2), x3 - x2) - g_ik.h, 2 * PI_F); if (doel_punt(6 + g_ik.v * 0.35f, &x2, &z2)) {} k->x = clampf(-remainderf(atan2f(-(z2 - g_ik.z), x2 - g_ik.x) - g_ik.h, 2 * PI_F) * 2.4f, -1, 1); k->vast = g_ik.v < fminf(26, 9 + 14 / fmaxf(0.25f, fabsf(d3))) ? K_ZR : K_ZL; if (om++ % 5 == 0) k->nieuw |= K_A; return; }
    if (g_taak == T_TRAM) {
        const float wil = fminf(tram_mag(0, 0) > 0 ? 13 : 0, sqrtf(2 * 0.9f * fmaxf(0, doel_ver() - 0.6f)));
        k->vast = g_ik.v < wil - 0.4f ? K_ZR : g_ik.v > wil ? K_ZL : 0;
        return;
    }
    if (g_taak == T_TREIN) {
        float wil = sqrtf(2 * 0.8f * fmaxf(0, doel_ver() - 0.5f));
        for (float d = 0; d < 300; d += 20) { const float q = trein_mag(g_mijn.spoor, g_mijn.s + d); wil = fminf(wil, sqrtf(q * q + 1.4f * d)); }
        k->vast = g_ik.v < wil - 0.6f ? K_ZR : g_ik.v > wil ? K_ZL : 0;
        return;
    }
    // klem tegen iets aan: even achteruit
    if (stil > 5 && doel_ver() > 25) { terug = 1.6f; stil = 0; }
    if ((terug -= dt) > 0) { k->vast = K_ZL; k->x = 0.5f; return; }
    // de route loopt midden over de weg; een mens houdt rechts
    if (g_taak != T_RACE) { const float l = hypotf(x2 - x, z2 - z) + 0.01f, rx = -(z2 - z) / l * 1.1f, rz = (x2 - x) / l * 1.1f; x += rx; z += rz; x2 += rx; z2 += rz; }
    const float d = remainderf(atan2f(-(z - g_ik.z), x - g_ik.x) - g_ik.h, 2 * PI_F), d2 = remainderf(atan2f(-(z2 - g_ik.z), x2 - g_ik.x) - g_ik.h, 2 * PI_F);
    k->x = clampf(-d * 2.2f, -1, 1);
    float wil = clampf(TOP - fabsf(d2) * TOP, 3.5f, TOP);
    if (doel_ver() < 60 && g_taak != T_RACE) wil = fminf(wil, sqrtf(fmaxf(0, 2 * 2.5f * (fmaxf(doel_ver(), 0) - 2))));
    const Drukte* a = verkeer();
    for (int i = 0; i < a->na + a->nf; i++) {
        const float ax = (i < a->na ? a->a[i].x : a->f[i - a->na].x) - g_ik.x, az = (i < a->na ? a->a[i].z : a->f[i - a->na].z) - g_ik.z;
        const float voor = ax * cosf(g_ik.h) - az * sinf(g_ik.h), zij = ax * sinf(g_ik.h) + az * cosf(g_ik.h);
        if (voor > 3 && voor < 9 + g_ik.v * 1.6f && fabsf(zij) < 1.7f && stil < 6) wil = fminf(wil, fmaxf(0, (voor - 9) * 0.5f));
    }
    if (g_ik.v < wil - 0.3f) k->vast |= K_ZR; else if (g_ik.v > wil + 0.8f) k->vast |= g_ik.v > 0.5f ? K_ZL : 0;
}
// hoeveel auto's er in een tram staan
static int geraakt(void) {
    int n = 0;
    const Drukte* d = verkeer();
    for (int i = 0; g_taak != T_KART && i < g_trams; i++) for (int b = 0; b < BAKKEN; b++) for (int j = 0; j < d->na; j++) {
        const float x = d->a[j].x - g_tram[i].m[b].x, z = d->a[j].z - g_tram[i].m[b].z, c = cosf(g_tram[i].m[b].h), s = -sinf(g_tram[i].m[b].h);
        n += g_tram[i].m[b].er && fabsf(d->a[j].y - g_tram[i].m[b].y) < 2 && fabsf(x * c + z * s) < 3 && fabsf(-x * s + z * c) < 1.6f;
    }
    return n;
}
// hoeveel rijdende auto's er met een wiel in het groen zitten; s_rijdt telt alle rijdende auto's
static int s_rijdt;
static int berm(void) {
    int n = 0;
    const Drukte* d = verkeer();
    for (int j = 0; j < d->na; j++) {
        if (fabsf(d->a[j].v) < 1) continue;
        s_rijdt++;
        const float c = cosf(d->a[j].h), s = -sinf(d->a[j].h);
        bool groen = false;
        for (int k = -1; k <= 1; k += 2) {
            const int t = grond(d->a[j].x - s * 0.75f * (float)k, d->a[j].z + c * 0.75f * (float)k, d->a[j].y + 1).soort;
            groen |= (t >= 10 && t <= 13) || t == 16 || t == 17 || t == 23;
        }
        n += groen;
    }
    return n;
}
// spoelt de dienst van de treinen door tot er vlak bij de speler een overweg dichtgaat
static void wacht_op_trein(void) {
    for (int n = 0; n < 9000; n++) {
        treinen_stap(0.1f);
        for (int i = 0; i < g_overwegen; i++) if (g_over[i].dicht && hypotf(g_over[i].x - g_ik.x, g_over[i].z - g_ik.z) < 60) { printf("na %.0f s gaat overweg %d dicht\n", 0.1 * n, i); return; }
    }
    printf("geen trein gezien\n");
}
int main(int argc, char** argv) {
    if (argc < 4 || !begin()) { fprintf(stderr, "geen beeld of te weinig gegevens\n"); return 2; }
    if (!tekenen_begin("romfs")) return 1;
    tekenen_maat(B, H, 0);
    double t = nu();
    if (!stadspel_begin(argv[1])) { fprintf(stderr, "de stad is niet te lezen\n"); return 1; }
    Invoer in[MAX_SPELERS];
    memset(in, 0, sizeof(in));
    in[0].aan = true;
    int n = 0;
    while (g_ik.figuur == 0 && g_ik.soort == 0 && n < 6000) { stadspel_beeld(in, 1 / 30.0f); eglSwapBuffers(s_d, s_s); draad_slaap(3); n++; }
    for (int i = 0; i < 90; i++) { stadspel_beeld(in, 1 / 30.0f); draad_slaap(8); }   // de platen en modellen komen vanzelf
    printf("laden %.0f ms in %d beelden\n", nu() - t, n);
    int uit = 0;
    for (int i = 3; i < argc; i++) {
        float tel = 1, x = 0, y = 0, kx = 0, ky = 0; char k[64] = "";
        if (sscanf(argv[i], "%f:%63[^:]:%f:%f:%f:%f", &tel, k, &x, &y, &kx, &ky) < 1) return 2;
        if (!strcmp(k, "GA")) { stadspel_reis(x, y); x = y = 0; }
        if (!strcmp(k, "TREIN")) wacht_op_trein();
        const uint32_t v = knoppen(k);
        double meest = 0, som = 0; int beelden = 0, raak = 0, groen = 0; s_rijdt = 0;
        for (float dt; tel > 0; tel -= dt, beelden++) {
            dt = maat();
            in[0].nieuw = v & ~in[0].vast; in[0].vast = v; in[0].x = x; in[0].y = y; in[0].kx = kx; in[0].ky = ky;
            if (v >> 31) { in[0].nieuw = 0; robot(&in[0], dt); }
            const double a = nu();
            if (stadspel_beeld(in, dt) == SPEL_STOP) uit = 1;
            glFinish();
            raak += geraakt(); groen += berm();
            const double d = nu() - a;
            som += d; if (d > meest) meest = d;
            draad_slaap(v >> 31 ? 1 : 6);
        }
        in[0].vast = 0;
        const Drukte* d = verkeer();
        printf("%d %-14s plek %.1f %.1f %.1f, %.0f km/u, %s, %d auto's %d fietsen %d mensen, beeld %.1f ms (hoogste %.1f), %d keer, %d driehoeken, %d auto's in een tram, %.1f%% in de berm, fout %x\n", i - 3, argv[i],
            g_ik.x, g_ik.y, g_ik.z, g_ik.v * 3.6f, g_ik.stand == S_AUTO ? "auto" : g_ik.stand == S_LOPEN ? "lopen" : "rit", d->na, d->nf, d->nm, som / (beelden ? beelden : 1), meest, g_telling.keer, g_telling.drie, raak, 100.0 * groen / (s_rijdt ? s_rijdt : 1), glGetError());
        char pad[600];
        snprintf(pad, sizeof(pad), "%s/%d.ppm", argv[2], i - 3);
        bewaar(pad);
        if (uit) break;
    }
    stadspel_einde();
    return 0;
}
