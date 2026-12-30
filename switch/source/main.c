// Openworld Engine voor Switch (homebrew): 1 tot 4 spelers, libnx met OpenGL ES 2.0.
// Hier staat alleen wat het toestel zelf vraagt; de rest begint in app.c.
#include <switch.h>
#include <EGL/egl.h>
#include <stdio.h>
#include <string.h>

#include "app.h"
#include "geluid.h"
#include "invoer.h"
#include "kwaliteit.h"
#include "starter.h"
#include "web.h"

#define KAART "sdmc:/switch"
#define SD KAART "/opencity"
#define VENSTER_B 1920
#define VENSTER_H 1080

static EGLDisplay s_disp = EGL_NO_DISPLAY;
static EGLContext s_ctx = EGL_NO_CONTEXT;
static EGLSurface s_surf = EGL_NO_SURFACE;
static char s_starter[512];     // het bestand dat geïnstalleerd is en alles opent

static bool beeld_begin(void) {
    // Het venster is altijd zo groot als een tv; in de hand gebruiken we er 1280 bij 720 van (zie beeld_maat).
    NWindow* win = nwindowGetDefault();
    nwindowSetDimensions(win, VENSTER_B, VENSTER_H);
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
// In de houder 1080p, in de hand 720p. OpenGL telt van onderen en het venster van boven, vandaar de lege regels onderin.
static void beeld_maat(void) {
    static int s_stand = -1;
    const int stand = appletGetOperationMode() == AppletOperationMode_Console;
    if (stand == s_stand) return;
    s_stand = stand;
    const int b = stand ? 1920 : 1280, h = stand ? 1080 : 720;
    nwindowSetCrop(nwindowGetDefault(), 0, 0, b, h);
    app_maat(b, h, VENSTER_H - h);
}
static void vraag_tekst(void) {
    SwkbdConfig k;
    char uit[256] = "";
    if (R_FAILED(swkbdCreate(&k, 0))) return;
    swkbdConfigMakePresetDefault(&k);
    swkbdConfigSetHeaderText(&k, "Eigen bron");
    swkbdConfigSetSubText(&k, "Begint met https:// en eindigt op de map. Leeg is de gewone bron.");
    swkbdConfigSetGuideText(&k, "https://");
    swkbdConfigSetInitialText(&k, app_tekst());
    swkbdConfigSetStringLenMax(&k, 180);
    const Result r = swkbdShow(&k, uit, sizeof(uit));
    swkbdClose(&k);
    if (R_SUCCEEDED(r)) app_getypt(uit);
}
static bool open_hierna(const char* pad) {
    char argv[1100];
    snprintf(argv, sizeof(argv), "\"%s\" \"--van=%s\"", pad, s_starter);
    return R_SUCCEEDED(envSetNextLoad(pad, argv));
}

#ifdef EIGEN_KEUZE
#define ZELF false  // de gewone versie zou de eigen keuze steden vervangen
#else
#define ZELF true
#endif

int main(int argc, char* argv[]) {
    // Dit bestand is ook de starter: staat er een nieuwere versie op de SD-kaart, dan opent hij die meteen.
    const bool kan_openen = !envIsNso() && envHasNextLoad();
    bool kind = false;
    for (int i = 1; i < argc; i++) if (!strncmp(argv[i], "--van=", 6)) { kind = true; snprintf(s_starter, sizeof(s_starter), "%s", argv[i] + 6); }
    if (!kind && kan_openen && argc > 0 && !strncmp(argv[0], "sdmc:/", 6) && strlen(argv[0]) < 400) {
        char pad[320];
        snprintf(s_starter, sizeof(s_starter), "%s", argv[0]);
        if (starter_kies(SD, VERSIE, pad, sizeof(pad)) && open_hierna(pad)) return 0;
    }

    appletLockExit();  // sluit iemand af via HOME, dan ruimen we eerst netjes op
    romfsInit();
    const bool net = R_SUCCEEDED(socketInitializeDefault());
    invoer_begin();
    geluid_begin();
    const AppletType soort = appletGetAppletType();
    // vanaf 2.1 zitten er geen steden meer in het programma; die van het geïnstalleerde bestand blijven zo speelbaar
    const long long oud = ZELF && kind ? nro_romfs(s_starter) : -1;
    const bool oude = oud > 0 && R_SUCCEEDED(romfsMountFromFsdev(s_starter, (u64)oud, "oud"));
    const AppToestel toestel = {
        .oude_steden = oude ? "oud:" : NULL,
        .netwerk = net,
        .kaart = KAART,
        .starter = kan_openen && s_starter[0] ? s_starter : NULL,
        .zelf_bijwerken = ZELF && kan_openen && s_starter[0],
        .weinig_geheugen = soort != AppletType_Application && soort != AppletType_SystemApplication,
    };

    bool opnieuw = false, web = false;
    if (beeld_begin() && app_begin(SD, "romfs:", toestel)) {
        Invoer in[MAX_SPELERS];
        Raak raak = {0};
        double vorige = tijd_ms();
        int beelden = 0;

        while (appletMainLoop()) {
            beeld_maat();
            const double nu = tijd_ms();
            invoer_lees(in, &raak);
            kwaliteit_deel(DEEL_KNOPPEN, (float)(tijd_ms() - nu));
            const float dt = (float)((nu - vorige) * 0.001);
            vorige = nu;

            const AppVraag v = app_beeld(in, &raak, dt);
            if (v == APP_STOP) break;
            if (v == APP_HERSTART) { opnieuw = true; break; }
            if (v == APP_WEB) { web = true; break; }
            const double t = tijd_ms();
            eglSwapBuffers(s_disp, s_surf);
            kwaliteit_deel(DEEL_WISSELEN, (float)(tijd_ms() - t));
            if (v == APP_KOPPEL && !invoer_koppel(MAX_SPELERS)) app_koppel_mislukt();
            if (v == APP_TYP) vraag_tekst();
            // twee seconden beeld en knoppen: deze versie doet het
            if (kind && ++beelden == 120) starter_goed(SD);
        }
        if (kind && beelden) starter_goed(SD);
        app_einde();
    }

    geluid_einde();
    beeld_einde();
    if (net) socketExit();
    if (oude) romfsUnmount("oud");
    romfsExit();
    // zonder argumenten, zodat het geïnstalleerde bestand weer als starter begint
    if (opnieuw) {
        char a[520];
        snprintf(a, sizeof(a), "\"%s\"", s_starter);
        envSetNextLoad(s_starter, a);
    }
    // Brewser opent zo meteen het spel, zonder zijn eigen menu's; het spel zelf leest start.json
    char brewser[320];
    if (web && web_brewser(brewser)) {
        char a[420];
        snprintf(a, sizeof(a), "\"%s\" --fwd=1 --app=com.jwh.openworld", brewser);
        envSetNextLoad(brewser, a);
    }
    appletUnlockExit();
    return 0;
}
