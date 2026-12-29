#include "tekenen.h"
#include <GLES2/gl2.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "letters.h"
#include "spel.h"
#include "wiskunde.h"

#define MAX_DYN_VERTS 48000
#define MAX_UI_VERTS 72000

// De stad is verdeeld in 4 bij 4 vaste blokken over [-1200..1200] x [-1400..1400]; alleen wat dichtbij is wordt getekend.
#define CHUNK_N 4
#define CHUNK_COUNT (CHUNK_N * CHUNK_N)
#define CHUNK_MIN_X -1200.0f
#define CHUNK_MAX_X  1200.0f
#define CHUNK_MIN_Z -1400.0f
#define CHUNK_MAX_Z  1400.0f
#define CHUNK_W ((CHUNK_MAX_X - CHUNK_MIN_X) / CHUNK_N)
#define CHUNK_D ((CHUNK_MAX_Z - CHUNK_MIN_Z) / CHUNK_N)

typedef struct { float x, y, z, r, g, b; } Vtx;
typedef struct { float x, y, r, g, b, a; } UIVtx;
typedef struct { float m[16]; } Mat4;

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
// De hoeken gaan linksom gezien vanaf de kant die je moet zien; de achterkant wordt niet getekend.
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
    push_quad(buf,cnt,cap, px[7],py[7],pz[7], px[6],py[6],pz[6], px[5],py[5],pz[5], px[4],py[4],pz[4], r*1.08f,g*1.08f,b*1.08f);
    push_quad(buf,cnt,cap, px[3],py[3],pz[3], px[2],py[2],pz[2], px[6],py[6],pz[6], px[7],py[7],pz[7], r*0.92f,g*0.92f,b*0.92f);
    push_quad(buf,cnt,cap, px[1],py[1],pz[1], px[0],py[0],pz[0], px[4],py[4],pz[4], px[5],py[5],pz[5], r*0.78f,g*0.78f,b*0.78f);
    push_quad(buf,cnt,cap, px[2],py[2],pz[2], px[1],py[1],pz[1], px[5],py[5],pz[5], px[6],py[6],pz[6], r*0.86f,g*0.86f,b*0.86f);
    push_quad(buf,cnt,cap, px[0],py[0],pz[0], px[3],py[3],pz[3], px[7],py[7],pz[7], px[4],py[4],pz[4], r*0.72f,g*0.72f,b*0.72f);
}
static int chunk_idx(float x, float z) {
    int ix = (int)((x - CHUNK_MIN_X) / CHUNK_W);
    int iz = (int)((z - CHUNK_MIN_Z) / CHUNK_D);
    ix = ix < 0 ? 0 : (ix >= CHUNK_N ? CHUNK_N - 1 : ix);
    iz = iz < 0 ? 0 : (iz >= CHUNK_N ? CHUNK_N - 1 : iz);
    return iz * CHUNK_N + ix;
}

// ---- plat werk ----
void ui_driehoek(float x0, float y0, float x1, float y1, float x2, float y2, Kleur k) {
    if (g_ui_n + 3 > MAX_UI_VERTS) return;
    g_ui[g_ui_n++] = (UIVtx){x0, y0, k.r, k.g, k.b, k.a};
    g_ui[g_ui_n++] = (UIVtx){x1, y1, k.r, k.g, k.b, k.a};
    g_ui[g_ui_n++] = (UIVtx){x2, y2, k.r, k.g, k.b, k.a};
}
void ui_rect(float x, float y, float w, float h, Kleur k) {
    ui_driehoek(x, y, x + w, y, x + w, y + h, k);
    ui_driehoek(x, y, x + w, y + h, x, y + h, k);
}
void ui_lijn(float x0, float y0, float x1, float y1, float dik, Kleur k) {
    const float dx = x1 - x0, dy = y1 - y0, l = sqrtf(dx * dx + dy * dy);
    if (l < 0.01f) return;
    const float nx = -dy / l * dik * 0.5f, ny = dx / l * dik * 0.5f;
    ui_driehoek(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, k);
    ui_driehoek(x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, k);
}
void ui_rond(float x, float y, float straal, Kleur k) {
    const int n = 28;
    for (int i = 0; i < n; i++) {
        const float a = i * 2.0f * PI_F / n, b = (i + 1) * 2.0f * PI_F / n;
        ui_driehoek(x, y, x + cosf(a) * straal, y + sinf(a) * straal, x + cosf(b) * straal, y + sinf(b) * straal, k);
    }
}
static bool stip(const Letter* l, int r, int k) {
    return r >= 0 && r < 9 && k >= 0 && k < 5 && (l->rij[r] >> (4 - k) & 1);
}
static void letter(const Letter* l, float x, float y, float m, Kleur k) {
    x -= l->links * m;
    for (int r = 0; r < 9; r++) {
        for (int c = 0; c < 5; c++) {
            if (stip(l, r, c)) {
                int e = c;
                while (stip(l, r, e + 1)) e++;
                ui_rect(x + c * m, y + r * m, (e - c + 1) * m, m, k);
                c = e;
                continue;
            }
            if (m < 3.0f) continue;
            // schuine lijnen dichtmaken: raken twee stippen elkaar alleen met de punt, dan vult een halve stip het trapje
            for (int h = 0; h < 4; h++) {
                const int dr = h & 1 ? 1 : -1, dc = h & 2 ? 1 : -1;
                if (!stip(l, r + dr, c) || !stip(l, r, c + dc) || stip(l, r + dr, c + dc)) continue;
                const float hx = x + (c + (dc > 0)) * m, hy = y + (r + (dr > 0)) * m;
                ui_driehoek(hx, hy, hx - dc * m, hy, hx, hy - dr * m, k);
            }
        }
    }
}
float ui_breedte(int maat, const char* s) {
    int n = 0;
    while (*s) n += letter_volgende(&s)->breed + 1;
    return (float)((n ? n - 1 : 0) * maat);
}
void ui_tekst(float x, float y, int maat, Kleur k, const char* s) {
    x = floorf(x + 0.5f); y = floorf(y + 0.5f);
    while (*s) {
        const Letter* l = letter_volgende(&s);
        letter(l, x, y, (float)maat, k);
        x += (float)((l->breed + 1) * maat);
    }
}
void ui_tekst_in(float x, float y, float breed, int maat, Kleur k, const char* s) {
    char b[128];
    snprintf(b, sizeof(b), "%s", s);
    size_t n = strlen(b);
    while (n > 3 && ui_breedte(maat, b) > breed) {
        n--;
        while (n > 3 && ((unsigned char)b[n] & 0xC0) == 0x80) n--;
        memcpy(b + n, "...", 4);
        if (n + 3 > strlen(s)) break;
    }
    ui_tekst(x, y, maat, k, b);
}
float ui_blok(float x, float y, float breed, int maat, Kleur k, const char* s) {
    char regel[160] = "", proef[160];
    while (*s) {
        const size_t n = strcspn(s, " ");
        snprintf(proef, sizeof(proef), "%s%s%.*s", regel, regel[0] ? " " : "", (int)n, s);
        if (regel[0] && ui_breedte(maat, proef) > breed) {
            ui_tekst(x, y, maat, k, regel);
            y += 12.0f * maat;
            snprintf(regel, sizeof(regel), "%.*s", (int)n, s);
        } else memcpy(regel, proef, sizeof(regel));
        s += n;
        s += strspn(s, " ");
    }
    if (regel[0]) { ui_tekst(x, y, maat, k, regel); y += 12.0f * maat; }
    return y;
}

// ---- shaders ----
static GLuint s_prog3d = 0, s_prog2d = 0;
static GLint s_uMVP = -1, s_uFogCol = -1, s_uFogRng = -1, s_uScreen = -1;
static GLuint s_vbo_dyn = 0, s_vbo_ui = 0;

static GLuint compile_sh(GLenum type, const char* src) {
    GLuint sh = glCreateShader(type);
    glShaderSource(sh, 1, &src, NULL);
    glCompileShader(sh);
    return sh;
}
bool tekenen_begin(void) {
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

    glGenBuffers(1, &s_vbo_dyn);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
    glBufferData(GL_ARRAY_BUFFER, MAX_DYN_VERTS * sizeof(Vtx), NULL, GL_STREAM_DRAW);
    glGenBuffers(1, &s_vbo_ui);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui);
    glBufferData(GL_ARRAY_BUFFER, MAX_UI_VERTS * sizeof(UIVtx), NULL, GL_STREAM_DRAW);
    GLint a = 0, b = 0;
    glGetProgramiv(s_prog3d, GL_LINK_STATUS, &a);
    glGetProgramiv(s_prog2d, GL_LINK_STATUS, &b);
    return a && b;
}

// ---- de stad omzetten naar vaste blokken ----
typedef struct { Vtx* v; int n, cap; } Bouw;
// zorgt voor plek voor nog eens n punten; zonder geheugen valt het onderdeel weg (push_tri kijkt naar cap)
static Bouw* ruim(Bouw* b, int n) {
    if (b->n + n <= b->cap) return b;
    int cap = b->cap ? b->cap * 2 : 4096;
    while (cap < b->n + n) cap *= 2;
    Vtx* v = realloc(b->v, (size_t)cap * sizeof(Vtx));
    if (v) { b->v = v; b->cap = cap; }
    return b;
}
void tekenen_wereld(const Wereld* w) {
    // Gras
    Vtx ground_v[6];
    int gn = 0;
    push_quad(ground_v, &gn, 6,
              -1800, 0.0f,  2200,  1800, 0.0f,  2200,
               1800, 0.0f, -2200, -1800, 0.0f, -2200,
              0.25f, 0.45f, 0.21f);
    if (s_vbo_ground) { glDeleteBuffers(1, &s_vbo_ground); s_vbo_ground = 0; }
    glGenBuffers(1, &s_vbo_ground);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ground);
    glBufferData(GL_ARRAY_BUFFER, gn * sizeof(Vtx), ground_v, GL_STATIC_DRAW);
    s_ground_n = gn;

    Bouw bouw[CHUNK_COUNT] = {0};

    // Water
    for (uint32_t i = 0; i < w->n_waters; i++) {
        WldWater q = w->waters[i];
        Bouw* b = ruim(&bouw[chunk_idx((q.x0 + q.x1) * 0.5f, (q.z0 + q.z1) * 0.5f)], 6);
        push_quad(b->v, &b->n, b->cap,
                  q.x0, 0.05f, q.z1, q.x1, 0.05f, q.z1,
                  q.x1, 0.05f, q.z0, q.x0, 0.05f, q.z0,
                  0.10f, 0.36f, 0.58f);
    }
    // Wegen, in de kleur van het echte wegdek
    for (uint32_t i = 0; i < w->n_roads; i++) {
        WldRoad s = w->roads[i];
        float dx = s.x1 - s.x0, dz = s.z1 - s.z0;
        float len = sqrtf(dx*dx + dz*dz);
        if (len < 0.5f) continue;
        float nx = -dz / len * s.w * 0.5f, nz = dx / len * s.w * 0.5f;
        Bouw* b = ruim(&bouw[chunk_idx((s.x0 + s.x1) * 0.5f, (s.z0 + s.z1) * 0.5f)], 6);
        push_quad(b->v, &b->n, b->cap,
                  s.x0 - nx, 0.10f, s.z0 - nz,  s.x0 + nx, 0.10f, s.z0 + nz,
                  s.x1 + nx, 0.10f, s.z1 + nz,  s.x1 - nx, 0.10f, s.z1 - nz,
                  s.r, s.g, s.b);
    }
    // Gebouwen in de kleur van de gevel, met een plat dak erop
    for (uint32_t i = 0; i < w->n_bldgs; i++) {
        WldBldg q = w->bldgs[i];
        Bouw* b = ruim(&bouw[chunk_idx(q.x, q.z)], 60);
        push_box_rot(b->v, &b->n, b->cap, q.x, q.h*0.5f, q.z, q.w*0.5f, q.h*0.5f, q.d*0.5f, 0.0f, q.r, q.g, q.b);
        push_box_rot(b->v, &b->n, b->cap, q.x, q.h + 0.18f, q.z, q.w*0.52f, 0.18f, q.d*0.52f, 0.0f, 0.28f, 0.28f, 0.30f);
    }
    // Bomen
    for (uint32_t i = 0; i < w->n_trees; i++) {
        float tx = w->trees[i].x, tz = w->trees[i].z;
        Bouw* b = ruim(&bouw[chunk_idx(tx, tz)], 60);
        push_box_rot(b->v, &b->n, b->cap, tx, 1.8f, tz, 0.42f, 1.8f, 0.42f, 0.0f, 0.36f, 0.24f, 0.14f);
        push_box_rot(b->v, &b->n, b->cap, tx, 5.1f, tz, 2.3f, 2.4f, 2.3f, 0.45f, 0.16f, 0.49f, 0.16f);
    }

    for (int iz = 0; iz < CHUNK_N; iz++) {
        for (int ix = 0; ix < CHUNK_N; ix++) {
            int i = iz * CHUNK_N + ix;
            s_chunks[i].cx = CHUNK_MIN_X + (ix + 0.5f) * CHUNK_W;
            s_chunks[i].cz = CHUNK_MIN_Z + (iz + 0.5f) * CHUNK_D;
            s_chunks[i].count = bouw[i].n;
            if (s_chunks[i].vbo) { glDeleteBuffers(1, &s_chunks[i].vbo); s_chunks[i].vbo = 0; }
            glGenBuffers(1, &s_chunks[i].vbo);
            glBindBuffer(GL_ARRAY_BUFFER, s_chunks[i].vbo);
            if (bouw[i].n > 0)
                glBufferData(GL_ARRAY_BUFFER, bouw[i].n * sizeof(Vtx), bouw[i].v, GL_STATIC_DRAW);
            free(bouw[i].v);
        }
    }
}

static const char* const ITEM_NAMES[7] = {"Geen spullen", "Turbo", "Banaan", "Groen schild", "Rood schild", "Ster", "Bliksem"};
static const float KART_COLS[MAX_KARTS][3] = {
    {0.92f, 0.14f, 0.14f}, {0.16f, 0.44f, 0.96f}, {0.14f, 0.80f, 0.28f},
    {0.96f, 0.80f, 0.10f}, {0.94f, 0.42f, 0.08f}, {0.68f, 0.22f, 0.90f},
};
Kleur kart_kleur(int i) { return (Kleur){KART_COLS[i][0], KART_COLS[i][1], KART_COLS[i][2], 1.0f}; }
static void build_dyn_batch(void) {
    g_dyn_n = 0;
    const NGTrackDef* tr = &g_baan;
    for (int i = 0; i < MAX_KARTS; i++) {
        Kart* k = &g_karts[i];
        float sc = (k->shrink_t > 0.0f) ? 0.55f : 1.0f;
        float r = KART_COLS[i][0], g = KART_COLS[i][1], b = KART_COLS[i][2];
        if (k->star_t > 0.0f) {
            r = 0.5f + 0.5f*sinf(g_time*12.0f); g = 0.5f + 0.5f*sinf(g_time*12.0f+2.1f); b = 0.5f + 0.5f*sinf(g_time*12.0f+4.2f);
        } else if (g_mode == MODE_POLICE && !k->is_human) { r=0.92f; g=0.93f; b=0.95f; }
        float fx = sinf(k->h), fz = cosf(k->h), rx = cosf(k->h), rz = -sinf(k->h);
        // Multi-part kart: body + cabin + rear spoiler + 4 wheels + headlights/taillights
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x, 0.72f*sc, k->z, 1.15f*sc, 0.42f*sc, 2.05f*sc, k->h, r,g,b);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*0.25f, 1.32f*sc, k->z - fz*0.25f, 0.85f*sc, 0.34f*sc, 0.98f*sc, k->h, 0.14f,0.18f,0.24f);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*1.85f, 1.35f*sc, k->z - fz*1.85f, 1.18f*sc, 0.10f*sc, 0.28f*sc, k->h, r*0.85f,g*0.85f,b*0.85f);
        for (int wx = -1; wx <= 1; wx += 2) for (int wz = -1; wz <= 1; wz += 2) {
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS,
                         k->x + rx*wx*1.12f*sc + fx*wz*1.28f*sc, 0.40f*sc, k->z + rz*wx*1.12f*sc + fz*wz*1.28f*sc,
                         0.26f*sc, 0.38f*sc, 0.40f*sc, k->h, 0.10f,0.10f,0.12f);
        }
        // Taillights & headlights
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x + fx*2.08f*sc, 0.72f*sc, k->z + fz*2.08f*sc, 0.75f*sc, 0.14f*sc, 0.08f*sc, k->h, 1.0f,0.95f,0.55f);
        push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*2.08f*sc, 0.72f*sc, k->z - fz*2.08f*sc, 0.78f*sc, 0.14f*sc, 0.08f*sc, k->h, 1.0f,0.12f,0.10f);
        // Drift spark puff
        if (k->drifting && k->drift_t > 0.2f) {
            float sr = k->drift_t > 1.8f ? 0.8f : (k->drift_t > 1.1f ? 1.0f : 0.2f);
            float sg = k->drift_t > 1.8f ? 0.2f : (k->drift_t > 1.1f ? 0.5f : 0.8f);
            float sb = k->drift_t > 1.8f ? 1.0f : (k->drift_t > 1.1f ? 0.05f : 1.0f);
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x - fx*2.2f, 0.35f, k->z - fz*2.2f, 0.65f, 0.25f, 0.45f, g_time*10.0f, sr,sg,sb);
        }
        if (g_mode == MODE_POLICE && !k->is_human) {
            bool blu = ((int)(g_time*8.0f)+i)&1;
            push_box_rot(g_dyn,&g_dyn_n,MAX_DYN_VERTS, k->x, 1.82f, k->z, 0.65f, 0.14f, 0.22f, k->h, blu?0.1f:0.95f, blu?0.35f:0.15f, blu?1.0f:0.1f);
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

void tekenen_spel(bool kaartje) {
    build_dyn_batch();
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn);
    glBufferSubData(GL_ARRAY_BUFFER, 0, g_dyn_n * sizeof(Vtx), g_dyn);

    bool neon = (g_mode == MODE_KART && g_baan.theme == 3);
    bool dusk = (g_mode == MODE_KART && g_baan.theme == 4);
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

    g_ui_n = 0;
    const Kleur wit = RGB(0xFFFFFF), geel = RGB(0xF4B91D);
    Kleur vlak = RGB(0x071D47);
    vlak.a = 0.82f;
    if (g_players >= 2) {
        ui_rect(0, SCREEN_H/2.0f - 2.0f, SCREEN_W, 4.0f, wit);
        if (g_players >= 3) ui_rect(SCREEN_W/2.0f - 2.0f, 0, 4.0f, SCREEN_H, wit);
    }
    for (int i = 0; i < g_players; i++) {
        float px = 16.0f, py = 16.0f;
        if (g_players == 2 && i == 1) py += SCREEN_H/2.0f;
        if (g_players >= 3) { px += (i%2) ? SCREEN_W/2.0f : 0.0f; py += (i >= 2) ? SCREEN_H/2.0f : 0.0f; }
        const Kart* k = &g_karts[i];
        ui_rect(px, py, 264, 62, vlak);
        ui_rect(px, py, 6, 62, kart_kleur(i));
        char buf[64];
        if (g_mode == MODE_KART) snprintf(buf, sizeof(buf), "%de van %d", k->rank, MAX_KARTS);
        else snprintf(buf, sizeof(buf), "Speler %d", i + 1);
        ui_tekst(px + 18, py + 12, 2, wit, buf);
        snprintf(buf, sizeof(buf), "%d km/u", (int)(fabsf(k->v) * 3.6f));
        ui_tekst(px + 252 - ui_breedte(2, buf), py + 12, 2, wit, buf);
        if (g_mode == MODE_KART) {
            ui_tekst(px + 18, py + 37, 2, geel, ITEM_NAMES[k->item]);
            snprintf(buf, sizeof(buf), "Ronde %d", k->lap);
            ui_tekst(px + 252 - ui_breedte(2, buf), py + 37, 2, geel, buf);
        } else ui_tekst(px + 18, py + 37, 2, geel, g_mode == MODE_POLICE ? "Blijf de politie voor" : "Vrij rijden");
    }

    // kaartje rechtsonder, alleen bij één speler
    if (g_players == 1 && kaartje) {
        const float ms = 148.0f, mx = SCREEN_W - 16.0f - ms, my = SCREEN_H - 16.0f - ms;
        const float map_sc = 0.055f, ox = mx + ms*0.5f, oy = my + ms*0.5f;
        ui_rect(mx, my, ms, ms, vlak);
        #define OP_KAART(x, z, s, kleur) do { const float qx = ox + (x)*map_sc, qy = oy + (z)*map_sc; \
            if (qx > mx+4 && qx < mx+ms-4 && qy > my+4 && qy < my+ms-4) ui_rect(qx-(s)*0.5f, qy-(s)*0.5f, s, s, kleur); } while (0)
        const Wereld* w = &g_wereld;
        for (uint32_t i = 0; i < w->n_waters; i += 4)
            OP_KAART((w->waters[i].x0 + w->waters[i].x1)*0.5f, (w->waters[i].z0 + w->waters[i].z1)*0.5f, 4.0f, RGB(0x3C8AD6));
        if (g_mode == MODE_KART) {
            const NGTrackDef* tr = &g_baan;
            for (int i = 0; i < tr->count; i++) OP_KAART(tr->pts[i].x, tr->pts[i].z, 5.0f, geel);
        }
        for (int i = MAX_KARTS - 1; i >= 0; i--) OP_KAART(g_karts[i].x, g_karts[i].z, 6.0f, kart_kleur(i));
        #undef OP_KAART
    }
    if (g_flash > 0.01f) ui_rect(0, 0, SCREEN_W, SCREEN_H, (Kleur){1.0f, 0.96f, 0.5f, g_flash * 0.65f});
}

void tekenen_leeg(Kleur k) {
    glDisable(GL_SCISSOR_TEST);
    glViewport(0, 0, SCREEN_W, SCREEN_H);
    glClearColor(k.r, k.g, k.b, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    g_ui_n = 0;
}

void tekenen_klaar(void) {
    glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE);
    glViewport(0, 0, SCREEN_W, SCREEN_H);
    glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glEnableVertexAttribArray(0); glEnableVertexAttribArray(1);
    glUseProgram(s_prog2d);
    glUniform2f(s_uScreen, (float)SCREEN_W, (float)SCREEN_H);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui);
    glBufferSubData(GL_ARRAY_BUFFER, 0, g_ui_n * sizeof(UIVtx), g_ui);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)0);
    glVertexAttribPointer(1, 4, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)8);
    glDrawArrays(GL_TRIANGLES, 0, g_ui_n);
    glDisable(GL_BLEND);
}
