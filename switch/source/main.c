// Openworld Engine voor Switch (homebrew): 1 tot 4 spelers, libnx met OpenGL ES 2.0.
// Hier staat alleen wat het toestel zelf vraagt; de rest begint in app.c.
#include <switch.h>
#include <EGL/egl.h>

#include "app.h"
#include "geluid.h"
#include "invoer.h"
#include "tekenen.h"

static EGLDisplay s_disp = EGL_NO_DISPLAY;
static EGLContext s_ctx = EGL_NO_CONTEXT;
static EGLSurface s_surf = EGL_NO_SURFACE;

static bool beeld_begin(void) {
    NWindow* win = nwindowGetDefault();
    nwindowSetDimensions(win, SCREEN_W, SCREEN_H);
    s_disp = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (!s_disp) return false;
    eglInitialize(s_disp, NULL, NULL);
    eglBindAPI(EGL_OPENGL_ES_API);
    const EGLint cfgAttr[] = {
        EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
        EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
        EGL_DEPTH_SIZE, 24, EGL_NONE
    };
    EGLConfig cfg; EGLint ncfg = 0;
    eglChooseConfig(s_disp, cfgAttr, &cfg, 1, &ncfg);
    if (!ncfg) return false;
    const EGLint ctxAttr[] = { EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE };
    s_ctx = eglCreateContext(s_disp, cfg, EGL_NO_CONTEXT, ctxAttr);
    s_surf = eglCreateWindowSurface(s_disp, cfg, win, NULL);
    if (!s_ctx || !s_surf || !eglMakeCurrent(s_disp, s_surf, s_surf, s_ctx)) return false;
    eglSwapInterval(s_disp, 1);
    return true;
}
static void beeld_einde(void) {
    if (!s_disp) return;
    eglMakeCurrent(s_disp, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    if (s_ctx) eglDestroyContext(s_disp, s_ctx);
    if (s_surf) eglDestroySurface(s_disp, s_surf);
    eglTerminate(s_disp);
}

int main(int argc, char* argv[]) {
    (void)argc; (void)argv;
    romfsInit();
    const bool net = R_SUCCEEDED(socketInitializeDefault());
    invoer_begin();
    geluid_begin();

    if (beeld_begin() && app_begin("sdmc:/switch/opencity", "romfs:", net)) {
        Invoer in[MAX_SPELERS];
        Raak raak = {0};
        u64 vorige = armGetSystemTick();
        const double freq = (double)armGetSystemTickFreq();

        while (appletMainLoop()) {
            invoer_lees(in, &raak);
            const u64 nu = armGetSystemTick();
            float dt = (float)((double)(nu - vorige) / freq);
            vorige = nu;
            if (dt > 0.05f) dt = 0.05f;
            if (dt < 0.001f) dt = 1.0f / 60.0f;

            const AppVraag v = app_beeld(in, &raak, dt);
            if (v == APP_STOP) break;
            if (v == APP_KOPPEL) { if (!invoer_koppel(MAX_SPELERS)) app_koppel_mislukt(); }
            else eglSwapBuffers(s_disp, s_surf);
        }
    }

    app_einde();
    geluid_einde();
    beeld_einde();
    if (net) socketExit();
    romfsExit();
    return 0;
}
