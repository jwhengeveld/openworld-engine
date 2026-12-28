// Nieuwegein 3D + Kart GP (1-4P Split-Screen) — 100% Offline Nintendo Switch (.nro + .nsp)
// Hardware-accelerated Tegra X1 (EGL + OpenGL ES 2.0 + libnx + RomFS + audout synth audio).
// Locked 60 FPS with 4x4 spatial chunk static VBO culling, zero network calls.
#include <math.h>
#include <dirent.h>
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
#define MAX_UI_VERTS 20000
#define MAX_HAZARDS 32
#define MAX_PROJ 24

// Spatial 4x4 static VBO chunk grid covering [-1200..1200] x [-1400..1400]
#define CHUNK_N 4
#define CHUNK_COUNT (CHUNK_N * CHUNK_N)
#define CHUNK_MIN_X -1200.0f
#define CHUNK_MAX_X  1200.0f
#define CHUNK_MIN_Z -1400.0f
#define CHUNK_MAX_Z  1400.0f
#define CHUNK_W ((CHUNK_MAX_X - CHUNK_MIN_X) / CHUNK_N)
#define CHUNK_D ((CHUNK_MAX_Z - CHUNK_MIN_Z) / CHUNK_N)
#define CHUNK_CAP 14000

typedef struct { float x, y, z, r, g, b; } Vtx;
typedef struct { float x, y, r, g, b, a; } UIVtx;
typedef struct { float m[16]; } Mat4;

// ---- Runtime World Data (loaded from RomFS NGW1, with compiled fallback) ----
typedef struct { float x0, z0, x1, z1, w, r, g, b; } WldRoad;
typedef struct { float x, z, w, d, h, r, g, b; } WldBldg;
typedef struct { float x0, z0, x1, z1; } WldWater;
typedef struct { float x, z; } WldTree;

static WldRoad*  g_roads = NULL;  static uint32_t g_n_roads = 0;
static WldBldg*  g_bldgs = NULL;  static uint32_t g_n_bldgs = 0;
static WldWater* g_waters = NULL; static uint32_t g_n_waters = 0;
static WldTree*  g_trees = NULL;  static uint32_t g_n_trees = 0;
static bool      g_romfs_loaded = false;

#define MAX_CITIES 16
typedef struct { char id[32]; char name[40]; char path[192]; bool from_sd; } CityEntry;
static CityEntry g_cities[MAX_CITIES];
static int g_n_cities = 0;
static int g_city_idx = 0;

static void add_city_entry(const char* id, const char* path, bool from_sd) {
    if (!id || id[0] == '.' || !id[0]) return;
    for (int i = 0; i < g_n_cities; i++) {
        if (strcmp(g_cities[i].id, id) == 0) {
            if (from_sd && !g_cities[i].from_sd) {
                snprintf(g_cities[i].path, sizeof(g_cities[i].path), "%s", path);
                g_cities[i].from_sd = true;
            }
            return;
        }
    }
    if (g_n_cities >= MAX_CITIES) return;
    CityEntry* c = &g_cities[g_n_cities++];
    snprintf(c->id, sizeof(c->id), "%s", id);
    size_t n = strlen(id);
    for (size_t i = 0; i < n && i < sizeof(c->name) - 1; i++) {
        char ch = id[i];
        if (ch >= 'a' && ch <= 'z') ch -= 32;
        if (ch == '-') ch = ' ';
        c->name[i] = ch;
    }
    c->name[n < sizeof(c->name) ? n : sizeof(c->name) - 1] = '\0';
    snprintf(c->path, sizeof(c->path), "%s", path);
    c->from_sd = from_sd;
}

static void scan_city_dir(const char* base, bool from_sd) {
    DIR* d = opendir(base);
    if (!d) return;
    struct dirent* ent;
    while ((ent = readdir(d)) != NULL) {
        if (ent->d_name[0] == '.') continue;
        char p[192];
        snprintf(p, sizeof(p), "%s/%s/world.bin", base, ent->d_name);
        FILE* f = fopen(p, "rb");
        if (f) { fclose(f); add_city_entry(ent->d_name, p, from_sd); }
    }
    closedir(d);
}

static void scan_cities(void) {
    g_n_cities = 0;
    // SD-kaart stadspakketten hebben voorrang (losse stadsupdates zonder nieuwe .nro/.nsp)
    scan_city_dir("sdmc:/switch/opencity/cities", true);
    scan_city_dir("romfs:/cities", false);
    if (g_n_cities == 0) {
        FILE* f = fopen("romfs:/nieuwegein_world.bin", "rb");
        if (f) { fclose(f); add_city_entry("nieuwegein", "romfs:/nieuwegein_world.bin", false); }
    }
    if (g_city_idx >= g_n_cities) g_city_idx = 0;
}

static void free_world_data(void) {
    free(g_roads); free(g_bldgs); free(g_waters); free(g_trees);
    g_roads = NULL; g_bldgs = NULL; g_waters = NULL; g_trees = NULL;
    g_n_roads = g_n_bldgs = g_n_waters = g_n_trees = 0;
    g_romfs_loaded = false;
}

static void load_world_data(void) {
    free_world_data();
    const char* path = (g_n_cities > 0) ? g_cities[g_city_idx].path : "romfs:/nieuwegein_world.bin";
    FILE* f = fopen(path, "rb");
    if (!f && strcmp(path, "romfs:/nieuwegein_world.bin") != 0) f = fopen("romfs:/nieuwegein_world.bin", "rb");
    if (f) {
        char magic[4];
        uint32_t hdr[5] = {0};
        if (fread(magic, 1, 4, f) == 4 && memcmp(magic, "NGW1", 4) == 0 &&
            fread(hdr, 4, 5, f) == 5 && hdr[0] == 1 &&
            hdr[1] <= 8000 && hdr[2] <= 4000 && hdr[3] <= 2000 && hdr[4] <= 2000) {
            g_n_roads = hdr[1]; g_n_bldgs = hdr[2]; g_n_waters = hdr[3]; g_n_trees = hdr[4];
            g_roads  = (WldRoad*)malloc(sizeof(WldRoad) * (g_n_roads ? g_n_roads : 1));
            g_bldgs  = (WldBldg*)malloc(sizeof(WldBldg) * (g_n_bldgs ? g_n_bldgs : 1));
            g_waters = (WldWater*)malloc(sizeof(WldWater) * (g_n_waters ? g_n_waters : 1));
            g_trees  = (WldTree*)malloc(sizeof(WldTree) * (g_n_trees ? g_n_trees : 1));
            size_t ok = 1;
            if (g_n_roads)  ok &= (fread(g_roads, sizeof(WldRoad), g_n_roads, f) == g_n_roads);
            if (g_n_bldgs)  ok &= (fread(g_bldgs, sizeof(WldBldg), g_n_bldgs, f) == g_n_bldgs);
            if (g_n_waters) ok &= (fread(g_waters, sizeof(WldWater), g_n_waters, f) == g_n_waters);
            if (g_n_trees)  ok &= (fread(g_trees, sizeof(WldTree), g_n_trees, f) == g_n_trees);
            if (ok) {
                g_romfs_loaded = true;
                fclose(f);
                return;
            }
            free(g_roads); free(g_bldgs); free(g_waters); free(g_trees);
            g_roads = NULL; g_bldgs = NULL; g_waters = NULL; g_trees = NULL;
        }
        fclose(f);
    }
    // Safe fallback to compiled header if RomFS absent
    g_n_roads = NG_ROAD_COUNT;
    g_n_bldgs = NG_BLDG_COUNT;
    g_n_waters = NG_WATER_COUNT;
    g_n_trees = NG_TREE_COUNT;
    g_roads  = (WldRoad*)malloc(sizeof(WldRoad) * g_n_roads);
    g_bldgs  = (WldBldg*)malloc(sizeof(WldBldg) * g_n_bldgs);
    g_waters = (WldWater*)malloc(sizeof(WldWater) * g_n_waters);
    g_trees  = (WldTree*)malloc(sizeof(WldTree) * g_n_trees);
    for (uint32_t i = 0; i < g_n_roads; i++) {
        float c = (NG_ROADS[i].k <= 1) ? 0.24f : 0.30f;
        g_roads[i] = (WldRoad){NG_ROADS[i].x0, NG_ROADS[i].z0, NG_ROADS[i].x1, NG_ROADS[i].z1, NG_ROADS[i].w, c, c, c+0.02f};
    }
    static const float bc[5][3] = {{0.58f,0.34f,0.24f},{0.68f,0.64f,0.58f},{0.42f,0.44f,0.48f},{0.66f,0.50f,0.32f},{0.34f,0.36f,0.40f}};
    for (uint32_t i = 0; i < g_n_bldgs; i++) {
        const float* c = bc[NG_BLDGS[i].style % 5];
        g_bldgs[i] = (WldBldg){NG_BLDGS[i].x, NG_BLDGS[i].z, NG_BLDGS[i].w, NG_BLDGS[i].d, NG_BLDGS[i].h, c[0], c[1], c[2]};
    }
    for (uint32_t i = 0; i < g_n_waters; i++)
        g_waters[i] = (WldWater){NG_WATERS[i][0], NG_WATERS[i][1], NG_WATERS[i][2], NG_WATERS[i][3]};
    for (uint32_t i = 0; i < g_n_trees; i++)
        g_trees[i] = (WldTree){NG_TREES[i].x, NG_TREES[i].z};
}

// ---- Math helpers ----
static void mat_ident(Mat4* o) { memset(o->m, 0, sizeof(o->m)); o->m[0]=o->m[5]=o->m[10]=o->m[15]=1.0f; }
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
    r.m[0] = f / aspect; r.m[5] = f;
    r.m[10] = (zf + zn) / (zn - zf); r.m[11] = -1.0f;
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
    r.m[0]=rx; r.m[4]=ry; r.m[8]=rz;   r.m[12]=-(rx*ex+ry*ey+rz*ez);
    r.m[1]=ux; r.m[5]=uy; r.m[9]=uz;   r.m[13]=-(ux*ex+uy*ey+uz*ez);
    r.m[2]=-fx;r.m[6]=-fy;r.m[10]=-fz; r.m[14]=(fx*ex+fy*ey+fz*ez);
    return r;
}
static float ang_diff(float a, float b) {
    float d = fmodf(b - a + PI_F, 2.0f * PI_F);
    if (d < 0.0f) d += 2.0f * PI_F;
    return d - PI_F;
}
static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

// ---- Offline libnx audout synth audio (48 kHz stereo PCM, double-buffered) ----
#define AUD_RATE 48000
#define AUD_FRAMES 800
#define AUD_BYTES (((AUD_FRAMES * 4) + 0xFFF) & ~0xFFF)
static bool s_aud_ok = false;
static AudioOutBuffer s_aud_buf[2];
static int16_t* s_aud_pcm[2] = {NULL, NULL};
static float s_eng_phase = 0.0f, s_chime_t = 0.0f, s_hit_t = 0.0f;
static float s_eng_freq = 70.0f;

static void init_audio(void) {
    if (R_FAILED(audoutInitialize())) return;
    if (R_FAILED(audoutStartAudioOut())) { audoutExit(); return; }
    for (int i = 0; i < 2; i++) {
        s_aud_pcm[i] = (int16_t*)aligned_alloc(0x1000, AUD_BYTES);
        if (!s_aud_pcm[i]) { audoutStopAudioOut(); audoutExit(); return; }
        memset(s_aud_pcm[i], 0, AUD_BYTES);
        s_aud_buf[i].next = NULL;
        s_aud_buf[i].buffer = s_aud_pcm[i];
        s_aud_buf[i].buffer_size = AUD_BYTES;
        s_aud_buf[i].data_size = AUD_FRAMES * 4;
        s_aud_buf[i].data_offset = 0;
        audoutAppendAudioOutBuffer(&s_aud_buf[i]);
    }
    s_aud_ok = true;
}
static void pump_audio(float speed_abs, bool boosting) {
    if (!s_aud_ok) return;
    AudioOutBuffer* rel = NULL;
    u32 count = 0;
    while (R_SUCCEEDED(audoutGetReleasedAudioOutBuffer(&rel, &count)) && count > 0 && rel) {
        int16_t* out = (int16_t*)rel->buffer;
        float target_f = 58.0f + clampf(speed_abs, 0.0f, 65.0f) * 2.8f + (boosting ? 35.0f : 0.0f);
        s_eng_freq += (target_f - s_eng_freq) * 0.25f;
        for (int i = 0; i < AUD_FRAMES; i++) {
            float dt = 1.0f / (float)AUD_RATE;
            s_eng_phase += s_eng_freq * dt * 2.0f * PI_F;
            if (s_eng_phase > 200.0f * PI_F) s_eng_phase -= 200.0f * PI_F;
            float s = (sinf(s_eng_phase) * 0.5f + sinf(s_eng_phase * 2.0f) * 0.22f) * (speed_abs > 1.0f ? 0.14f : 0.05f);
            if (s_chime_t > 0.0f) {
                s_chime_t -= dt;
                s += sinf((1200.0f - s_chime_t * 1400.0f) * s_chime_t * 2.0f * PI_F) * clampf(s_chime_t * 3.0f, 0.0f, 0.28f);
            }
            if (s_hit_t > 0.0f) {
                s_hit_t -= dt;
                s += ((float)((i * 7919) & 255) / 128.0f - 1.0f) * clampf(s_hit_t * 2.5f, 0.0f, 0.25f);
            }
            int16_t v = (int16_t)(clampf(s, -0.95f, 0.95f) * 32000.0f);
            out[i * 2] = v;
            out[i * 2 + 1] = v;
        }
        audoutAppendAudioOutBuffer(rel);
        rel = NULL;
    }
}
static void shutdown_audio(void) {
    if (!s_aud_ok) return;
    audoutStopAudioOut();
    audoutExit();
    for (int i = 0; i < 2; i++) free(s_aud_pcm[i]);
    s_aud_ok = false;
}

// ---- Geometry Batch Helpers ----
static Vtx g_dyn[MAX_DYN_VERTS];
static int g_dyn_n = 0;
static UIVtx g_ui[MAX_UI_VERTS];
static int g_ui_n = 0;

typedef struct { GLuint vbo; int count; float cx, cz; } Chunk;
static Chunk s_chunks[CHUNK_COUNT];
static GLuint s_vbo_ground = 0;
static int s_ground_n = 0;

static void push_tri(Vtx* buf, int* cnt, int cap,
                     float x0, float y0, float z0, float x1, float y1, float z1, float x2, float y2, float z2,
                     float r, float g, float b) {
    if (*cnt + 3 > cap) return;
    int i = *cnt;
    buf[i]   = (Vtx){x0,y0,z0,r,g,b};
    buf[i+1] = (Vtx){x1,y1,z1,r,g,b};
    buf[i+2] = (Vtx){x2,y2,z2,r,g,b};
    *cnt = i + 3;
}
static void push_quad(Vtx* buf, int* cnt, int cap,
                      float x0, float y0, float z0, float x1, float y1, float z1,
                      float x2, float y2, float z2, float x3, float y3, float z3,
                      float r, float g, float b) {
    push_tri(buf,cnt,cap, x0,y0,z0, x1,y1,z1, x2,y2,z2, r,g,b);
    push_tri(buf,cnt,cap, x0,y0,z0, x2,y2,z2, x3,y3,z3, r,g,b);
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
    push_quad(buf,cnt,cap, px[4],py[4],pz[4], px[5],py[5],pz[5], px[6],py[6],pz[6], px[7],py[7],pz[7], r*1.08f,g*1.08f,b*1.08f);
    push_quad(buf,cnt,cap, px[3],py[3],pz[3], px[2],py[2],pz[2], px[6],py[6],pz[6], px[7],py[7],pz[7], r*0.92f,g*0.92f,b*0.92f);
    push_quad(buf,cnt,cap, px[1],py[1],pz[1], px[0],py[0],pz[0], px[4],py[4],pz[4], px[5],py[5],pz[5], r*0.78f,g*0.78f,b*0.78f);
    push_quad(buf,cnt,cap, px[2],py[2],pz[2], px[1],py[1],pz[1], px[5],py[5],pz[5], px[6],py[6],pz[6], r*0.86f,g*0.86f,b*0.86f);
    push_quad(buf,cnt,cap, px[0],py[0],pz[0], px[3],py[3],pz[3], px[7],py[7],pz[7], px[4],py[4],pz[4], r*0.72f,g*0.72f,b*0.72f);
}
static int chunk_idx(float x, float z) {
    int ix = (int)((x - CHUNK_MIN_X) / CHUNK_W);
    int iz = (int)((z - CHUNK_MIN_Z) / CHUNK_D);
    if (ix < 0) ix = 0; if (ix >= CHUNK_N) ix = CHUNK_N - 1;
    if (iz < 0) iz = 0; if (iz >= CHUNK_N) iz = CHUNK_N - 1;
    return iz * CHUNK_N + ix;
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
        default: return 0;
    }
}
static void ui_text(float x, float y, const char* s, float sc, float r, float g, float b) {
    float cx = x;
    while (*s) {
        uint32_t m = glyph5(*s++);
        if (m) {
            for (int row = 0; row < 4; row++) {
                uint8_t bits = (m >> ((3 - row) * 5)) & 0x1F;
                for (int col = 0; col < 5; col++)
                    if (bits & (1 << (4 - col)))
                        ui_rect(cx + col*sc, y + row*sc*1.3f, sc, sc*1.3f, r, g, b, 1.0f);
            }
        }
        cx += 6.2f * sc;
    }
}
static void ui_text_sh(float x, float y, const char* s, float sc, float r, float g, float b) {
    ui_text(x + sc*0.55f, y + sc*0.55f, s, sc, 0.03f, 0.05f, 0.10f);
    ui_text(x, y, s, sc, r, g, b);
}

// ---- GLES2 Shaders & EGL ----
static EGLDisplay s_disp = EGL_NO_DISPLAY;
static EGLContext s_ctx  = EGL_NO_CONTEXT;
static EGLSurface s_surf = EGL_NO_SURFACE;
static GLuint s_prog3d = 0, s_prog2d = 0;
static GLint  s_uMVP = -1, s_uFogCol = -1, s_uFogRng = -1, s_uScreen = -1;
static GLuint s_vbo_dyn = 0, s_vbo_ui = 0;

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
        EGL_DEPTH_SIZE, 24, EGL_NONE
    };
    EGLConfig cfg; EGLint ncfg = 0;
    eglChooseConfig(s_disp, cfgAttr, &cfg, 1, &ncfg);
    if (!ncfg) return false;
    const EGLint ctxAttr[] = { EGL_CONTEXT_CLIENT_VERSION, 2, EGL_NONE };
    s_ctx = eglCreateContext(s_disp, cfg, EGL_NO_CONTEXT, ctxAttr);
    s_surf = eglCreateWindowSurface(s_disp, cfg, win, NULL);
    eglMakeCurrent(s_disp, s_surf, s_surf, s_ctx);
    eglSwapInterval(s_disp, 1);
    return true;
}

// ---- Bake 4x4 Spatial Chunk VBO Grid from real Nieuwegein RomFS data ----
static void bake_chunks(void) {
    // Ground plane VBO
    Vtx ground_v[6];
    int gn = 0;
    push_quad(ground_v, &gn, 6,
              -1800, 0.0f, -2200,  1800, 0.0f, -2200,
               1800, 0.0f,  2200, -1800, 0.0f,  2200,
              0.25f, 0.45f, 0.21f);
    if (s_vbo_ground) { glDeleteBuffers(1, &s_vbo_ground); s_vbo_ground = 0; }
    glGenBuffers(1, &s_vbo_ground);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ground);
    glBufferData(GL_ARRAY_BUFFER, gn * sizeof(Vtx), ground_v, GL_STATIC_DRAW);
    s_ground_n = gn;

    Vtx* tmp[CHUNK_COUNT];
    int  cnt[CHUNK_COUNT];
    for (int i = 0; i < CHUNK_COUNT; i++) {
        tmp[i] = (Vtx*)malloc(sizeof(Vtx) * CHUNK_CAP);
        cnt[i] = 0;
    }

    // Water quads (real Merwedekanaal, Doorslag, Park Oudegein)
    for (uint32_t i = 0; i < g_n_waters; i++) {
        WldWater w = g_waters[i];
        int c = chunk_idx((w.x0 + w.x1) * 0.5f, (w.z0 + w.z1) * 0.5f);
        push_quad(tmp[c], &cnt[c], CHUNK_CAP,
                  w.x0, 0.05f, w.z0, w.x1, 0.05f, w.z0,
                  w.x1, 0.05f, w.z1, w.x0, 0.05f, w.z1,
                  0.10f, 0.36f, 0.58f);
    }
    // Roads with real Street View road RGB
    for (uint32_t i = 0; i < g_n_roads; i++) {
        WldRoad s = g_roads[i];
        float dx = s.x1 - s.x0, dz = s.z1 - s.z0;
        float len = sqrtf(dx*dx + dz*dz);
        if (len < 0.5f) continue;
        float nx = -dz / len * s.w * 0.5f, nz = dx / len * s.w * 0.5f;
        int c = chunk_idx((s.x0 + s.x1) * 0.5f, (s.z0 + s.z1) * 0.5f);
        push_quad(tmp[c], &cnt[c], CHUNK_CAP,
                  s.x0 - nx, 0.10f, s.z0 - nz,  s.x0 + nx, 0.10f, s.z0 + nz,
                  s.x1 + nx, 0.10f, s.z1 + nz,  s.x1 - nx, 0.10f, s.z1 - nz,
                  s.r, s.g, s.b);
    }
    // Real Nieuwegein buildings with Street View facade RGB + roof cap
    for (uint32_t i = 0; i < g_n_bldgs; i++) {
        WldBldg b = g_bldgs[i];
        int c = chunk_idx(b.x, b.z);
        push_box_rot(tmp[c], &cnt[c], CHUNK_CAP, b.x, b.h*0.5f, b.z, b.w*0.5f, b.h*0.5f, b.d*0.5f, 0.0f, b.r, b.g, b.b);
        // Subtle darker flat roof trim
        push_box_rot(tmp[c], &cnt[c], CHUNK_CAP, b.x, b.h + 0.18f, b.z, b.w*0.52f, 0.18f, b.d*0.52f, 0.0f, 0.28f, 0.28f, 0.30f);
    }
    // Real trees
    for (uint32_t i = 0; i < g_n_trees; i++) {
        float tx = g_trees[i].x, tz = g_trees[i].z;
        int c = chunk_idx(tx, tz);
        push_box_rot(tmp[c], &cnt[c], CHUNK_CAP, tx, 1.8f, tz, 0.42f, 1.8f, 0.42f, 0.0f, 0.36f, 0.24f, 0.14f);
        push_box_rot(tmp[c], &cnt[c], CHUNK_CAP, tx, 5.1f, tz, 2.3f, 2.4f, 2.3f, 0.45f, 0.16f, 0.49f, 0.16f);
    }

    for (int iz = 0; iz < CHUNK_N; iz++) {
        for (int ix = 0; ix < CHUNK_N; ix++) {
            int i = iz * CHUNK_N + ix;
            s_chunks[i].cx = CHUNK_MIN_X + (ix + 0.5f) * CHUNK_W;
            s_chunks[i].cz = CHUNK_MIN_Z + (iz + 0.5f) * CHUNK_D;
            s_chunks[i].count = cnt[i];
            if (s_chunks[i].vbo) { glDeleteBuffers(1, &s_chunks[i].vbo); s_chunks[i].vbo = 0; }
            glGenBuffers(1, &s_chunks[i].vbo);
            glBindBuffer(GL_ARRAY_BUFFER, s_chunks[i].vbo);
            if (cnt[i] > 0)
                glBufferData(GL_ARRAY_BUFFER, cnt[i] * sizeof(Vtx), tmp[i], GL_STATIC_DRAW);
            free(tmp[i]);
        }
    }

    if (!s_vbo_dyn) {
        glGenBuffers(1, &s_vbo_dyn);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
        glBufferData(GL_ARRAY_BUFFER, MAX_DYN_VERTS * sizeof(Vtx), NULL, GL_STREAM_DRAW);
    }
    if (!s_vbo_ui) {
        glGenBuffers(1, &s_vbo_ui);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui);
        glBufferData(GL_ARRAY_BUFFER, MAX_UI_VERTS * sizeof(UIVtx), NULL, GL_STREAM_DRAW);
    }
}

// ---- Game State ----
enum { MODE_KART = 0, MODE_FREE = 1, MODE_POLICE = 2 };
enum { ITEM_NONE = 0, ITEM_PADDO, ITEM_BANAAN, ITEM_GROEN, ITEM_ROOD, ITEM_STER, ITEM_BLIKSEM };
static const char* ITEM_NAMES[7] = { "---", "PADDO", "BANAAN", "GROEN", "ROOD", "STER", "BLIKSEM" };
static const float KART_COLS[MAX_KARTS][3] = {
    {0.92f, 0.14f, 0.14f}, {0.16f, 0.44f, 0.96f}, {0.14f, 0.80f, 0.28f},
    {0.96f, 0.80f, 0.10f}, {0.94f, 0.42f, 0.08f}, {0.68f, 0.22f, 0.90f},
};
typedef struct {
    float x, z, h, vx, vz, v;
    float drift_t, boost_t, spin_t, star_t, shrink_t;
    int item, lap, pt, rank;
    bool is_human, drifting;
    float cam_x, cam_z, cam_y;
} Kart;
typedef struct { float x, z, resp; } ItemBox;
typedef struct { float x, z, life; int owner; } Hazard;
typedef struct { float x, z, vx, vz, life; int owner, kind; } Proj;

static int g_mode = MODE_KART, g_track = 0, g_players = 1;
static bool g_menu = false; static int g_menu_sel = 0;
static float g_time = 0.0f, g_flash = 0.0f;
static Kart g_karts[MAX_KARTS];
static ItemBox g_boxes[8];
static Hazard g_haz[MAX_HAZARDS]; static int g_haz_n = 0;
static Proj g_proj[MAX_PROJ];     static int g_proj_n = 0;
static PadState g_pads[4];

static void setup_race(void) {
    const NGTrackDef* tr = &NG_TRACKS[g_track];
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
    if (it == ITEM_PADDO) { k->boost_t = 2.0f; s_chime_t = 0.25f; }
    else if (it == ITEM_BANAAN && g_haz_n < MAX_HAZARDS) g_haz[g_haz_n++] = (Hazard){k->x-sx*3.2f, k->z-cz*3.2f, 35.0f, idx};
    else if ((it == ITEM_GROEN || it == ITEM_ROOD) && g_proj_n < MAX_PROJ) g_proj[g_proj_n++] = (Proj){k->x+sx*3.0f, k->z+cz*3.0f, sx*48.0f, cz*48.0f, 4.5f, idx, it};
    else if (it == ITEM_STER) { k->star_t = 6.0f; s_chime_t = 0.45f; }
    else if (it == ITEM_BLIKSEM) {
        g_flash = 0.75f; s_hit_t = 0.35f;
        for (int j = 0; j < MAX_KARTS; j++) if (j != idx && g_karts[j].star_t <= 0.0f) { g_karts[j].shrink_t = 4.0f; g_karts[j].spin_t = 0.9f; }
    }
}

static void step_game(float dt) {
    g_time += dt;
    if (g_flash > 0.0f) g_flash = clampf(g_flash - dt * 2.0f, 0.0f, 1.0f);
    const NGTrackDef* tr = &NG_TRACKS[g_track];
    for (int i = 0; i < tr->count && i < 8; i++) if (g_boxes[i].resp > 0.0f) g_boxes[i].resp -= dt;

    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        if (k->boost_t > 0.0f) k->boost_t -= dt;
        if (k->spin_t > 0.0f)  k->spin_t  -= dt;
        if (k->star_t > 0.0f)  k->star_t  -= dt;
        if (k->shrink_t > 0.0f) k->shrink_t -= dt;

        float steer = 0.0f, throttle = 0.0f; bool drift = false;
        if (k->is_human) {
            HidAnalogStickState st = padGetStickPos(&g_pads[i], 0);
            u64 held = padGetButtons(&g_pads[i]), down = padGetButtonsDown(&g_pads[i]);
            steer = clampf(st.x / 32767.0f, -1.0f, 1.0f);
            if (held & HidNpadButton_Left) steer = -1.0f;
            if (held & HidNpadButton_Right) steer = 1.0f;
            if (held & (HidNpadButton_ZR | HidNpadButton_A | HidNpadButton_Up)) throttle += 1.0f;
            if (held & (HidNpadButton_ZL | HidNpadButton_B | HidNpadButton_Down)) throttle -= 1.0f;
            drift = (held & (HidNpadButton_R | HidNpadButton_AnySR)) != 0;
            if (down & (HidNpadButton_L | HidNpadButton_AnySL | HidNpadButton_X | HidNpadButton_Y)) use_item(i);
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
                if (i == 0) s_chime_t = 0.22f;
            }
            k->drifting = false; k->drift_t = 0.0f;
        }

        k->vx = sinf(k->h) * k->v; k->vz = cosf(k->h) * k->v;
        k->x = clampf(k->x + k->vx * dt, -1080.0f, 1080.0f);
        k->z = clampf(k->z + k->vz * dt, -1280.0f, 1280.0f);

        // Quick nearby building collision (distance-filtered for 60 FPS!)
        for (uint32_t b = 0; b < g_n_bldgs; b++) {
            float dx = k->x - g_bldgs[b].x, dz = k->z - g_bldgs[b].z;
            if (fabsf(dx) > 48.0f || fabsf(dz) > 48.0f) continue;
            float hx = g_bldgs[b].w * 0.5f + 1.4f, hz = g_bldgs[b].d * 0.5f + 1.4f;
            if (fabsf(dx) < hx && fabsf(dz) < hz) {
                if (hx - fabsf(dx) < hz - fabsf(dz)) k->x = g_bldgs[b].x + (dx >= 0 ? hx : -hx);
                else k->z = g_bldgs[b].z + (dz >= 0 ? hz : -hz);
                if (i == 0 && fabsf(k->v) > 8.0f) s_hit_t = 0.14f;
                k->v *= 0.65f;
            }
        }

        int next = (k->pt + 1) % tr->count;
        if (hypotf(tr->pts[next].x - k->x, tr->pts[next].z - k->z) < 28.0f) { k->pt = next; if (next == 0) k->lap++; }
        if (g_mode == MODE_KART) {
            for (int b = 0; b < tr->count && b < 8; b++) {
                if (g_boxes[b].resp <= 0.0f && hypotf(g_boxes[b].x - k->x, g_boxes[b].z - k->z) < 6.5f) {
                    g_boxes[b].resp = 5.0f;
                    if (k->item == ITEM_NONE) { k->item = 1 + (rand() % 6); if (i == 0) s_chime_t = 0.30f; }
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
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.4f; if (j == 0) s_hit_t = 0.25f; }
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
                if (g_karts[j].star_t <= 0.0f) { g_karts[j].spin_t = 1.6f; if (j == 0) s_hit_t = 0.25f; }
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
    pump_audio(fabsf(g_karts[0].v), g_karts[0].boost_t > 0.0f);
}

static void build_dyn_batch(void) {
    g_dyn_n = 0;
    const NGTrackDef* tr = &NG_TRACKS[g_track];
    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        float sc = (k->shrink_t > 0.0f) ? 0.55f : 1.0f;
        float r = KART_COLS[i][0], g = KART_COLS[i][1], b = KART_COLS[i][2];
        if (k->star_t > 0.0f) {
            r = 0.5f + 0.5f*sinf(g_time*12.0f); g = 0.5f + 0.5f*sinf(g_time*12.0f+2.1f); b = 0.5f + 0.5f*sinf(g_time*12.0f+4.2f);
        } else if (g_mode == MODE_POLICE && !k->is_human) { r=0.92f; g=0.93f; b=0.95f; }
        float fx = sinf(k->h), fz = cosf(k->h), rx = cosf(k->h), rz = -sinf(k->h);
        // Multi-part kart: body + cabin + rear spoiler + 4 wheels + headlights/taillights
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x, 0.72f*sc, k->z, 1.15f*sc, 0.42f*sc, 2.05f*sc, -k->h, r,g,b);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*0.25f, 1.32f*sc, k->z - fz*0.25f, 0.85f*sc, 0.34f*sc, 0.98f*sc, -k->h, 0.14f,0.18f,0.24f);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*1.85f, 1.35f*sc, k->z - fz*1.85f, 1.18f*sc, 0.10f*sc, 0.28f*sc, -k->h, r*0.85f,g*0.85f,b*0.85f);
        for (int wx = -1; wx <= 1; wx += 2) for (int wz = -1; wz <= 1; wz += 2) {
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS,
                         k->x + rx*wx*1.12f*sc + fx*wz*1.28f*sc, 0.40f*sc, k->z + rz*wx*1.12f*sc + fz*wz*1.28f*sc,
                         0.26f*sc, 0.38f*sc, 0.40f*sc, -k->h, 0.10f,0.10f,0.12f);
        }
        // Taillights & headlights
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x + fx*2.08f*sc, 0.72f*sc, k->z + fz*2.08f*sc, 0.75f*sc, 0.14f*sc, 0.08f*sc, -k->h, 1.0f,0.95f,0.55f);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*2.08f*sc, 0.72f*sc, k->z - fz*2.08f*sc, 0.78f*sc, 0.14f*sc, 0.08f*sc, -k->h, 1.0f,0.12f,0.10f);
        // Drift spark puff
        if (k->drifting && k->drift_t > 0.2f) {
            float sr = k->drift_t > 1.8f ? 0.8f : (k->drift_t > 1.1f ? 1.0f : 0.2f);
            float sg = k->drift_t > 1.8f ? 0.2f : (k->drift_t > 1.1f ? 0.5f : 0.8f);
            float sb = k->drift_t > 1.8f ? 1.0f : (k->drift_t > 1.1f ? 0.05f : 1.0f);
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*2.2f, 0.35f, k->z - fz*2.2f, 0.65f, 0.25f, 0.45f, g_time*10.0f, sr,sg,sb);
        }
        if (g_mode == MODE_POLICE && !k->is_human) {
            bool blu = ((int)(g_time*8.0f)+i)&1;
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x, 1.82f, k->z, 0.65f, 0.14f, 0.22f, -k->h, blu?0.1f:0.95f, blu?0.35f:0.15f, blu?1.0f:0.1f);
        }
    }
    if (g_mode == MODE_KART) {
        for (int i = 0; i < tr->count; i++) {
            float x = tr->pts[i].x, z = tr->pts[i].z;
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, x-6.5f, 3.8f, z, 0.4f, 3.8f, 0.4f, 0.0f, 0.98f,0.62f,0.08f);
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, x+6.5f, 3.8f, z, 0.4f, 3.8f, 0.4f, 0.0f, 0.98f,0.62f,0.08f);
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, x, 7.6f, z, 6.9f, 0.42f, 0.42f, 0.0f, i==0?1.0f:0.1f, i==0?1.0f:0.85f, i==0?1.0f:1.0f);
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, x, 0.20f, z, 2.3f, 0.06f, 2.3f, 0.0f, 0.0f,0.95f,1.0f);
        }
        for (int i = 0; i < tr->count && i < 8; i++) {
            if (g_boxes[i].resp > 0.0f) continue;
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, g_boxes[i].x, 1.9f+sinf(g_time*3.2f+i)*0.3f, g_boxes[i].z,
                         0.95f,0.95f,0.95f, g_time*2.4f+i, 1.0f,0.82f,0.12f);
        }
    }
    for (int i = 0; i < g_haz_n; i++)
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, g_haz[i].x,0.65f,g_haz[i].z, 0.6f,0.65f,0.6f, g_time, 0.98f,0.88f,0.08f);
    for (int i = 0; i < g_proj_n; i++) {
        bool red = (g_proj[i].kind == ITEM_ROOD);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, g_proj[i].x,0.7f,g_proj[i].z, 0.75f,0.45f,0.75f, g_time*8.0f, red?0.95f:0.15f, red?0.15f:0.88f, red?0.15f:0.25f);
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

    glEnable(GL_DEPTH_TEST); glEnable(GL_CULL_FACE); glCullFace(GL_BACK); glEnable(GL_SCISSOR_TEST);
    glViewport(0, 0, SCREEN_W, SCREEN_H); glScissor(0, 0, SCREEN_W, SCREEN_H);
    glClearColor(skyR, skyG, skyB, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    glUseProgram(s_prog3d);
    glUniform3f(s_uFogCol, skyR, skyG, skyB);
    glUniform2f(s_uFogRng, 180.0f, 520.0f);
    glEnableVertexAttribArray(0); glEnableVertexAttribArray(1);

    int rects[4][4]; int vc = g_players;
    if (g_players == 1) { rects[0][0]=0; rects[0][1]=0; rects[0][2]=SCREEN_W; rects[0][3]=SCREEN_H; }
    else if (g_players == 2) {
        rects[0][0]=0; rects[0][1]=SCREEN_H/2; rects[0][2]=SCREEN_W; rects[0][3]=SCREEN_H/2;
        rects[1][0]=0; rects[1][1]=0;          rects[1][2]=SCREEN_W; rects[1][3]=SCREEN_H/2;
    } else {
        vc = 4;
        rects[0][0]=0; rects[0][1]=SCREEN_H/2; rects[0][2]=SCREEN_W/2; rects[0][3]=SCREEN_H/2;
        rects[1][0]=SCREEN_W/2; rects[1][1]=SCREEN_H/2; rects[1][2]=SCREEN_W/2; rects[1][3]=SCREEN_H/2;
        rects[2][0]=0; rects[2][1]=0; rects[2][2]=SCREEN_W/2; rects[2][3]=SCREEN_H/2;
        rects[3][0]=SCREEN_W/2; rects[3][1]=0; rects[3][2]=SCREEN_W/2; rects[3][3]=SCREEN_H/2;
    }

    for (int v = 0; v < vc; v++) {
        int vx = rects[v][0], vy = rects[v][1], vw = rects[v][2], vh = rects[v][3];
        glViewport(vx, vy, vw, vh); glScissor(vx, vy, vw, vh);
        glClear(GL_DEPTH_BUFFER_BIT);
        Mat4 proj = mat_persp(66.0f, (float)vw / (float)vh, 0.5f, 650.0f);
        float camX = g_karts[0].x, camZ = g_karts[0].z;
        Mat4 view;
        if (v < g_players) {
            Kart* k = &g_karts[v]; camX = k->cam_x; camZ = k->cam_z;
            view = mat_look(k->cam_x, k->cam_y, k->cam_z, k->x + sinf(k->h)*8.0f, 1.4f, k->z + cosf(k->h)*8.0f);
        } else {
            view = mat_look(g_karts[0].x, 150.0f, g_karts[0].z - 45.0f, g_karts[0].x, 0.0f, g_karts[0].z);
        }
        Mat4 mvp = mat_mul(&proj, &view);
        glUniformMatrix4fv(s_uMVP, 1, GL_FALSE, mvp.m);

        // Ground
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ground);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)12);
        glDrawArrays(GL_TRIANGLES, 0, s_ground_n);

        // Spatial chunk culling — only draw nearby chunks!
        float cull = (v >= g_players) ? 1600.0f : 780.0f;
        for (int c = 0; c < CHUNK_COUNT; c++) {
            if (s_chunks[c].count <= 0) continue;
            if (fabsf(s_chunks[c].cx - camX) > cull || fabsf(s_chunks[c].cz - camZ) > cull) continue;
            glBindBuffer(GL_ARRAY_BUFFER, s_chunks[c].vbo);
            glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
            glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)12);
            glDrawArrays(GL_TRIANGLES, 0, s_chunks[c].count);
        }

        // Dynamic batch (karts, ? boxes, boost pads, hazards, shells)
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)12);
        glDrawArrays(GL_TRIANGLES, 0, g_dyn_n);
    }

    // ---- 2D HUD + Minimap ----
    g_ui_n = 0;
    glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE);
    glViewport(0, 0, SCREEN_W, SCREEN_H);
    glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);

    if (g_players >= 2) {
        ui_rect(0, SCREEN_H/2.0f - 2.0f, SCREEN_W, 4.0f, 1,1,1, 0.85f);
        if (g_players >= 3) ui_rect(SCREEN_W/2.0f - 2.0f, 0, 4.0f, SCREEN_H, 1,1,1, 0.85f);
    }
    for (int i = 0; i < g_players; i++) {
        float px = 14.0f, py = 14.0f;
        if (g_players == 2 && i == 1) py = SCREEN_H/2.0f + 14.0f;
        if (g_players >= 3) { px = (i%2==0) ? 14.0f : SCREEN_W/2.0f+14.0f; py = (i<2) ? 14.0f : SCREEN_H/2.0f+14.0f; }
        Kart* k = &g_karts[i];
        ui_rect(px, py, 248, 52, 0.04f,0.08f,0.18f, 0.80f);
        ui_rect(px, py, 6, 52, KART_COLS[i][0],KART_COLS[i][1],KART_COLS[i][2], 1.0f);
        char buf[64];
        snprintf(buf, sizeof(buf), "P%d %dE/6 %d KMH", i+1, k->rank, (int)(fabsf(k->v)*3.6f));
        ui_text_sh(px+14, py+8, buf, 2.2f, 1,1,1);
        snprintf(buf, sizeof(buf), "ITEM:%s R%d/2", ITEM_NAMES[k->item], k->lap);
        ui_text_sh(px+14, py+29, buf, 1.9f, 1.0f,0.86f,0.25f);
    }

    // 2D Minimap in 1P mode (bottom-right)
    if (g_players == 1 && !g_menu) {
        float mx = SCREEN_W - 156.0f, my = SCREEN_H - 178.0f, ms = 140.0f;
        ui_rect(mx, my, ms, ms, 0.04f,0.09f,0.20f, 0.78f);
        ui_rect(mx, my, ms, 2.0f, 1,1,1, 0.5f); ui_rect(mx, my+ms-2, ms, 2.0f, 1,1,1, 0.5f);
        const NGTrackDef* tr = &NG_TRACKS[g_track];
        float map_sc = 0.055f, ox = mx + ms*0.5f, oy = my + ms*0.5f;
        for (uint32_t i = 0; i < g_n_waters; i += 4) {
            float wx = (g_waters[i].x0 + g_waters[i].x1)*0.5f, wz = (g_waters[i].z0 + g_waters[i].z1)*0.5f;
            float rx = ox + wx*map_sc, ry = oy + wz*map_sc;
            if (rx > mx+3 && rx < mx+ms-3 && ry > my+3 && ry < my+ms-3) ui_rect(rx-2, ry-2, 4, 4, 0.2f,0.55f,0.88f, 0.65f);
        }
        for (int i = 0; i < tr->count; i++) {
            float rx = ox + tr->pts[i].x*map_sc, ry = oy + tr->pts[i].z*map_sc;
            if (rx > mx+4 && rx < mx+ms-4 && ry > my+4 && ry < my+ms-4) ui_rect(rx-2, ry-2, 5, 5, 1.0f,0.84f,0.18f, 0.9f);
        }
        for (int i = MAX_KARTS - 1; i >= 0; i--) {
            float rx = ox + g_karts[i].x*map_sc, ry = oy + g_karts[i].z*map_sc;
            if (rx > mx+4 && rx < mx+ms-4 && ry > my+4 && ry < my+ms-4) ui_rect(rx-3, ry-3, 6, 6, KART_COLS[i][0],KART_COLS[i][1],KART_COLS[i][2], 1.0f);
        }
    }

    if (g_flash > 0.01f) ui_rect(0, 0, SCREEN_W, SCREEN_H, 1.0f,0.96f,0.5f, g_flash*0.65f);

    if (g_menu) {
        ui_rect(320, 120, 640, 480, 0.04f,0.09f,0.22f, 0.94f);
        ui_rect(320, 120, 640, 5, 0.98f,0.66f,0.08f, 1.0f);
        ui_text_sh(370, 148, "OPENWORLD 3D (OFFLINE)", 3.1f, 1.0f,0.86f,0.25f);
        const char* mnames[3] = {"KART GP", "VRIJ RONDRIJDEN", "POLITIE JACHT"};
        const char* cname = (g_n_cities > 0) ? g_cities[g_city_idx].name : "NIEUWEGEIN";
        const char* csrc  = (g_n_cities > 0 && g_cities[g_city_idx].from_sd) ? "SD" : "ROM";
        char l1[64], l2[64], l3[64], l4[80], l5[80];
        snprintf(l1, sizeof(l1), "%s MODUS: %s", g_menu_sel==0?">":" ", mnames[g_mode]);
        snprintf(l2, sizeof(l2), "%s BAAN:  %s", g_menu_sel==1?">":" ", NG_TRACKS[g_track].name);
        snprintf(l3, sizeof(l3), "%s SPELERS: %dP SPLITSCREEN", g_menu_sel==2?">":" ", g_players);
        snprintf(l4, sizeof(l4), "%s STAD:  %s (%s)", g_menu_sel==3?">":" ", cname, csrc);
        snprintf(l5, sizeof(l5), "%s: %u WEGEN  %u GEB  %u WATER", g_romfs_loaded?"WORLD":"FALLBK", g_n_roads, g_n_bldgs, g_n_waters);
        ui_text_sh(370, 222, l1, 2.5f, g_menu_sel==0?1.0f:0.85f, g_menu_sel==0?0.86f:0.9f, g_menu_sel==0?0.25f:0.95f);
        ui_text_sh(370, 274, l2, 2.5f, g_menu_sel==1?1.0f:0.85f, g_menu_sel==1?0.86f:0.9f, g_menu_sel==1?0.25f:0.95f);
        ui_text_sh(370, 326, l3, 2.5f, g_menu_sel==2?1.0f:0.85f, g_menu_sel==2?0.86f:0.9f, g_menu_sel==2?0.25f:0.95f);
        ui_text_sh(370, 378, l4, 2.5f, g_menu_sel==3?1.0f:0.85f, g_menu_sel==3?0.86f:0.9f, g_menu_sel==3?0.25f:0.95f);
        ui_text_sh(370, 444, l5, 1.8f, 0.50f,0.92f,0.65f);
        ui_text_sh(370, 490, "LINKS/RECHTS=WIJZIG   A/+=START", 1.9f, 0.72f,0.84f,0.98f);
        ui_text_sh(370, 526, "- = TERUG NAAR HBMENU/HOME", 1.9f, 0.72f,0.84f,0.98f);
    } else {
        ui_text_sh(14, SCREEN_H - 28, "+ MENU   - SLUITEN", 1.9f, 0.85f,0.92f,1.0f);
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
    romfsInit();
    scan_cities();
    load_world_data();
    init_audio();

    padConfigureInput(4, HidNpadStyleSet_NpadStandard | HidNpadStyleTag_NpadJoyLeft | HidNpadStyleTag_NpadJoyRight);
    padInitializeDefault(&g_pads[0]);
    for (int i = 1; i < 4; i++) padInitialize(&g_pads[i], (HidNpadIdType)(HidNpadIdType_No1 + i));

    if (!init_egl()) { shutdown_audio(); romfsExit(); return 1; }
    init_shaders();
    bake_chunks();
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
            if (down0 & HidNpadButton_Up)   g_menu_sel = (g_menu_sel + 3) % 4;
            if (down0 & HidNpadButton_Down) g_menu_sel = (g_menu_sel + 1) % 4;
            int dir = (down0 & HidNpadButton_Right) ? 1 : ((down0 & HidNpadButton_Left) ? -1 : 0);
            if (dir) {
                if (g_menu_sel == 0) g_mode = (g_mode + dir + 3) % 3;
                else if (g_menu_sel == 1) g_track = (g_track + dir + NG_TRACK_COUNT) % NG_TRACK_COUNT;
                else if (g_menu_sel == 2) g_players = 1 + ((g_players - 1 + dir + 4) % 4);
                else if (g_n_cities > 1) {
                    g_city_idx = (g_city_idx + dir + g_n_cities) % g_n_cities;
                    load_world_data();
                    bake_chunks();
                }
                setup_race();
            }
            if (down0 & HidNpadButton_A) { g_menu = false; setup_race(); }
        } else {
            step_game(dt);
        }
        render_frame();
    }

    shutdown_audio();
    eglMakeCurrent(s_disp, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    eglDestroyContext(s_disp, s_ctx);
    eglDestroySurface(s_disp, s_surf);
    eglTerminate(s_disp);
    free(g_roads); free(g_bldgs); free(g_waters); free(g_trees);
    romfsExit();
    return 0;
}
