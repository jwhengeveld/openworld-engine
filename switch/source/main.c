// Nieuwegein 3D + Kart GP (1-4P Split-Screen) — 100% Offline Nintendo Switch Homebrew
// Hardware-accelerated Tegra X1 (EGL + OpenGL ES 2.0 + libnx). Locked 60 FPS, zero network calls.
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <switch.h>
#include <EGL/egl.h>
#include <GLES2/gl2.h>

#include "nieuwegein_map.h"

#define SCREEN_W 1280
#define SCREEN_H 720
#define PI_F 3.14159265f
#define MAX_KARTS 6
#define MAX_DYN_VERTS 48000
#define MAX_UI_VERTS 16000
#define MAX_STATIC_VERTS 42000
#define MAX_HAZARDS 32
#define MAX_PROJ 24

typedef struct { float x, y, z, r, g, b; } Vtx;
typedef struct { float x, y, r, g, b, a; } UIVtx;

typedef struct { float m[16]; } Mat4;

// ---- Math helpers (column-major OpenGL) ----
static void mat_ident(Mat4* o) {
    memset(o->m, 0, sizeof(o->m));
    o->m[0] = o->m[5] = o->m[10] = o->m[15] = 1.0f;
}
static Mat4 mat_mul(const Mat4* a, const Mat4* b) {
    Mat4 r;
    for (int c = 0; c < 4; c++)
        for (int row = 0; row < 4; row++) {
            float s = 0.0f;
            for (int k = 0; k < 4; k++) s += a->m[k*4+row] * b->m[c*4+k];
            r.m[c*4+row] = s;
        }
    return r;
}
static Mat4 mat_persp(float fov_deg, float aspect, float zn, float zf) {
    Mat4 r; memset(r.m, 0, sizeof(r.m));
    float f = 1.0f / tanf(fov_deg * PI_F / 360.0f);
    r.m[0] = f / aspect;
    r.m[5] = f;
    r.m[10] = (zf + zn) / (zn - zf);
    r.m[11] = -1.0f;
    r.m[14] = (2.0f * zf * zn) / (zn - zf);
    return r;
}
static Mat4 mat_look(float ex, float ey, float ez, float tx, float ty, float tz) {
    float fx = tx - ex, fy = ty - ey, fz = tz - ez;
    float fl = sqrtf(fx*fx + fy*fy + fz*fz); if (fl < 1e-4f) fl = 1.0f;
    fx /= fl; fy /= fl; fz /= fl;
    float rx = -fz, ry = 0.0f, rz = fx;
    float rl = sqrtf(rx*rx + rz*rz); if (rl < 1e-4f) rl = 1.0f;
    rx /= rl; rz /= rl;
    float ux = ry*fz - rz*fy, uy = rz*fx - rx*fz, uz = rx*fy - ry*fx;
    Mat4 r; mat_ident(&r);
    r.m[0] = rx;  r.m[4] = ry;  r.m[8]  = rz;  r.m[12] = -(rx*ex + ry*ey + rz*ez);
    r.m[1] = ux;  r.m[5] = uy;  r.m[9]  = uz;  r.m[13] = -(ux*ex + uy*ey + uz*ez);
    r.m[2] = -fx; r.m[6] = -fy; r.m[10] = -fz; r.m[14] = (fx*ex + fy*ey + fz*ez);
    return r;
}
static float ang_diff(float a, float b) {
    float d = fmodf(b - a + PI_F, 2.0f * PI_F);
    if (d < 0.0f) d += 2.0f * PI_F;
    return d - PI_F;
}
static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

// ---- Dynamic batch buffers (zero heap churn per frame!) ----
static Vtx g_static[MAX_STATIC_VERTS];
static int g_static_n = 0;
static Vtx g_dyn[MAX_DYN_VERTS];
static int g_dyn_n = 0;
static UIVtx g_ui[MAX_UI_VERTS];
static int g_ui_n = 0;

static void push_tri(Vtx* buf, int* cnt, int cap,
                     float x0, float y0, float z0, float x1, float y1, float z1, float x2, float y2, float z2,
                     float r, float g, float b) {
    if (*cnt + 3 > cap) return;
    int i = *cnt;
    buf[i]   = (Vtx){x0, y0, z0, r, g, b};
    buf[i+1] = (Vtx){x1, y1, z1, r, g, b};
    buf[i+2] = (Vtx){x2, y2, z2, r, g, b};
    *cnt = i + 3;
}
static void push_quad(Vtx* buf, int* cnt, int cap,
                      float x0, float y0, float z0, float x1, float y1, float z1,
                      float x2, float y2, float z2, float x3, float y3, float z3,
                      float r, float g, float b) {
    push_tri(buf, cnt, cap, x0,y0,z0, x1,y1,z1, x2,y2,z2, r,g,b);
    push_tri(buf, cnt, cap, x0,y0,z0, x2,y2,z2, x3,y3,z3, r,g,b);
}
static void push_box_rot(Vtx* buf, int* cnt, int cap,
                         float cx, float cy, float cz, float hw, float hh, float hd,
                         float yaw, float r, float g, float b) {
    float co = cosf(yaw), si = sinf(yaw);
    float px[8], py[8], pz[8];
    const float sx[8] = {-1, 1, 1,-1, -1, 1, 1,-1};
    const float sy[8] = {-1,-1,-1,-1,  1, 1, 1, 1};
    const float sz[8] = {-1,-1, 1, 1, -1,-1, 1, 1};
    for (int i = 0; i < 8; i++) {
        float lx = sx[i]*hw, lz = sz[i]*hd;
        px[i] = cx + lx*co + lz*si;
        py[i] = cy + sy[i]*hh;
        pz[i] = cz - lx*si + lz*co;
    }
    // Top
    push_quad(buf,cnt,cap, px[4],py[4],pz[4], px[5],py[5],pz[5], px[6],py[6],pz[6], px[7],py[7],pz[7], r*1.08f, g*1.08f, b*1.08f);
    // Front (+z)
    push_quad(buf,cnt,cap, px[3],py[3],pz[3], px[2],py[2],pz[2], px[6],py[6],pz[6], px[7],py[7],pz[7], r*0.92f, g*0.92f, b*0.92f);
    // Back (-z)
    push_quad(buf,cnt,cap, px[1],py[1],pz[1], px[0],py[0],pz[0], px[4],py[4],pz[4], px[5],py[5],pz[5], r*0.78f, g*0.78f, b*0.78f);
    // Right (+x)
    push_quad(buf,cnt,cap, px[2],py[2],pz[2], px[1],py[1],pz[1], px[5],py[5],pz[5], px[6],py[6],pz[6], r*0.86f, g*0.86f, b*0.86f);
    // Left (-x)
    push_quad(buf,cnt,cap, px[0],py[0],pz[0], px[3],py[3],pz[3], px[7],py[7],pz[7], px[4],py[4],pz[4], r*0.72f, g*0.72f, b*0.72f);
}

static void ui_rect(float x, float y, float w, float h, float r, float g, float b, float a) {
    if (g_ui_n + 6 > MAX_UI_VERTS) return;
    int i = g_ui_n;
    g_ui[i]   = (UIVtx){x,   y,   r,g,b,a};
    g_ui[i+1] = (UIVtx){x+w, y,   r,g,b,a};
    g_ui[i+2] = (UIVtx){x+w, y+h, r,g,b,a};
    g_ui[i+3] = (UIVtx){x,   y,   r,g,b,a};
    g_ui[i+4] = (UIVtx){x+w, y+h, r,g,b,a};
    g_ui[i+5] = (UIVtx){x,   y+h, r,g,b,a};
    g_ui_n += 6;
}

// Compact 5x5 bitmap font (uppercase A-Z, 0-9, punctuation) for zero-asset HUD
static uint32_t glyph5(char c) {
    if (c >= 'a' && c <= 'z') c -= 32;
    switch (c) {
        case 'A': return 0x0E11F111; case 'B': return 0x1E11E11E; case 'C': return 0x0F10100F;
        case 'D': return 0x1E11111E; case 'E': return 0x1F101E1F; case 'F': return 0x1F101E10;
        case 'G': return 0x0F10131F; case 'H': return 0x1111F111; case 'I': return 0x1F04041F;
        case 'J': return 0x0701110E; case 'K': return 0x11121C11; case 'L': return 0x1010101F;
        case 'M': return 0x111B1511; case 'N': return 0x11191513; case 'O': return 0x0E11110E;
        case 'P': return 0x1E111E10; case 'Q': return 0x0E11150E; case 'R': return 0x1E111E11;
        case 'S': return 0x0F100E1E; case 'T': return 0x1F040404; case 'U': return 0x1111110E;
        case 'V': return 0x11110A04; case 'W': return 0x11151B11; case 'X': return 0x110A0A11;
        case 'Y': return 0x110A0404; case 'Z': return 0x1F02041F;
        case '0': return 0x0E13150E; case '1': return 0x040C041F; case '2': return 0x1E010E1F;
        case '3': return 0x1E010E1E; case '4': return 0x11111F01; case '5': return 0x1F101E1E;
        case '6': return 0x0F101E0E; case '7': return 0x1F010204; case '8': return 0x0E110E0E;
        case '9': return 0x0E110F1E;
        case ':': return 0x00040004; case '-': return 0x00001F00; case '.': return 0x00000004;
        case '/': return 0x01020408; case '+': return 0x00041F04; case '!': return 0x04040004;
        case '?': return 0x0E010604; case '(': return 0x02040402; case ')': return 0x08040408;
        case '=': return 0x001F001F;
        default:  return 0;
    }
}
static void ui_text(float x, float y, const char* s, float sc, float r, float g, float b) {
    float cx = x;
    while (*s) {
        uint32_t m = glyph5(*s++);
        if (m) {
            for (int row = 0; row < 4; row++) {
                uint8_t bits = (m >> ((3 - row) * 5)) & 0x1F;
                if (row == 3 && (m & 0x00000F)) { /* bottom */ }
                for (int col = 0; col < 5; col++) {
                    if (bits & (1 << (4 - col)))
                        ui_rect(cx + col*sc, y + row*sc*1.3f, sc, sc*1.3f, r, g, b, 1.0f);
                }
            }
        }
        cx += 6.2f * sc;
    }
}
static void ui_text_hex(float x, float y, const char* s, float sc, float r, float g, float b) {
    // Drop shadow for instant readability on bright skies
    ui_text(x + sc*0.6f, y + sc*0.6f, s, sc, 0.04f, 0.06f, 0.12f);
    ui_text(x, y, s, sc, r, g, b);
}

// ---- GLES2 Shaders & Context ----
static EGLDisplay s_disp = EGL_NO_DISPLAY;
static EGLContext s_ctx  = EGL_NO_CONTEXT;
static EGLSurface s_surf = EGL_NO_SURFACE;
static GLuint s_prog3d = 0, s_prog2d = 0;
static GLint  s_uMVP = -1, s_uFogCol = -1, s_uFogRng = -1, s_uScreen = -1;
static GLuint s_vbo_static = 0, s_vbo_dyn = 0, s_vbo_ui = 0;

static GLuint compile_sh(GLenum type, const char* src) {
    GLuint sh = glCreateShader(type);
    glShaderSource(sh, 1, &src, NULL);
    glCompileShader(sh);
    return sh;
}
static void init_shaders(void) {
    const char* vs3 =
        "attribute vec3 aPos; attribute vec3 aCol; uniform mat4 uMVP;"
        "varying vec3 vCol; varying float vDist;"
        "void main(){ vec4 p = uMVP * vec4(aPos, 1.0); gl_Position = p; vCol = aCol; vDist = p.w; }";
    const char* fs3 =
        "precision mediump float; varying vec3 vCol; varying float vDist;"
        "uniform vec3 uFogCol; uniform vec2 uFogRng;"
        "void main(){ float f = clamp((vDist - uFogRng.x) / (uFogRng.y - uFogRng.x), 0.0, 1.0);"
        "gl_FragColor = vec4(mix(vCol, uFogCol, f), 1.0); }";
    s_prog3d = glCreateProgram();
    glAttachShader(s_prog3d, compile_sh(GL_VERTEX_SHADER, vs3));
    glAttachShader(s_prog3d, compile_sh(GL_FRAGMENT_SHADER, fs3));
    glBindAttribLocation(s_prog3d, 0, "aPos");
    glBindAttribLocation(s_prog3d, 1, "aCol");
    glLinkProgram(s_prog3d);
    s_uMVP = glGetUniformLocation(s_prog3d, "uMVP");
    s_uFogCol = glGetUniformLocation(s_prog3d, "uFogCol");
    s_uFogRng = glGetUniformLocation(s_prog3d, "uFogRng");

    const char* vs2 =
        "attribute vec2 aPos; attribute vec4 aCol; uniform vec2 uScreen; varying vec4 vCol;"
        "void main(){ vec2 p = (aPos / uScreen) * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vCol = aCol; }";
    const char* fs2 =
        "precision mediump float; varying vec4 vCol; void main(){ gl_FragColor = vCol; }";
    s_prog2d = glCreateProgram();
    glAttachShader(s_prog2d, compile_sh(GL_VERTEX_SHADER, vs2));
    glAttachShader(s_prog2d, compile_sh(GL_FRAGMENT_SHADER, fs2));
    glBindAttribLocation(s_prog2d, 0, "aPos");
    glBindAttribLocation(s_prog2d, 1, "aCol");
    glLinkProgram(s_prog2d);
    s_uScreen = glGetUniformLocation(s_prog2d, "uScreen");
}

static bool init_egl(void) {
    NWindow* win = nwindowGetDefault();
    nwindowSetDimensions(win, SCREEN_W, SCREEN_H);
    s_disp = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (!s_disp) return false;
    eglInitialize(s_disp, NULL, NULL);
    eglBindAPI(EGL_OPENGL_ES_API);
    const EGLint cfgAttr[] = {
        EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
        EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
        EGL_DEPTH_SIZE, 24,
        EGL_NONE
    };
    EGLConfig cfg; EGLint ncfg = 0;
    eglChooseConfig(s_disp, cfgAttr, &cfg, 1, &ncfg);
    if (!ncfg) return false;
    const EGLint ctxAttr[] = { EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE };
    s_ctx = eglCreateContext(s_disp, cfg, EGL_NO_CONTEXT, ctxAttr);
    s_surf = eglCreateWindowSurface(s_disp, cfg, win, NULL);
    eglMakeCurrent(s_disp, s_surf, s_surf, s_ctx);
    eglSwapInterval(s_disp, 1); // Locked 60 FPS VSync
    return true;
}

// ---- Bake ENTIRE Nieuwegein city into ONE static VBO (1 draw call!) ----
static void bake_static_city(void) {
    g_static_n = 0;
    // Ground plane
    push_quad(g_static, &g_static_n, MAX_STATIC_VERTS,
              -1800, 0.0f, -2200,  1800, 0.0f, -2200,
               1800, 0.0f,  2200, -1800, 0.0f,  2200,
              0.24f, 0.44f, 0.20f);
    // Water strips (Merwedekanaal + Doorslag)
    for (int i = 0; i < NG_WATER_COUNT; i++) {
        float x0 = NG_WATERS[i][0], z0 = NG_WATERS[i][1], x1 = NG_WATERS[i][2], z1 = NG_WATERS[i][3];
        push_quad(g_static, &g_static_n, MAX_STATIC_VERTS,
                  x0, 0.04f, z0, x1, 0.04f, z0, x1, 0.04f, z1, x0, 0.04f, z1,
                  0.10f, 0.34f, 0.56f);
    }
    // Real Nieuwegein road segments (net.bin)
    for (int i = 0; i < NG_ROAD_COUNT; i++) {
        NGRoadSeg s = NG_ROADS[i];
        float dx = s.x1 - s.x0, dz = s.z1 - s.z0;
        float len = sqrtf(dx*dx + dz*dz);
        if (len < 0.5f) continue;
        float nx = -dz / len * s.w * 0.5f, nz = dx / len * s.w * 0.5f;
        float y = 0.08f + (s.k == 0 ? 0.02f : 0.0f);
        float c = (s.k <= 1) ? 0.24f : 0.30f;
        push_quad(g_static, &g_static_n, MAX_STATIC_VERTS,
                  s.x0 - nx, y, s.z0 - nz,  s.x0 + nx, y, s.z0 + nz,
                  s.x1 + nx, y, s.z1 + nz,  s.x1 - nx, y, s.z1 - nz,
                  c, c, c + 0.02f);
    }
    // Buildings
    static const float bcol[5][3] = {
        {0.58f, 0.34f, 0.24f}, // Dutch red brick
        {0.68f, 0.64f, 0.58f}, // Light sandstone / Cityplaza
        {0.42f, 0.44f, 0.48f}, // Modern office grey
        {0.66f, 0.50f, 0.32f}, // Yellow-brown brick
        {0.34f, 0.36f, 0.40f}, // Dark brick
    };
    for (int i = 0; i < NG_BLDG_COUNT; i++) {
        NGBuilding b = NG_BLDGS[i];
        const float* c = bcol[b.style % 5];
        push_box_rot(g_static, &g_static_n, MAX_STATIC_VERTS,
                     b.x, b.h * 0.5f, b.z, b.w * 0.5f, b.h * 0.5f, b.d * 0.5f,
                     0.0f, c[0], c[1], c[2]);
    }
    // Trees
    for (int i = 0; i < NG_TREE_COUNT; i++) {
        float tx = NG_TREES[i].x, tz = NG_TREES[i].z;
        push_box_rot(g_static, &g_static_n, MAX_STATIC_VERTS, tx, 1.8f, tz, 0.45f, 1.8f, 0.45f, 0.0f, 0.36f, 0.24f, 0.14f);
        push_box_rot(g_static, &g_static_n, MAX_STATIC_VERTS, tx, 5.2f, tz, 2.4f,  2.5f, 2.4f,  0.4f, 0.16f, 0.48f, 0.16f);
    }

    glGenBuffers(1, &s_vbo_static);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_static);
    glBufferData(GL_ARRAY_BUFFER, g_static_n * sizeof(Vtx), g_static, GL_STATIC_DRAW);

    glGenBuffers(1, &s_vbo_dyn);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
    glBufferData(GL_ARRAY_BUFFER, MAX_DYN_VERTS * sizeof(Vtx), NULL, GL_STREAM_DRAW);

    glGenBuffers(1, &s_vbo_ui);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui);
    glBufferData(GL_ARRAY_BUFFER, MAX_UI_VERTS * sizeof(UIVtx), NULL, GL_STREAM_DRAW);
}

// ---- Game State ----
enum { MODE_KART = 0, MODE_FREE = 1, MODE_POLICE = 2 };
enum { ITEM_NONE = 0, ITEM_PADDO, ITEM_BANAAN, ITEM_GROEN, ITEM_ROOD, ITEM_STER, ITEM_BLIKSEM };
static const char* ITEM_NAMES[7] = { "---", "PADDO", "BANAAN", "GROEN", "ROOD", "STER", "BLIKSEM" };
static const float KART_COLS[MAX_KARTS][3] = {
    {0.92f, 0.14f, 0.14f}, // P1 Red
    {0.16f, 0.44f, 0.96f}, // P2 Blue
    {0.14f, 0.80f, 0.28f}, // P3 Green
    {0.96f, 0.80f, 0.10f}, // P4 Yellow
    {0.94f, 0.42f, 0.08f}, // AI Orange
    {0.68f, 0.22f, 0.90f}, // AI Purple
};

typedef struct {
    float x, z, h, vx, vz, v;
    float drift_t, boost_t, spin_t, star_t, shrink_t;
    int item, lap, pt, rank;
    bool is_human, drifting, finished;
    float cam_x, cam_z, cam_y;
} Kart;

typedef struct { float x, z, resp; } ItemBox;
typedef struct { float x, z, life; int owner; } Hazard;
typedef struct { float x, z, vx, vz, life; int owner, kind; } Proj;

static int g_mode = MODE_KART;
static int g_track = 0;
static int g_players = 1;
static bool g_menu = false;
static int g_menu_sel = 0;
static float g_time = 0.0f;
static float g_flash = 0.0f;
static Kart g_karts[MAX_KARTS];
static ItemBox g_boxes[8];
static Hazard g_haz[MAX_HAZARDS];
static int g_haz_n = 0;
static Proj g_proj[MAX_PROJ];
static int g_proj_n = 0;
static PadState g_pads[4];

static void setup_race(void) {
    const NGTrackDef* tr = &NG_TRACKS[g_track];
    g_haz_n = 0; g_proj_n = 0;
    float x0 = tr->pts[0].x, z0 = tr->pts[0].z;
    float x1 = tr->pts[1].x, z1 = tr->pts[1].z;
    float h0 = atan2f(x1 - x0, z1 - z0);
    float co = cosf(h0), si = sinf(h0);
    for (int i = 0; i < MAX_KARTS; i++) {
        float side = (i % 2 == 0) ? -2.6f : 2.6f;
        float back = (i / 2) * 6.5f;
        float sx = x0 - si*back + co*side;
        float sz = z0 - co*back - si*side;
        g_karts[i] = (Kart){
            .x = sx, .z = sz, .h = h0, .vx = 0, .vz = 0, .v = 0,
            .is_human = (i < g_players), .lap = 1, .pt = 0, .rank = i + 1,
            .cam_x = sx - si*11.0f, .cam_z = sz - co*11.0f, .cam_y = 6.0f
        };
    }
    for (int i = 0; i < tr->count && i < 8; i++) {
        g_boxes[i].x = tr->pts[i].x;
        g_boxes[i].z = tr->pts[i].z;
        g_boxes[i].resp = 0.0f;
    }
}

static void use_item(int idx) {
    Kart* k = &g_karts[idx];
    if (k->item == ITEM_NONE) return;
    int it = k->item; k->item = ITEM_NONE;
    float sx = sinf(k->h), cz = cosf(k->h);
    if (it == ITEM_PADDO) {
        k->boost_t = 2.0f;
    } else if (it == ITEM_BANAAN && g_haz_n < MAX_HAZARDS) {
        g_haz[g_haz_n++] = (Hazard){k->x - sx*3.2f, k->z - cz*3.2f, 35.0f, idx};
    } else if ((it == ITEM_GROEN || it == ITEM_ROOD) && g_proj_n < MAX_PROJ) {
        g_proj[g_proj_n++] = (Proj){k->x + sx*3.0f, k->z + cz*3.0f, sx*48.0f, cz*48.0f, 4.5f, idx, it};
    } else if (it == ITEM_STER) {
        k->star_t = 6.0f;
    } else if (it == ITEM_BLIKSEM) {
        g_flash = 0.75f;
        for (int j = 0; j < MAX_KARTS; j++) {
            if (j != idx && g_karts[j].star_t <= 0.0f) {
                g_karts[j].shrink_t = 4.0f;
                g_karts[j].spin_t = 0.9f;
            }
        }
    }
}

static void step_game(float dt) {
    g_time += dt;
    if (g_flash > 0.0f) g_flash = clampf(g_flash - dt * 2.0f, 0.0f, 1.0f);
    const NGTrackDef* tr = &NG_TRACKS[g_track];

    for (int i = 0; i < tr->count && i < 8; i++)
        if (g_boxes[i].resp > 0.0f) g_boxes[i].resp -= dt;

    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        if (k->boost_t > 0.0f) k->boost_t -= dt;
        if (k->spin_t > 0.0f)  k->spin_t  -= dt;
        if (k->star_t > 0.0f)  k->star_t  -= dt;
        if (k->shrink_t > 0.0f) k->shrink_t -= dt;

        float steer = 0.0f, throttle = 0.0f;
        bool drift = false;
        if (k->is_human) {
            HidAnalogStickState st = padGetStickPos(&g_pads[i], 0);
            u64 held = padGetButtons(&g_pads[i]);
            u64 down = padGetButtonsDown(&g_pads[i]);
            steer = clampf(st.x / 32767.0f, -1.0f, 1.0f);
            if (held & HidNpadButton_Left) steer = -1.0f;
            if (held & HidNpadButton_Right) steer = 1.0f;
            if (held & (HidNpadButton_ZR | HidNpadButton_A)) throttle += 1.0f;
            if (held & (HidNpadButton_ZL | HidNpadButton_B)) throttle -= 1.0f;
            if (held & HidNpadButton_Up) throttle = 1.0f;
            if (held & HidNpadButton_Down) throttle = -1.0f;
            drift = (held & (HidNpadButton_R | HidNpadButton_AnySR)) != 0;
            if (down & (HidNpadButton_L | HidNpadButton_AnySL | HidNpadButton_X | HidNpadButton_Y)) use_item(i);
        } else {
            // AI kart follows track or chases P1 in Politie mode
            float tx = (g_mode == MODE_POLICE) ? g_karts[0].x : tr->pts[(k->pt + 1) % tr->count].x;
            float tz = (g_mode == MODE_POLICE) ? g_karts[0].z : tr->pts[(k->pt + 1) % tr->count].z;
            float th = atan2f(tx - k->x, tz - k->z);
            steer = clampf(ang_diff(k->h, th) * 1.9f, -1.0f, 1.0f);
            throttle = (g_mode == MODE_FREE) ? 0.45f : 0.88f;
            if (k->item != ITEM_NONE && ((int)(g_time*10.0f) + i*7) % 90 == 0) use_item(i);
        }

        float top = 40.0f * (k->boost_t > 0 ? 1.45f : 1.0f) * (k->star_t > 0 ? 1.32f : 1.0f) * (k->shrink_t > 0 ? 0.65f : 1.0f);
        if (k->spin_t > 0.0f) {
            k->h += dt * 7.5f;
            k->v *= expf(-2.5f * dt);
        } else {
            float acc = (throttle > 0.0f ? 28.0f : 32.0f);
            if (fabsf(throttle) > 0.05f) k->v += throttle * acc * dt;
            else k->v *= expf(-2.1f * dt);
            if (k->boost_t > 0.0f && k->v < top * 0.9f) k->v += 34.0f * dt;
            k->v = clampf(k->v, -14.0f, top);
            float turn = (drift ? 2.65f : 2.1f) * clampf(fabsf(k->v) / 12.0f, 0.25f, 1.0f) * (k->v >= 0 ? 1.0f : -1.0f);
            k->h += steer * turn * dt;
        }
        // Drift mini-turbo
        if (drift && fabsf(k->v) > 10.0f && fabsf(steer) > 0.15f) {
            k->drifting = true;
            k->drift_t += dt;
        } else {
            if (k->drifting && k->drift_t > 0.6f)
                k->boost_t = (k->drift_t > 1.8f) ? 1.6f : (k->drift_t > 1.1f ? 1.05f : 0.65f);
            k->drifting = false;
            k->drift_t = 0.0f;
        }

        k->vx = sinf(k->h) * k->v;
        k->vz = cosf(k->h) * k->v;
        k->x = clampf(k->x + k->vx * dt, -950.0f, 950.0f);
        k->z = clampf(k->z + k->vz * dt, -1100.0f, 1100.0f);

        // Building collisions (circle-AABB pushout)
        for (int b = 0; b < NG_BLDG_COUNT; b++) {
            float hx = NG_BLDGS[b].w * 0.5f + 1.4f, hz = NG_BLDGS[b].d * 0.5f + 1.4f;
            float dx = k->x - NG_BLDGS[b].x, dz = k->z - NG_BLDGS[b].z;
            if (fabsf(dx) < hx && fabsf(dz) < hz) {
                if (hx - fabsf(dx) < hz - fabsf(dz)) k->x = NG_BLDGS[b].x + (dx >= 0 ? hx : -hx);
                else k->z = NG_BLDGS[b].z + (dz >= 0 ? hz : -hz);
                k->v *= 0.65f;
            }
        }

        // Waypoint progression & item boxes
        int next = (k->pt + 1) % tr->count;
        if (hypotf(tr->pts[next].x - k->x, tr->pts[next].z - k->z) < 28.0f) {
            k->pt = next;
            if (next == 0) k->lap++;
        }
        if (g_mode == MODE_KART) {
            for (int b = 0; b < tr->count && b < 8; b++) {
                if (g_boxes[b].resp <= 0.0f && hypotf(g_boxes[b].x - k->x, g_boxes[b].z - k->z) < 6.5f) {
                    g_boxes[b].resp = 5.0f;
                    if (k->item == ITEM_NONE) k->item = 1 + (rand() % 6);
                }
            }
        }

        // Smooth camera follow
        float cdist = 11.5f + clampf(fabsf(k->v) * 0.08f, 0.0f, 3.0f);
        float tx = k->x - sinf(k->h) * cdist, tz = k->z - cosf(k->h) * cdist;
        float lerp_k = 1.0f - expf(-9.0f * dt);
        k->cam_x += (tx - k->cam_x) * lerp_k;
        k->cam_z += (tz - k->cam_z) * lerp_k;
        k->cam_y = 5.6f;
    }

    // Hazards & Projectiles
    for (int i = g_haz_n - 1; i >= 0; i--) {
        g_haz[i].life -= dt;
        bool rem = g_haz[i].life <= 0.0f;
        for (int j = 0; !rem && j < MAX_KARTS; j++) {
            if (j == g_haz[i].owner && g_haz[i].life > 33.5f) continue;
            if (hypotf(g_karts[j].x - g_haz[i].x, g_karts[j].z - g_haz[i].z) < 3.0f) {
                if (g_karts[j].star_t <= 0.0f) g_karts[j].spin_t = 1.4f;
                rem = true;
            }
        }
        if (rem) g_haz[i] = g_haz[--g_haz_n];
    }
    for (int i = g_proj_n - 1; i >= 0; i--) {
        Proj* p = &g_proj[i];
        p->life -= dt;
        if (p->kind == ITEM_ROOD) {
            int tgt = (p->owner + 1) % MAX_KARTS;
            float dx = g_karts[tgt].x - p->x, dz = g_karts[tgt].z - p->z;
            float d = hypotf(dx, dz); if (d < 0.1f) d = 0.1f;
            p->vx += (dx/d * 48.0f - p->vx) * clampf(dt * 6.0f, 0.0f, 1.0f);
            p->vz += (dz/d * 48.0f - p->vz) * clampf(dt * 6.0f, 0.0f, 1.0f);
        }
        p->x += p->vx * dt; p->z += p->vz * dt;
        bool rem = p->life <= 0.0f;
        for (int j = 0; !rem && j < MAX_KARTS; j++) {
            if (j == p->owner && p->life > 4.0f) continue;
            if (hypotf(g_karts[j].x - p->x, g_karts[j].z - p->z) < 3.2f) {
                if (g_karts[j].star_t <= 0.0f) g_karts[j].spin_t = 1.6f;
                rem = true;
            }
        }
        if (rem) g_proj[i] = g_proj[--g_proj_n];
    }

    // Simple rank calculation
    for (int i = 0; i < MAX_KARTS; i++) {
        int r = 1;
        float pi = g_karts[i].lap * 100.0f + g_karts[i].pt;
        for (int j = 0; j < MAX_KARTS; j++)
            if (j != i && (g_karts[j].lap * 100.0f + g_karts[j].pt) > pi) r++;
        g_karts[i].rank = r;
    }
}

static void build_dyn_batch(void) {
    g_dyn_n = 0;
    const NGTrackDef* tr = &NG_TRACKS[g_track];
    // Karts
    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        float sc = (k->shrink_t > 0.0f) ? 0.55f : 1.0f;
        float r = KART_COLS[i][0], g = KART_COLS[i][1], b = KART_COLS[i][2];
        if (k->star_t > 0.0f) {
            r = 0.5f + 0.5f * sinf(g_time * 12.0f);
            g = 0.5f + 0.5f * sinf(g_time * 12.0f + 2.1f);
            b = 0.5f + 0.5f * sinf(g_time * 12.0f + 4.2f);
        } else if (g_mode == MODE_POLICE && !k->is_human) {
            r = 0.9f; g = 0.92f; b = 0.95f;
        }
        push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, k->x, 0.72f*sc, k->z, 1.15f*sc, 0.45f*sc, 2.0f*sc, -k->h, r, g, b);
        push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, k->x, 1.32f*sc, k->z - cosf(k->h)*0.25f, 0.85f*sc, 0.36f*sc, 1.0f*sc, -k->h, 0.14f, 0.18f, 0.24f);
        // Police siren light bar flash
        if (g_mode == MODE_POLICE && !k->is_human) {
            bool blu = ((int)(g_time * 8.0f) + i) & 1;
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, k->x, 1.82f, k->z, 0.65f, 0.14f, 0.22f, -k->h,
                         blu ? 0.1f : 0.95f, blu ? 0.35f : 0.15f, blu ? 1.0f : 0.1f);
        }
    }
    // Kart GP track beacons + spinning ? item boxes
    if (g_mode == MODE_KART) {
        for (int i = 0; i < tr->count; i++) {
            float x = tr->pts[i].x, z = tr->pts[i].z;
            // Checkpoint pillars
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, x - 6.0f, 3.8f, z, 0.4f, 3.8f, 0.4f, 0.0f, 0.98f, 0.62f, 0.08f);
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, x + 6.0f, 3.8f, z, 0.4f, 3.8f, 0.4f, 0.0f, 0.98f, 0.62f, 0.08f);
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, x, 7.6f, z, 6.4f, 0.42f, 0.42f, 0.0f, i == 0 ? 1.0f : 0.1f, i == 0 ? 1.0f : 0.85f, i == 0 ? 1.0f : 1.0f);
            // Boost strip
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, x, 0.18f, z, 2.2f, 0.05f, 2.2f, 0.0f, 0.0f, 0.95f, 1.0f);
        }
        for (int i = 0; i < tr->count && i < 8; i++) {
            if (g_boxes[i].resp > 0.0f) continue;
            push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, g_boxes[i].x, 1.9f + sinf(g_time*3.2f + i)*0.3f, g_boxes[i].z,
                         0.95f, 0.95f, 0.95f, g_time * 2.4f + i, 1.0f, 0.82f, 0.12f);
        }
    }
    for (int i = 0; i < g_haz_n; i++)
        push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, g_haz[i].x, 0.65f, g_haz[i].z, 0.6f, 0.65f, 0.6f, g_time, 0.98f, 0.88f, 0.08f);
    for (int i = 0; i < g_proj_n; i++) {
        bool red = (g_proj[i].kind == ITEM_ROOD);
        push_box_rot(g_dyn, &g_dyn_n, MAX_DYN_VERTS, g_proj[i].x, 0.7f, g_proj[i].z, 0.75f, 0.45f, 0.75f, g_time*8.0f,
                     red ? 0.95f : 0.15f, red ? 0.15f : 0.88f, red ? 0.15f : 0.25f);
    }
}

static void render_frame(void) {
    build_dyn_batch();
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
    glBufferSubData(GL_ARRAY_BUFFER, 0, g_dyn_n * sizeof(Vtx), g_dyn);

    bool neon = (g_mode == MODE_KART && NG_TRACKS[g_track].theme == 3);
    bool dusk = (g_mode == MODE_KART && NG_TRACKS[g_track].theme == 4);
    float skyR = neon ? 0.04f : dusk ? 0.78f : 0.44f;
    float skyG = neon ? 0.05f : dusk ? 0.42f : 0.66f;
    float skyB = neon ? 0.14f : dusk ? 0.28f : 0.90f;

    glEnable(GL_DEPTH_TEST);
    glEnable(GL_CULL_FACE);
    glCullFace(GL_BACK);
    glEnable(GL_SCISSOR_TEST);
    glViewport(0, 0, SCREEN_W, SCREEN_H);
    glScissor(0, 0, SCREEN_W, SCREEN_H);
    glClearColor(skyR, skyG, skyB, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glUseProgram(s_prog3d);
    glUniform3f(s_uFogCol, skyR, skyG, skyB);
    glUniform2f(s_uFogRng, 180.0f, 520.0f);
    glEnableVertexAttribArray(0);
    glEnableVertexAttribArray(1);

    // Viewport rects (OpenGL ES origin bottom-left)
    int rects[4][4];
    int view_count = g_players;
    if (g_players == 1) {
        rects[0][0]=0; rects[0][1]=0; rects[0][2]=SCREEN_W; rects[0][3]=SCREEN_H;
    } else if (g_players == 2) {
        rects[0][0]=0; rects[0][1]=SCREEN_H/2; rects[0][2]=SCREEN_W; rects[0][3]=SCREEN_H/2;
        rects[1][0]=0; rects[1][1]=0;          rects[1][2]=SCREEN_W; rects[1][3]=SCREEN_H/2;
    } else {
        view_count = 4;
        rects[0][0]=0;          rects[0][1]=SCREEN_H/2; rects[0][2]=SCREEN_W/2; rects[0][3]=SCREEN_H/2;
        rects[1][0]=SCREEN_W/2; rects[1][1]=SCREEN_H/2; rects[1][2]=SCREEN_W/2; rects[1][3]=SCREEN_H/2;
        rects[2][0]=0;          rects[2][1]=0;          rects[2][2]=SCREEN_W/2; rects[2][3]=SCREEN_H/2;
        rects[3][0]=SCREEN_W/2; rects[3][1]=0;          rects[3][2]=SCREEN_W/2; rects[3][3]=SCREEN_H/2;
    }

    for (int v = 0; v < view_count; v++) {
        int vx = rects[v][0], vy = rects[v][1], vw = rects[v][2], vh = rects[v][3];
        glViewport(vx, vy, vw, vh);
        glScissor(vx, vy, vw, vh);
        glClear(GL_DEPTH_BUFFER_BIT);
        Mat4 proj = mat_persp(66.0f, (float)vw / (float)vh, 0.5f, 650.0f);
        Mat4 view;
        if (v < g_players) {
            Kart* k = &g_karts[v];
            view = mat_look(k->cam_x, k->cam_y, k->cam_z, k->x + sinf(k->h)*8.0f, 1.4f, k->z + cosf(k->h)*8.0f);
        } else {
            // 3P live overview camera
            view = mat_look(g_karts[0].x, 140.0f, g_karts[0].z - 45.0f, g_karts[0].x, 0.0f, g_karts[0].z);
        }
        Mat4 mvp = mat_mul(&proj, &view);
        glUniformMatrix4fv(s_uMVP, 1, GL_FALSE, mvp.m);

        // Draw static Nieuwegein city (1 draw call!)
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_static);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)12);
        glDrawArrays(GL_TRIANGLES, 0, g_static_n);

        // Draw dynamic karts/items/projectiles (1 draw call!)
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)12);
        glDrawArrays(GL_TRIANGLES, 0, g_dyn_n);
    }

    // ---- 2D HUD Overlay (1 draw call!) ----
    g_ui_n = 0;
    glDisable(GL_SCISSOR_TEST);
    glDisable(GL_DEPTH_TEST);
    glDisable(GL_CULL_FACE);
    glViewport(0, 0, SCREEN_W, SCREEN_H);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);

    if (g_players >= 2) {
        ui_rect(0, SCREEN_H/2.0f - 2.0f, SCREEN_W, 4.0f, 1, 1, 1, 0.85f);
        if (g_players >= 3) ui_rect(SCREEN_W/2.0f - 2.0f, 0, 4.0f, SCREEN_H, 1, 1, 1, 0.85f);
    }
    for (int i = 0; i < g_players; i++) {
        float px = 14.0f, py = 14.0f;
        if (g_players == 2 && i == 1) py = SCREEN_H/2.0f + 14.0f;
        if (g_players >= 3) {
            px = (i % 2 == 0) ? 14.0f : SCREEN_W/2.0f + 14.0f;
            py = (i < 2) ? 14.0f : SCREEN_H/2.0f + 14.0f;
        }
        Kart* k = &g_karts[i];
        ui_rect(px, py, 240, 50, 0.04f, 0.08f, 0.18f, 0.78f);
        ui_rect(px, py, 6, 50, KART_COLS[i][0], KART_COLS[i][1], KART_COLS[i][2], 1.0f);
        char buf[64];
        snprintf(buf, sizeof(buf), "P%d  %dE/6  %d KMH", i+1, k->rank, (int)(fabsf(k->v)*3.6f));
        ui_text_hex(px + 14, py + 8, buf, 2.2f, 1, 1, 1);
        snprintf(buf, sizeof(buf), "ITEM: %s  R%d/2", ITEM_NAMES[k->item], k->lap);
        ui_text_hex(px + 14, py + 28, buf, 1.9f, 1.0f, 0.86f, 0.25f);
    }

    if (g_flash > 0.01f) ui_rect(0, 0, SCREEN_W, SCREEN_H, 1.0f, 0.96f, 0.5f, g_flash * 0.65f);

    if (g_menu) {
        ui_rect(340, 140, 600, 420, 0.04f, 0.09f, 0.22f, 0.94f);
        ui_rect(340, 140, 600, 5, 0.98f, 0.66f, 0.08f, 1.0f);
        ui_text_hex(390, 168, "NIEUWEGEIN 3D (OFFLINE)", 3.2f, 1.0f, 0.86f, 0.25f);
        const char* mnames[3] = {"KART GP", "VRIJ RONDRIJDEN", "POLITIE JACHT"};
        char l1[64], l2[64], l3[64];
        snprintf(l1, sizeof(l1), "%s MODUS: %s", g_menu_sel == 0 ? ">" : " ", mnames[g_mode]);
        snprintf(l2, sizeof(l2), "%s BAAN:  %s", g_menu_sel == 1 ? ">" : " ", NG_TRACKS[g_track].name);
        snprintf(l3, sizeof(l3), "%s SPELERS: %dP SPLITSCREEN", g_menu_sel == 2 ? ">" : " ", g_players);
        ui_text_hex(390, 240, l1, 2.7f, g_menu_sel == 0 ? 1.0f : 0.85f, g_menu_sel == 0 ? 0.86f : 0.9f, g_menu_sel == 0 ? 0.25f : 0.95f);
        ui_text_hex(390, 300, l2, 2.7f, g_menu_sel == 1 ? 1.0f : 0.85f, g_menu_sel == 1 ? 0.86f : 0.9f, g_menu_sel == 1 ? 0.25f : 0.95f);
        ui_text_hex(390, 360, l3, 2.7f, g_menu_sel == 2 ? 1.0f : 0.85f, g_menu_sel == 2 ? 0.86f : 0.9f, g_menu_sel == 2 ? 0.25f : 0.95f);
        ui_text_hex(390, 445, "LINKS/RECHTS = WIJZIG   A/+ = START", 2.0f, 0.72f, 0.84f, 0.98f);
        ui_text_hex(390, 490, "- = TERUG NAAR HBMENU", 2.0f, 0.72f, 0.84f, 0.98f);
    } else {
        ui_text_hex(SCREEN_W - 290, SCREEN_H - 30, "+ MENU   - SLUITEN", 1.9f, 0.85f, 0.92f, 1.0f);
    }

    glUseProgram(s_prog2d);
    glUniform2f(s_uScreen, (float)SCREEN_W, (float)SCREEN_H);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui);
    glBufferSubData(GL_ARRAY_BUFFER, 0, g_ui_n * sizeof(UIVtx), g_ui);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)0);
    glVertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)8);
    glDrawArrays(GL_TRIANGLES, 0, g_ui_n);
    glDisable(GL_BLEND);

    eglSwapBuffers(s_disp, s_surf);
}

int main(int argc, char* argv[]) {
    padConfigureInput(4, HidNpadStyleSet_NpadStandard | HidNpadStyleTag_NpadJoyLeft | HidNpadStyleTag_NpadJoyRight);
    padInitializeDefault(&g_pads[0]);
    for (int i = 1; i < 4; i++) padInitialize(&g_pads[i], (HidNpadIdType)(HidNpadIdType_No1 + i));

    if (!init_egl()) return 1;
    init_shaders();
    bake_static_city();
    setup_race();

    u64 prev_tick = armGetSystemTick();
    double freq = (double)armGetSystemTickFreq();

    while (appletMainLoop()) {
        for (int i = 0; i < 4; i++) padUpdate(&g_pads[i]);
        u64 down0 = padGetButtonsDown(&g_pads[0]);
        if (down0 & HidNpadButton_Minus) break;
        if (down0 & HidNpadButton_Plus) g_menu = !g_menu;

        u64 now = armGetSystemTick();
        float dt = (float)((double)(now - prev_tick) / freq);
        prev_tick = now;
        if (dt > 0.05f) dt = 0.05f;
        if (dt < 0.001f) dt = 1.0f / 60.0f;

        if (g_menu) {
            if (down0 & HidNpadButton_Up)   g_menu_sel = (g_menu_sel + 2) % 3;
            if (down0 & HidNpadButton_Down) g_menu_sel = (g_menu_sel + 1) % 3;
            int dir = (down0 & HidNpadButton_Right) ? 1 : ((down0 & HidNpadButton_Left) ? -1 : 0);
            if (dir) {
                if (g_menu_sel == 0) g_mode = (g_mode + dir + 3) % 3;
                else if (g_menu_sel == 1) g_track = (g_track + dir + NG_TRACK_COUNT) % NG_TRACK_COUNT;
                else g_players = 1 + ((g_players - 1 + dir + 4) % 4);
                setup_race();
            }
            if (down0 & HidNpadButton_A) { g_menu = false; setup_race(); }
        } else {
            step_game(dt);
        }

        render_frame();
    }

    eglMakeCurrent(s_disp, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    eglDestroyContext(s_disp, s_ctx);
    eglDestroySurface(s_disp, s_surf);
    eglTerminate(s_disp);
    return 0;
}
