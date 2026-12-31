// Speelt het spel na op een computer, met ANGLE in plaats van de videokaart van de Switch, en bewaart beelden als PPM.
//   stad <map van de stad> <uit> <stap> ...
// Een stap is tellen:knoppen:x:y:kx:ky (- als er geen knop bij is), bijvoorbeeld 3:ZR:0.2 (drie tellen gas en een beetje naar rechts) of 1:Y (instappen of uitstappen).
// Na elke stap komt er een beeld bij en een regel met waar de speler is.
#include "draad.h"
#include "gl3.h"
#include "schilder.h"
#include "speler.h"
#include "stadspel.h"
#include "tekenen.h"
#include "vakken.h"
#include "verkeer.h"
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
        { "PLUS", K_PLUS }, { "MIN", K_MIN }, { "RS", K_RS }, { "LS", K_LS }, { "OP", K_OP }, { "NEER", K_NEER } };
    uint32_t u = 0;
    char b[64];
    snprintf(b, sizeof(b), "%s", s);
    for (char* t = strtok(b, "+"); t; t = strtok(NULL, "+")) for (size_t i = 0; i < sizeof(K) / sizeof(K[0]); i++) if (!strcmp(t, K[i].n)) u |= K[i].k;
    return u;
}
// Op een toestel duurt geen beeld precies even lang; met een vaste maat bleef een fout in de laatste kleine tijdstap onzichtbaar.
static float maat(void) { static uint32_t z = 7; z = z * 1103515245 + 12345; const float r = (float)((z >> 16) & 1023) / 1023; return (r < 0.6f ? 1 : 2) / 60.0f + (r - 0.3f) * 0.0011f; }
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
        const uint32_t v = knoppen(k);
        double meest = 0, som = 0; int beelden = 0;
        for (float dt; tel > 0; tel -= dt, beelden++) {
            dt = maat();
            in[0].nieuw = v & ~in[0].vast; in[0].vast = v; in[0].x = x; in[0].y = y; in[0].kx = kx; in[0].ky = ky;
            const double a = nu();
            if (stadspel_beeld(in, dt) == SPEL_STOP) uit = 1;
            glFinish();
            const double d = nu() - a;
            som += d; if (d > meest) meest = d;
            draad_slaap(6);
        }
        in[0].vast = 0;
        const Drukte* d = verkeer();
        printf("%d %-14s plek %.1f %.1f %.1f, %.0f km/u, %s, %d auto's %d fietsen %d mensen, beeld %.1f ms (hoogste %.1f), %d keer, %d driehoeken, fout %x\n", i - 3, argv[i],
            g_ik.x, g_ik.y, g_ik.z, g_ik.v * 3.6f, g_ik.stand == S_AUTO ? "auto" : "lopen", d->na, d->nf, d->nm, som / (beelden ? beelden : 1), meest, g_telling.keer, g_telling.drie, glGetError());
        char pad[600];
        snprintf(pad, sizeof(pad), "%s/%d.ppm", argv[2], i - 3);
        bewaar(pad);
        if (uit) break;
    }
    stadspel_einde();
    return 0;
}
