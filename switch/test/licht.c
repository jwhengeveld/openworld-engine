// Tekent de lichte stand op een computer, met ANGLE in plaats van de videokaart van de Switch, en schrijft beelden weg als PPM.
//   licht <map van de stad> <uit> x,y,z,x,y,z,hoek ...      (oog en doel; y mag "+2" zijn: zoveel boven de grond)
#include "grond.h"
#include "schilder.h"
#include "vakken.h"
#include "draad.h"
#include <EGL/egl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define B 1280
#define H 720
static double nu(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (double)t.tv_sec * 1000 + (double)t.tv_nsec * 1e-6; }
static bool begin(void) {
    EGLDisplay d = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (!eglInitialize(d, NULL, NULL)) return false;
    eglBindAPI(EGL_OPENGL_ES_API);
    const EGLint c[] = { EGL_RENDERABLE_TYPE, 0x40, EGL_SURFACE_TYPE, EGL_PBUFFER_BIT, EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_DEPTH_SIZE, 24, EGL_NONE };
    EGLConfig cf; EGLint n = 0;
    eglChooseConfig(d, c, &cf, 1, &n);
    const EGLint m[] = { EGL_WIDTH, B, EGL_HEIGHT, H, EGL_NONE }, a[] = { EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE };
    EGLSurface s = n ? eglCreatePbufferSurface(d, cf, m) : EGL_NO_SURFACE;
    return s && eglMakeCurrent(d, s, s, eglCreateContext(d, cf, EGL_NO_CONTEXT, a));
}
static void bewaar(const char* pad) {
    uint8_t* p = malloc(B * H * 4);
    glPixelStorei(GL_PACK_ALIGNMENT, 1);
    glReadPixels(0, 0, B, H, GL_RGBA, GL_UNSIGNED_BYTE, p);
    FILE* f = fopen(pad, "wb");
    if (!f) { free(p); return; }
    fprintf(f, "P6\n%d %d\n255\n", B, H);
    for (int y = H - 1; y >= 0; y--) for (int x = 0; x < B; x++) fwrite(p + (y * B + x) * 4, 1, 3, f);
    fclose(f); free(p);
}
int main(int argc, char** argv) {
    if (argc < 4 || !begin()) { fprintf(stderr, "geen beeld of te weinig gegevens\n"); return 2; }
    double t = nu();
    Pak p;
    if (!schilder_begin(argv[1], &p)) { fprintf(stderr, "basis.bin is niet te lezen (%d, %zu van %zu)\n", p.fout, p.o, p.n); return 1; }
    pak_dicht(&p);
    printf("basis %.0f ms\n", nu() - t); t = nu();
    while (schilder_klaarzetten() < 1) { }
    printf("shaders en platen %.0f ms\n", nu() - t); t = nu();
    if (!grond_begin(argv[1]) || !vakken_begin(argv[1])) return 1;
    printf("vaste dingen %.0f ms\n", nu() - t);
    for (int i = 3; i < argc; i++) {
        float x, z, dx, dy, dz, hoek; char ys[32];
        if (sscanf(argv[i], "%f,%31[^,],%f,%f,%f,%f,%f", &x, ys, &z, &dx, &dy, &dz, &hoek) != 7) return 2;
        t = nu();
        grond_plek(x, z); vakken_plek(x, z, 0, 0);
        for (int k = 0; k < 4000; k++) { draad_slaap(2); vakken_plek(x, z, 0, 0); if (!vakken_kaart(4u << 20) && grond_er(x, z)) break; }
        const float y = ys[0] == '+' ? grond(x, z, 1e9f).h + (float)atof(ys + 1) : (float)atof(ys);
        const Kijk k = { { x, y, z }, { dx, ys[0] == '+' ? y + dy : dy, dz }, hoek, 18.2f, { x, y - 1.6f, z }, false };
        printf("laden %.0f ms", nu() - t);
        double tt = 0;
        for (int b = 0; b < 40; b++) {     // de platen komen na de eerste keer tekenen binnen
            const double a = nu();
            schilder_beeld(&k, B, H, 0, 1);
            vakken_teken();
            schilder_af();
            glFinish();
            tt = nu() - a;
            vakken_kaart(4u << 20);
            draad_slaap(15);
        }
        printf(", beeld %.1f ms, %d keer tekenen, %d driehoeken, fout %x\n", tt, g_telling.keer, g_telling.drie, glGetError());
        char pad[600];
        snprintf(pad, sizeof(pad), "%s/%d.ppm", argv[2], i - 3);
        bewaar(pad);
    }
    vakken_einde(); grond_einde(); schilder_einde();
    return 0;
}
