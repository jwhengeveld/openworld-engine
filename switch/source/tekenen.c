#include "tekenen.h"
#include <GLES2/gl2.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "extras.h"
#include "kwaliteit.h"
#include "letters.h"
#include "spel.h"
#include "wiskunde.h"

// Hoe een beeld tot stand komt, en waarom dat snel is op dit toestel:
// - De hele stad staat één keer in een vast blok op de videokaart (ongeveer 4 MB). Per beeld gaat er alleen een klein
//   blokje met karts en losse spullen naartoe. De processor (1 GHz) is hier de rem, niet de videokaart.
// - Het blok is gesorteerd op laag en vak. Wat buiten beeld of voorbij de mist ligt wordt niet gevraagd, en vakken die
//   naast elkaar in het blok staan gaan in één opdracht.
// - Alles wat plat op de grond ligt wordt op volgorde getekend zonder dieptetest: geen geflikker van vlakken op
//   dezelfde hoogte.
// - Wordt het te zwaar, dan tekent de wereld in minder beeldpunten; letters en knoppen blijven scherp.
#define MAX_DYN 12000
#define MAX_UI 72000
#define RONDES 3            // het beeld van nu schrijft niet in een blok dat de videokaart nog leest
#define VAK_X 12
#define VAK_Z 20
#define VAKKEN (VAK_X * VAK_Z)
#define VAK_M 256.0f
#define LAGEN 4             // water, wegen, gebouwen, bomen
#define VOL_B 1920
#define VOL_H 1080

typedef struct { float x, y, z; uint8_t k[4]; } Vtx;
typedef struct { float x, y; uint8_t k[4]; } UIVtx;
typedef struct { float m[16]; } Mat4;
static uint8_t kb(float v) { return (uint8_t)(clampf(v, 0.0f, 1.0f) * 255.0f + 0.5f); }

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

// ---- punten verzamelen ----
typedef struct { Vtx* v; int n, max; } Bak;
static Vtx s_dyn[MAX_DYN];
static UIVtx s_ui[MAX_UI];
static int s_ui_n = 0;

static void driehoek(Bak* b, const float a[3], const float c[3], const float d[3], const uint8_t k[4]) {
    if (b->n + 3 > b->max) return;
    Vtx* v = &b->v[b->n];
    const float* p[3] = {a, c, d};
    for (int i = 0; i < 3; i++) { v[i].x = p[i][0]; v[i].y = p[i][1]; v[i].z = p[i][2]; memcpy(v[i].k, k, 4); }
    b->n += 3;
}
// De hoeken gaan linksom gezien vanaf de kant die je moet zien; de achterkant wordt niet getekend.
static void vlak4(Bak* b, const float a[3], const float c[3], const float d[3], const float e[3], float r, float g, float bl) {
    const uint8_t k[4] = {kb(r), kb(g), kb(bl), 255};
    driehoek(b, a, c, d, k);
    driehoek(b, a, d, e, k);
}
static void plat(Bak* b, float x0, float z0, float x1, float z1, float y, float r, float g, float bl) {
    vlak4(b, (float[]){x0, y, z1}, (float[]){x1, y, z1}, (float[]){x1, y, z0}, (float[]){x0, y, z0}, r, g, bl);
}
// Een blok zonder onderkant, gedraaid om zijn midden. dak mag een eigen kleur hebben.
static void blok_dak(Bak* b, float cx, float cy, float cz, float hw, float hh, float hd, float draai, float r, float g, float bl, float dr, float dg, float db) {
    const float co = cosf(draai), si = sinf(draai);
    static const float SX[4] = {-1, 1, 1, -1}, SZ[4] = {-1, -1, 1, 1};
    float o[4][3], t[4][3];
    for (int i = 0; i < 4; i++) {
        const float lx = SX[i] * hw, lz = SZ[i] * hd;
        o[i][0] = t[i][0] = cx + lx * co + lz * si;
        o[i][2] = t[i][2] = cz - lx * si + lz * co;
        o[i][1] = cy - hh; t[i][1] = cy + hh;
    }
    vlak4(b, t[3], t[2], t[1], t[0], dr, dg, db);
    vlak4(b, o[3], o[2], t[2], t[3], r * 0.92f, g * 0.92f, bl * 0.92f);
    vlak4(b, o[1], o[0], t[0], t[1], r * 0.78f, g * 0.78f, bl * 0.78f);
    vlak4(b, o[2], o[1], t[1], t[2], r * 0.86f, g * 0.86f, bl * 0.86f);
    vlak4(b, o[0], o[3], t[3], t[0], r * 0.72f, g * 0.72f, bl * 0.72f);
}
static void blok(Bak* b, float cx, float cy, float cz, float hw, float hh, float hd, float draai, float r, float g, float bl) {
    blok_dak(b, cx, cy, cz, hw, hh, hd, draai, r, g, bl, r * 1.08f, g * 1.08f, bl * 1.08f);
}
// Een kroon van acht vlakken
static void kroon(Bak* b, float x, float y, float z, float straal, float hoog, float tint) {
    const float top[3] = {x, y + hoog, z}, diep[3] = {x, y - hoog * 0.6f, z};
    for (int i = 0; i < 4; i++) {
        const float a = 0.6f + i * PI_F * 0.5f, c = a + PI_F * 0.5f, l = 0.82f + 0.09f * (float)((i * 2) % 3);
        const float p[3] = {x + sinf(a) * straal, y, z + cosf(a) * straal}, q[3] = {x + sinf(c) * straal, y, z + cosf(c) * straal};
        const uint8_t k[4] = {kb(0.17f * l * tint), kb(0.50f * l * tint), kb(0.17f * l * tint), 255}, d[4] = {kb(0.10f * tint), kb(0.32f * tint), kb(0.11f * tint), 255};
        driehoek(b, p, q, top, k);
        driehoek(b, q, p, diep, d);
    }
}

// ---- plat werk ----
void ui_driehoek(float x0, float y0, float x1, float y1, float x2, float y2, Kleur k) {
    if (s_ui_n + 3 > MAX_UI) return;
    UIVtx* v = &s_ui[s_ui_n];
    v[0].x = x0; v[0].y = y0; v[1].x = x1; v[1].y = y1; v[2].x = x2; v[2].y = y2;
    v[0].k[0] = kb(k.r); v[0].k[1] = kb(k.g); v[0].k[2] = kb(k.b); v[0].k[3] = kb(k.a);
    memcpy(v[1].k, v[0].k, 4); memcpy(v[2].k, v[0].k, 4);
    s_ui_n += 3;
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
    const int n = straal < 7.0f ? 10 : 28;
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


// ---- kaart van een stad, één keer gemaakt en daarna alleen verplaatst ----
typedef struct { int kaart, voor; float x, y, b, h, mx, mz, schaal; } Snee;
static struct { GLuint vbo; int n; } s_plaat[KAARTEN];
static Snee s_snee[4];
static int s_snee_n = 0;
void kaart_maak(int welke, const Wereld* w) {
    if (s_plaat[welke].vbo) glDeleteBuffers(1, &s_plaat[welke].vbo);
    s_plaat[welke].vbo = 0;
    s_plaat[welke].n = 0;
    UIVtx* v = w ? malloc(((size_t)w->n_waters + w->n_roads) * 6 * sizeof(UIVtx)) : NULL;
    if (!v) return;
    int n = 0;
    #define ZET(px, pz, r, g, bl) do { v[n].x = (px); v[n].y = (pz); v[n].k[0] = r; v[n].k[1] = g; v[n].k[2] = bl; v[n].k[3] = 255; n++; } while (0)
    for (uint32_t i = 0; i < w->n_waters; i++) {
        const WldWater* q = &w->waters[i];
        ZET(q->x0, q->z0, 47, 111, 196); ZET(q->x1, q->z0, 47, 111, 196); ZET(q->x1, q->z1, 47, 111, 196);
        ZET(q->x0, q->z0, 47, 111, 196); ZET(q->x1, q->z1, 47, 111, 196); ZET(q->x0, q->z1, 47, 111, 196);
    }
    for (int groot = 0; groot < 2; groot++) for (uint32_t i = 0; i < w->n_roads; i++) {
        const WldRoad* q = &w->roads[i];
        if ((q->w > 6.0f) != (groot == 1)) continue;
        const float dx = q->x1 - q->x0, dz = q->z1 - q->z0, l = sqrtf(dx * dx + dz * dz);
        if (l < 0.01f) continue;
        const float d = (groot ? 6.5f : 4.0f) / l, nx = -dz * d, nz = dx * d;
        const uint8_t r = groot ? 255 : 126, g = groot ? 255 : 155, b = groot ? 255 : 208;
        ZET(q->x0 + nx, q->z0 + nz, r, g, b); ZET(q->x1 + nx, q->z1 + nz, r, g, b); ZET(q->x1 - nx, q->z1 - nz, r, g, b);
        ZET(q->x0 + nx, q->z0 + nz, r, g, b); ZET(q->x1 - nx, q->z1 - nz, r, g, b); ZET(q->x0 - nx, q->z0 - nz, r, g, b);
    }
    #undef ZET
    glGenBuffers(1, &s_plaat[welke].vbo);
    glBindBuffer(GL_ARRAY_BUFFER, s_plaat[welke].vbo);
    glBufferData(GL_ARRAY_BUFFER, (GLsizeiptr)((size_t)n * sizeof(UIVtx)), v, GL_STATIC_DRAW);
    s_plaat[welke].n = n;
    free(v);
}
bool kaart_er(int welke) { return s_plaat[welke].n > 0; }
void ui_kaart(int welke, float x, float y, float b, float h, float mx, float mz, float schaal) {
    if (s_snee_n < 4 && s_plaat[welke].n) s_snee[s_snee_n++] = (Snee){welke, s_ui_n, x, y, b, h, mx, mz, schaal};
}

// ---- shaders ----
static GLuint s_prog3d, s_prog2d, s_progbeeld;
static GLint s_uMVP, s_uMist, s_uVer, s_uLicht, s_uScherm, s_uPlek, s_uDeel;
static GLuint s_vbo_dyn[RONDES], s_vbo_ui[RONDES], s_vbo_stad, s_vbo_route, s_vbo_grond, s_vbo_beeld;
static int s_ronde = 0;
static int s_y = 0;                              // onderste beeldregel die gebruikt wordt, zie tekenen_maat
static int s_b = SCREEN_W, s_h = SCREEN_H;       // echte beeldpunten van het scherm nu
static GLuint s_fbo, s_beeld, s_diepte;          // om de wereld kleiner in te tekenen
static bool s_fbo_goed = false;
static int s_opdrachten, s_punten;
static struct { int van, n; } s_stuk[LAGEN][VAKKEN];
static struct { float x0, z0, x1, z1; } s_doos[VAKKEN];
static int s_route_plat, s_route_n;

static GLuint maak_prog(const char* vs, const char* fs, const char* a0, const char* a1) {
    const GLuint p = glCreateProgram();
    const char* bron[2] = {vs, fs};
    for (int i = 0; i < 2; i++) {
        const GLuint sh = glCreateShader(i ? GL_FRAGMENT_SHADER : GL_VERTEX_SHADER);
        glShaderSource(sh, 1, &bron[i], NULL);
        glCompileShader(sh);
        glAttachShader(p, sh);
    }
    glBindAttribLocation(p, 0, a0);
    if (a1) glBindAttribLocation(p, 1, a1);
    glLinkProgram(p);
    GLint ok = 0;
    glGetProgramiv(p, GL_LINK_STATUS, &ok);
    return ok ? p : 0;
}
bool tekenen_begin(void) {
    s_prog3d = maak_prog(
        "attribute vec3 aPos; attribute vec4 aCol; uniform mat4 uMVP; uniform vec2 uVer; uniform vec3 uLicht;"
        "varying vec3 vCol; varying float vMist;"
        "void main(){ vec4 p = uMVP * vec4(aPos, 1.0); gl_Position = p; vCol = aCol.rgb * uLicht;"
        "vMist = (p.w - uVer.x) / (uVer.y - uVer.x); }",
        "precision mediump float; varying vec3 vCol; varying float vMist; uniform vec3 uMist;"
        "void main(){ gl_FragColor = vec4(mix(vCol, uMist, clamp(vMist, 0.0, 1.0)), 1.0); }", "aPos", "aCol");
    s_prog2d = maak_prog(
        "attribute vec2 aPos; attribute vec4 aCol; uniform vec2 uScherm; uniform vec4 uPlek; varying vec4 vCol;"
        "void main(){ vec2 p = (aPos * uPlek.zw + uPlek.xy) / uScherm * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vCol = aCol; }",
        "precision mediump float; varying vec4 vCol; void main(){ gl_FragColor = vCol; }", "aPos", "aCol");
    s_progbeeld = maak_prog(
        "attribute vec2 aPos; uniform vec2 uDeel; varying vec2 vPlek;"
        "void main(){ gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); vPlek = aPos * uDeel; }",
        "precision mediump float; varying highp vec2 vPlek; uniform sampler2D uBeeld; void main(){ gl_FragColor = texture2D(uBeeld, vPlek); }", "aPos", NULL);
    if (!s_prog3d || !s_prog2d) return false;
    s_uMVP = glGetUniformLocation(s_prog3d, "uMVP");
    s_uMist = glGetUniformLocation(s_prog3d, "uMist");
    s_uVer = glGetUniformLocation(s_prog3d, "uVer");
    s_uLicht = glGetUniformLocation(s_prog3d, "uLicht");
    s_uScherm = glGetUniformLocation(s_prog2d, "uScherm");
    s_uPlek = glGetUniformLocation(s_prog2d, "uPlek");

    glGenBuffers(RONDES, s_vbo_dyn);
    glGenBuffers(RONDES, s_vbo_ui);
    for (int i = 0; i < RONDES; i++) {
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn[i]);
        glBufferData(GL_ARRAY_BUFFER, sizeof(s_dyn), NULL, GL_STREAM_DRAW);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_ui[i]);
        glBufferData(GL_ARRAY_BUFFER, sizeof(s_ui), NULL, GL_STREAM_DRAW);
    }
    // gras, ver genoeg om altijd in de mist op te houden
    Vtx g[6];
    Bak bg = {g, 0, 6};
    plat(&bg, -2800, -3600, 2800, 3600, 0.0f, 0.25f, 0.45f, 0.21f);
    glGenBuffers(1, &s_vbo_grond);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_grond);
    glBufferData(GL_ARRAY_BUFFER, sizeof(g), g, GL_STATIC_DRAW);

    // Lukt dit niet, dan wordt er altijd in volle grootte getekend.
    if (s_progbeeld) {
        static const float HEEL[12] = {0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1};
        s_uDeel = glGetUniformLocation(s_progbeeld, "uDeel");
        glGenBuffers(1, &s_vbo_beeld);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_beeld);
        glBufferData(GL_ARRAY_BUFFER, sizeof(HEEL), HEEL, GL_STATIC_DRAW);
        glGenTextures(1, &s_beeld);
        glBindTexture(GL_TEXTURE_2D, s_beeld);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, VOL_B, VOL_H, 0, GL_RGBA, GL_UNSIGNED_BYTE, NULL);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
        glGenFramebuffers(1, &s_fbo);
        glBindFramebuffer(GL_FRAMEBUFFER, s_fbo);
        glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, s_beeld, 0);
        glGenRenderbuffers(1, &s_diepte);
        glBindRenderbuffer(GL_RENDERBUFFER, s_diepte);
        // 24 bits diepte is in ES 2 een toevoeging; anders maar 16
        static const GLenum DIEP[2] = {0x81A6, GL_DEPTH_COMPONENT16};
        for (int i = 0; i < 2 && !s_fbo_goed; i++) {
            glRenderbufferStorage(GL_RENDERBUFFER, DIEP[i], VOL_B, VOL_H);
            glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, s_diepte);
            s_fbo_goed = glCheckFramebufferStatus(GL_FRAMEBUFFER) == GL_FRAMEBUFFER_COMPLETE;
        }
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
        while (glGetError()) {}
    }
    return true;
}
void tekenen_maat(int b, int h, int onder) { s_b = b; s_h = h; s_y = onder; }

// ---- de stad omzetten naar één vast blok ----
static int vak_van(float x, float z) {
    const int ix = (int)clampf(floorf(x / VAK_M) + VAK_X / 2, 0, VAK_X - 1), iz = (int)clampf(floorf(z / VAK_M) + VAK_Z / 2, 0, VAK_Z - 1);
    return iz * VAK_X + ix;
}
static const int PER[LAGEN] = {6, 6, 30, 48};
static uint32_t aantal(const Wereld* w, int laag) { return laag == 0 ? w->n_waters : laag == 1 ? w->n_roads : laag == 2 ? w->n_bldgs : w->n_trees; }
static int vak_ding(const Wereld* w, int laag, uint32_t i) {
    if (laag == 0) return vak_van((w->waters[i].x0 + w->waters[i].x1) * 0.5f, (w->waters[i].z0 + w->waters[i].z1) * 0.5f);
    if (laag == 1) return vak_van((w->roads[i].x0 + w->roads[i].x1) * 0.5f, (w->roads[i].z0 + w->roads[i].z1) * 0.5f);
    if (laag == 2) return vak_van(w->bldgs[i].x, w->bldgs[i].z);
    return vak_van(w->trees[i].x, w->trees[i].z);
}
static void zet_ding(Bak* b, const Wereld* w, int laag, uint32_t i) {
    if (laag == 0) {
        const WldWater q = w->waters[i];
        plat(b, q.x0, q.z0, q.x1, q.z1, 0.0f, 0.10f, 0.36f, 0.58f);
    } else if (laag == 1) {
        const WldRoad s = w->roads[i];
        const float dx = s.x1 - s.x0, dz = s.z1 - s.z0, len = fmaxf(sqrtf(dx * dx + dz * dz), 0.01f), h = s.w * 0.5f;
        // iets door laten lopen, dan zit er in een bocht geen hap uit het wegdek
        const float ex = dx / len * h * 0.35f, ez = dz / len * h * 0.35f, nx = -dz / len * h, nz = dx / len * h;
        const float x0 = s.x0 - ex, z0 = s.z0 - ez, x1 = s.x1 + ex, z1 = s.z1 + ez;
        vlak4(b, (float[]){x0 - nx, 0, z0 - nz}, (float[]){x0 + nx, 0, z0 + nz}, (float[]){x1 + nx, 0, z1 + nz}, (float[]){x1 - nx, 0, z1 - nz}, s.r, s.g, s.b);
    } else if (laag == 2) {
        const WldBldg q = w->bldgs[i];
        blok_dak(b, q.x, q.h * 0.5f, q.z, q.w * 0.5f, q.h * 0.5f, q.d * 0.5f, 0.0f, q.r, q.g, q.b, 0.30f, 0.30f, 0.33f);
    } else {
        const float x = w->trees[i].x, z = w->trees[i].z, t = 0.85f + 0.05f * (float)(i % 7), m = 0.85f + 0.06f * (float)(i % 5);
        // de stam heeft geen dak nodig, dus alleen vier zijden
        static const float SX[5] = {-0.35f, 0.35f, 0.35f, -0.35f, -0.35f}, SZ[5] = {0.35f, 0.35f, -0.35f, -0.35f, 0.35f};
        for (int k = 0; k < 4; k++)
            vlak4(b, (float[]){x + SX[k], 0, z + SZ[k]}, (float[]){x + SX[k + 1], 0, z + SZ[k + 1]}, (float[]){x + SX[k + 1], 3.2f, z + SZ[k + 1]}, (float[]){x + SX[k], 3.2f, z + SZ[k]}, 0.36f, 0.24f, 0.14f);
        kroon(b, x, 4.2f * m, z, 2.6f * m, 4.0f * m, t);
    }
}
bool tekenen_wereld(const Wereld* w) {
    memset(s_stuk, 0, sizeof(s_stuk));
    int totaal = 0;
    for (int l = 0; l < LAGEN; l++) {
        for (uint32_t i = 0; i < aantal(w, l); i++) s_stuk[l][vak_ding(w, l, i)].n += PER[l];
        for (int v = 0; v < VAKKEN; v++) { s_stuk[l][v].van = totaal; totaal += s_stuk[l][v].n; s_stuk[l][v].n = 0; }
    }
    Vtx* alles = malloc((size_t)(totaal ? totaal : 1) * sizeof(Vtx));
    if (!alles) { memset(s_stuk, 0, sizeof(s_stuk)); return false; }
    for (int l = 0; l < LAGEN; l++) for (uint32_t i = 0; i < aantal(w, l); i++) {
        const int v = vak_ding(w, l, i);
        Bak b = {alles + s_stuk[l][v].van + s_stuk[l][v].n, 0, PER[l]};
        zet_ding(&b, w, l, i);
        s_stuk[l][v].n += b.n;
    }
    // hoe ver de dingen van een vak echt reiken
    for (int v = 0; v < VAKKEN; v++) {
        s_doos[v].x0 = s_doos[v].z0 = 1e9f; s_doos[v].x1 = s_doos[v].z1 = -1e9f;
        for (int l = 0; l < LAGEN; l++) for (int i = 0; i < s_stuk[l][v].n; i++) {
            const Vtx* p = &alles[s_stuk[l][v].van + i];
            s_doos[v].x0 = fminf(s_doos[v].x0, p->x); s_doos[v].x1 = fmaxf(s_doos[v].x1, p->x);
            s_doos[v].z0 = fminf(s_doos[v].z0, p->z); s_doos[v].z1 = fmaxf(s_doos[v].z1, p->z);
        }
    }
    if (s_vbo_stad) glDeleteBuffers(1, &s_vbo_stad);
    glGenBuffers(1, &s_vbo_stad);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_stad);
    glBufferData(GL_ARRAY_BUFFER, (GLsizeiptr)((size_t)totaal * sizeof(Vtx)), alles, GL_STATIC_DRAW);
    free(alles);
    return true;
}
// De baan van de race: een donker wegdek met witte randen, en rood-witte randen waar je moet remmen.
void tekenen_route(void) {
    const Route* r = &g_route;
    if (s_vbo_route) glDeleteBuffers(1, &s_vbo_route);
    s_vbo_route = 0;
    s_route_n = s_route_plat = 0;
    if (r->n < 4) return;
    const int max = r->n * 18 + 24 * 6 + 60 * 30;
    Vtx* v = malloc((size_t)max * sizeof(Vtx));
    if (!v) return;
    Bak b = {v, 0, max};
    static float rx[ROUTE_MAX], rz[ROUTE_MAX];
    for (int i = 0; i < r->n; i++) {
        const P2 a = r->p[(i + r->n - 1) % r->n], c = r->p[(i + 1) % r->n];
        const float dx = c.x - a.x, dz = c.z - a.z, l = fmaxf(sqrtf(dx * dx + dz * dz), 0.01f);
        rx[i] = -dz / l; rz[i] = dx / l;  // rechts van de rijrichting
    }
    #define OP(i, d) (float[]){r->p[i].x + rx[i] * (d), 0.0f, r->p[i].z + rz[i] * (d)}
    for (int i = 0; i < r->n; i++) {
        const int j = (i + 1) % r->n;
        const float a = r->half[i], c = r->half[j];
        const bool bocht = r->vaart[i] < g_sg.rijden.top * 0.8f, rood = bocht && (i & 1);
        const float d = bocht ? 0.75f : 0.25f;
        vlak4(&b, OP(i, -a), OP(i, a), OP(j, c), OP(j, -c), 0.20f, 0.21f, 0.24f);
        vlak4(&b, OP(i, a - d), OP(i, a), OP(j, c), OP(j, c - d), 0.93f, rood ? 0.16f : 0.93f, rood ? 0.14f : 0.93f);
        vlak4(&b, OP(i, -a), OP(i, d - a), OP(j, d - c), OP(j, -c), 0.93f, rood ? 0.16f : 0.93f, rood ? 0.14f : 0.93f);
    }
    // startstreep van zwarte en witte blokken, vlak voor het eerste punt
    for (int k = 0; k < 24; k++) {
        const float b8 = r->half[0] * 2.0f / 12.0f, x = -r->half[0] + (k % 12) * b8, y = (k / 12) * 0.8f, w = (k % 12 + k / 12) % 2 ? 0.95f : 0.05f;
        const float fx = rz[0], fz = -rx[0], px = r->p[0].x + fx * y, pz = r->p[0].z + fz * y;
        #define ST(d, e) (float[]){px + rx[0] * (d) + fx * (e), 0.0f, pz + rz[0] * (d) + fz * (e)}
        vlak4(&b, ST(x, 0), ST(x + b8, 0), ST(x + b8, 0.8f), ST(x, 0.8f), w, w, w);
        #undef ST
    }
    #undef OP
    s_route_plat = b.n;
    // boog over de start
    const float s0 = r->half[0] + 0.8f, draai = atan2f(-rz[0], rx[0]);
    for (int k = -1; k <= 1; k += 2) blok(&b, r->p[0].x + rx[0] * s0 * k, 3.6f, r->p[0].z + rz[0] * s0 * k, 0.3f, 3.6f, 0.3f, draai, 0.95f, 0.72f, 0.11f);
    blok(&b, r->p[0].x, 7.4f, r->p[0].z, s0 + 0.3f, 0.6f, 0.3f, draai, 0.95f, 0.95f, 0.95f);
    // gele borden aan de buitenkant van scherpe bochten
    int vorig = -100;
    for (int i = 0; i < r->n && b.n < max - 120; i++) {
        const int q = (i + 4) % r->n;
        const float bocht = ang_diff(atan2f(rx[i], rz[i]), atan2f(rx[q], rz[q]));
        if (fabsf(bocht) < 0.6f || i - vorig < 6) continue;
        vorig = i;
        const float kant = (bocht > 0.0f ? 1.0f : -1.0f) * (r->half[q] + 1.0f);
        float x = r->p[q].x + rx[q] * kant, z = r->p[q].z + rz[q] * kant;
        if (gebouw_ruimte(x, z, 1.0f) < 0.8f) continue;
        blok(&b, x, 1.1f, z, 1.3f, 0.45f, 0.12f, atan2f(-rz[q], rx[q]), 0.96f, 0.73f, 0.11f);
        blok(&b, x, 0.35f, z, 0.12f, 0.35f, 0.12f, 0.0f, 0.2f, 0.2f, 0.2f);
    }
    s_route_n = b.n;
    glGenBuffers(1, &s_vbo_route);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_route);
    glBufferData(GL_ARRAY_BUFFER, (GLsizeiptr)((size_t)b.n * sizeof(Vtx)), v, GL_STATIC_DRAW);
    free(v);
}

// ---- wat beweegt ----
static const float KART_COLS[MAX_KARTS][3] = {
    {0.92f, 0.14f, 0.14f}, {0.16f, 0.44f, 0.96f}, {0.14f, 0.80f, 0.28f}, {0.96f, 0.80f, 0.10f},
    {0.94f, 0.42f, 0.08f}, {0.68f, 0.22f, 0.90f}, {0.10f, 0.78f, 0.82f}, {0.93f, 0.93f, 0.95f},
};
// Wie er achter het stuur zit als de kabouters aan staan: een hoofd met een baard en een puntmuts
static void kabouter(Bak* b, float x, float y, float z, float h, float sc) {
    const float* m = g_uiterlijk.muts_k;
    const float fx = sinf(h), fz = cosf(h);
    blok(b, x, y + 0.24f * sc, z, 0.30f * sc, 0.26f * sc, 0.28f * sc, h, 0.90f, 0.68f, 0.52f);
    blok(b, x + fx * 0.26f * sc, y + 0.12f * sc, z + fz * 0.26f * sc, 0.24f * sc, 0.18f * sc, 0.08f * sc, h, 0.94f, 0.94f, 0.92f);
    blok(b, x, y + 0.54f * sc, z, 0.40f * sc, 0.06f * sc, 0.40f * sc, h, m[0] * 0.8f, m[1] * 0.8f, m[2] * 0.8f);
    const float top[3] = {x - fx * 0.12f * sc, y + 1.55f * sc, z - fz * 0.12f * sc};
    for (int i = 0; i < 6; i++) {
        const float a = h + i * PI_F / 3.0f, c = a + PI_F / 3.0f, l = 0.75f + 0.25f * (float)(i % 2), s = 0.34f * sc;
        const uint8_t k[4] = {kb(m[0] * l), kb(m[1] * l), kb(m[2] * l), 255};
        driehoek(b, (float[]){x + sinf(a) * s, y + 0.60f * sc, z + cosf(a) * s}, (float[]){x + sinf(c) * s, y + 0.60f * sc, z + cosf(c) * s}, top, k);
    }
}
Kleur kart_kleur(int i) { return (Kleur){KART_COLS[i][0], KART_COLS[i][1], KART_COLS[i][2], 1.0f}; }
static int maak_dyn(void) {
    Bak d = {s_dyn, 0, MAX_DYN};
    for (int i = 0; i < g_n_karts; i++) {
        const Kart* k = &g_karts[i];
        const float sc = k->shrink_t > 0.0f ? 0.55f : 1.0f, x = k->tx, z = k->tz, h = k->th;
        float r = KART_COLS[i][0], g = KART_COLS[i][1], b = KART_COLS[i][2];
        const bool agent = g_mode == MODE_POLICE && !k->is_human;
        if (k->star_t > 0.0f) { r = 0.5f + 0.5f * sinf(g_time * 12.0f); g = 0.5f + 0.5f * sinf(g_time * 12.0f + 2.1f); b = 0.5f + 0.5f * sinf(g_time * 12.0f + 4.2f); }
        else if (agent && g_uiterlijk.politie) { r = g_uiterlijk.lak[0]; g = g_uiterlijk.lak[1]; b = g_uiterlijk.lak[2]; }
        else if (agent) { r = 0.92f; g = 0.93f; b = 0.95f; }
        const bool sport = g_uiterlijk.sport && !agent;  // de politie houdt haar eigen wagen
        const float fx = sinf(h), fz = cosf(h), rx = cosf(h), rz = -sinf(h);
        // schaduw, romp, kuip, vleugel, wielen en lampen
        #define HOEK(a, c) (float[]){x + rx * (a) * sc + fx * (c) * sc, 0.05f, z + rz * (a) * sc + fz * (c) * sc}
        vlak4(&d, HOEK(-1.4f, 2.3f), HOEK(-1.4f, -2.3f), HOEK(1.4f, -2.3f), HOEK(1.4f, 2.3f), 0.09f, 0.10f, 0.11f);
        #undef HOEK
        if (sport) {
            // laag en breed: een vlakke neus, een kleine kuip naar achteren, twee strepen en een hoge vleugel op steunen
            blok(&d, x + fx * 1.10f * sc, 0.56f * sc, z + fz * 1.10f * sc, 1.18f * sc, 0.22f * sc, 1.15f * sc, h, r, g, b);
            blok(&d, x - fx * 0.95f * sc, 0.68f * sc, z - fz * 0.95f * sc, 1.24f * sc, 0.34f * sc, 1.20f * sc, h, r, g, b);
            blok(&d, x - fx * 0.45f * sc, 1.18f * sc, z - fz * 0.45f * sc, 0.80f * sc, 0.20f * sc, 0.82f * sc, h, 0.08f, 0.10f, 0.13f);
            for (int s = -1; s <= 1; s += 2) {
                blok(&d, x + (rx * s * 0.30f + fx * 1.25f) * sc, 0.79f * sc, z + (rz * s * 0.30f + fz * 1.25f) * sc, 0.14f * sc, 0.02f * sc, 0.98f * sc, h, 0.96f, 0.96f, 0.96f);
                blok(&d, x + (rx * s * 0.80f - fx * 1.95f) * sc, 1.22f * sc, z + (rz * s * 0.80f - fz * 1.95f) * sc, 0.06f * sc, 0.22f * sc, 0.12f * sc, h, 0.10f, 0.10f, 0.12f);
            }
            blok(&d, x - fx * 1.98f * sc, 1.48f * sc, z - fz * 1.98f * sc, 1.24f * sc, 0.05f * sc, 0.30f * sc, h, r * 0.85f, g * 0.85f, b * 0.85f);
        } else {
            blok(&d, x, 0.72f * sc, z, 1.15f * sc, 0.42f * sc, 2.05f * sc, h, r, g, b);
            blok(&d, x - fx * 0.25f * sc, 1.32f * sc, z - fz * 0.25f * sc, 0.85f * sc, 0.34f * sc, 0.98f * sc, h, 0.14f, 0.18f, 0.24f);
            blok(&d, x - fx * 1.85f * sc, 1.35f * sc, z - fz * 1.85f * sc, 1.18f * sc, 0.10f * sc, 0.28f * sc, h, r * 0.85f, g * 0.85f, b * 0.85f);
        }
        if (agent && g_uiterlijk.politie) blok(&d, x, 0.80f * sc, z, 1.17f * sc, 0.13f * sc, 1.70f * sc, h, g_uiterlijk.streep[0], g_uiterlijk.streep[1], g_uiterlijk.streep[2]);
        if (g_uiterlijk.plaat) blok(&d, x - fx * 2.10f * sc, 0.44f * sc, z - fz * 2.10f * sc, 0.42f * sc, 0.11f * sc, 0.06f * sc, h, g_uiterlijk.plaat_k[0], g_uiterlijk.plaat_k[1], g_uiterlijk.plaat_k[2]);
        if (g_uiterlijk.muts) kabouter(&d, x - fx * 0.55f * sc, (sport ? 1.30f : 1.60f) * sc, z - fz * 0.55f * sc, h, sc);
        for (int wx = -1; wx <= 1; wx += 2) for (int wz = -1; wz <= 1; wz += 2)
            blok(&d, x + (rx * wx * 1.12f + fx * wz * 1.28f) * sc, 0.40f * sc, z + (rz * wx * 1.12f + fz * wz * 1.28f) * sc,
                 0.26f * sc, 0.38f * sc, 0.40f * sc, h + (wz > 0 ? k->draai * 0.35f : 0.0f), 0.10f, 0.10f, 0.12f);
        blok(&d, x + fx * 2.08f * sc, 0.72f * sc, z + fz * 2.08f * sc, 0.75f * sc, 0.14f * sc, 0.08f * sc, h, 1.0f, 0.95f, 0.55f);
        blok(&d, x - fx * 2.08f * sc, 0.72f * sc, z - fz * 2.08f * sc, 0.78f * sc, 0.14f * sc, 0.08f * sc, h, 1.0f, 0.12f, 0.10f);
        if (k->drifting && k->drift_t > 0.2f) {
            const int s = k->drift_t > 1.8f ? 2 : k->drift_t > 1.1f ? 1 : 0;
            static const float V[3][3] = {{0.2f, 0.8f, 1.0f}, {1.0f, 0.5f, 0.05f}, {0.8f, 0.2f, 1.0f}};
            blok(&d, x - fx * 2.2f, 0.35f, z - fz * 2.2f, 0.65f, 0.25f, 0.45f, g_time * 10.0f, V[s][0], V[s][1], V[s][2]);
        }
        if (agent) {
            const bool blauw = ((int)(g_time * 8.0f) + i) & 1;
            blok(&d, x, 1.82f, z, 0.65f, 0.14f, 0.22f, h, blauw ? 0.1f : 0.95f, blauw ? 0.35f : 0.15f, blauw ? 1.0f : 0.1f);
        }
    }
    for (int i = 0; i < g_n_boxes; i++) if (g_boxes[i].resp <= 0.0f)
        blok(&d, g_boxes[i].x, 1.5f + sinf(g_time * 3.2f + i) * 0.2f, g_boxes[i].z, 0.8f, 0.8f, 0.8f, g_time * 2.4f + i, 1.0f, 0.82f, 0.12f);
    for (int i = 0; i < g_haz_n; i++) blok(&d, g_haz[i].x, 0.65f, g_haz[i].z, 0.6f, 0.65f, 0.6f, g_time, 0.98f, 0.88f, 0.08f);
    for (int i = 0; i < g_proj_n; i++) {
        const bool rood = g_proj[i].kind == ITEM_ROOD;
        blok(&d, g_proj[i].x, 0.7f, g_proj[i].z, 0.75f, 0.45f, 0.75f, g_time * 8.0f, rood ? 0.95f : 0.15f, rood ? 0.15f : 0.88f, rood ? 0.15f : 0.25f);
    }
    return d.n;
}

// ---- een beeld ----
static void bind3d(GLuint vbo) {
    glBindBuffer(GL_ARRAY_BUFFER, vbo);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(Vtx), (void*)0);
    glVertexAttribPointer(1, 4, GL_UNSIGNED_BYTE, GL_TRUE, sizeof(Vtx), (void*)offsetof(Vtx, k));
}
static void teken(int van, int n) { if (n > 0) { glDrawArrays(GL_TRIANGLES, van, n); s_opdrachten++; s_punten += n; } }
// Welke vakken zie je? Kijkt van boven: niet verder dan het zicht, en niet links, rechts of achter het beeld.
static int kies_vakken(float ex, float ez, float kx, float kz, float tan_half, float zicht, bool zie[VAKKEN]) {
    const float l = fmaxf(sqrtf(kx * kx + kz * kz), 1e-4f), fx = kx / l, fz = kz / l, rx = -fz, rz = fx;
    const float n = 1.0f / sqrtf(1.0f + tan_half * tan_half), c = tan_half * n;
    int aan = 0;
    for (int v = 0; v < VAKKEN; v++) {
        zie[v] = false;
        if (s_doos[v].x0 > s_doos[v].x1) continue;
        const float dx = fmaxf(fmaxf(s_doos[v].x0 - ex, ex - s_doos[v].x1), 0.0f), dz = fmaxf(fmaxf(s_doos[v].z0 - ez, ez - s_doos[v].z1), 0.0f);
        if (dx * dx + dz * dz > zicht * zicht) continue;
        float voor = -1e9f, links = -1e9f, rechts = -1e9f;
        for (int i = 0; i < 4; i++) {
            const float px = (i & 1 ? s_doos[v].x1 : s_doos[v].x0) - ex, pz = (i & 2 ? s_doos[v].z1 : s_doos[v].z0) - ez;
            const float d = px * fx + pz * fz, z = px * rx + pz * rz;
            voor = fmaxf(voor, d); links = fmaxf(links, d * c + z * n); rechts = fmaxf(rechts, d * c - z * n);
        }
        // een paar meter extra: hoge dingen dichtbij steken schuin het beeld in
        if (voor > -4.0f && links > -8.0f && rechts > -8.0f) { zie[v] = true; aan++; }
    }
    return aan;
}
static void teken_laag(int l, const bool zie[VAKKEN]) {
    int van = 0, n = 0;
    for (int v = 0; v < VAKKEN; v++) {
        if (!zie[v] || !s_stuk[l][v].n) continue;
        if (n && s_stuk[l][v].van == van + n) { n += s_stuk[l][v].n; continue; }
        teken(van, n);
        van = s_stuk[l][v].van; n = s_stuk[l][v].n;
    }
    teken(van, n);
}
// Vak van speler v op het scherm: x, y, breed en hoog in beeldpunten van SCREEN_W bij SCREEN_H, y vanaf boven.
void beeld_vak(int v, float uit[4]) {
    const float b = SCREEN_W, h = SCREEN_H;
    const bool half_h = g_players > 1, half_b = g_players > 2;
    uit[0] = half_b && v % 2 ? b * 0.5f : 0.0f;
    uit[1] = (half_b ? v / 2 : v) && half_h ? h * 0.5f : 0.0f;
    uit[2] = half_b ? b * 0.5f : b;
    uit[3] = half_h ? h * 0.5f : h;
}
void tekenen_spel(void) {
    s_opdrachten = s_punten = 0;
    s_ui_n = 0; s_snee_n = 0;
    s_ronde = (s_ronde + 1) % RONDES;
    const int nd = maak_dyn();
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_dyn[s_ronde]);
    glBufferSubData(GL_ARRAY_BUFFER, 0, (GLsizeiptr)((size_t)nd * sizeof(Vtx)), s_dyn);

    static const float LUCHT[THEMA_AANTAL][3] = {{0.44f, 0.66f, 0.90f}, {0.78f, 0.50f, 0.36f}, {0.05f, 0.07f, 0.17f}};
    static const float LICHT[THEMA_AANTAL][3] = {{1, 1, 1}, {1.0f, 0.82f, 0.72f}, {0.42f, 0.46f, 0.66f}};
    const float *mist = LUCHT[g_thema], *licht = LICHT[g_thema];

    const float schaal = s_fbo_goed ? kwaliteit_schaal() : 1.0f, zicht = kwaliteit_zicht();
    const bool klein = schaal < 0.99f;
    const int bb = klein ? (int)(s_b * schaal) & ~1 : s_b, bh = klein ? (int)(s_h * schaal) & ~1 : s_h;
    glBindFramebuffer(GL_FRAMEBUFFER, klein ? s_fbo : 0);
    glDisable(GL_BLEND);
    glEnable(GL_SCISSOR_TEST);
    glDepthMask(GL_TRUE);
    const int by = klein ? 0 : s_y;
    glViewport(0, by, bb, bh); glScissor(0, by, bb, bh);
    glClearColor(mist[0], mist[1], mist[2], 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    glEnable(GL_CULL_FACE); glCullFace(GL_BACK);
    glEnableVertexAttribArray(0); glEnableVertexAttribArray(1);
    glUseProgram(s_prog3d);
    glUniform3f(s_uMist, mist[0], mist[1], mist[2]);
    glUniform2f(s_uVer, zicht * 0.35f, zicht);

    for (int v = 0; v < g_players; v++) {
        const Kart* k = &g_karts[v];
        float vak[4];
        beeld_vak(v, vak);
        const float sx = (float)bb / SCREEN_W, sy = (float)bh / SCREEN_H;
        const int x = (int)(vak[0] * sx), y = by + (int)((SCREEN_H - vak[1] - vak[3]) * sy), b = (int)(vak[2] * sx), h = (int)(vak[3] * sy);
        glViewport(x, y, b, h); glScissor(x, y, b, h);
        const float fov = g_players == 2 ? 46.0f : 62.0f, vorm = vak[2] / vak[3];
        // rechterstick: de camera draait om de kart heen
        const float d = k->kijk * 2.4f, co = cosf(d), si = sinf(d), ox = k->tcx - k->tx, oz = k->tcz - k->tz;
        const float ex = k->tx + ox * co + oz * si, ez = k->tz - ox * si + oz * co;
        const float mx = k->tx + sinf(k->th) * 8.0f * (co > 0.0f ? co : 0.0f), mz = k->tz + cosf(k->th) * 8.0f * (co > 0.0f ? co : 0.0f);
        const Mat4 proj = mat_persp(fov, vorm, 0.5f, zicht + 20.0f), kijk = mat_look(ex, k->cam_y, ez, mx, 1.4f, mz), mvp = mat_mul(&proj, &kijk);
        glUniformMatrix4fv(s_uMVP, 1, GL_FALSE, mvp.m);
        static bool zie[VAKKEN];
        kies_vakken(ex, ez, mx - ex, mz - ez, tanf(fov * PI_F / 360.0f) * vorm, zicht, zie);

        // eerst alles wat plat ligt, op volgorde en zonder dieptetest
        glUniform3f(s_uLicht, licht[0], licht[1], licht[2]);
        glDisable(GL_DEPTH_TEST);
        bind3d(s_vbo_grond);
        teken(0, 6);
        bind3d(s_vbo_stad);
        teken_laag(0, zie);
        teken_laag(1, zie);
        if (s_route_plat) { glUniform3f(s_uLicht, 1, 1, 1); bind3d(s_vbo_route); teken(0, s_route_plat); }
        glEnable(GL_DEPTH_TEST);
        glUniform3f(s_uLicht, 1, 1, 1);
        // de karts eerst: wat erachter ligt hoeft dan niet meer ingekleurd te worden
        bind3d(s_vbo_dyn[s_ronde]);
        teken(0, nd);
        if (s_route_n > s_route_plat) { bind3d(s_vbo_route); teken(s_route_plat, s_route_n - s_route_plat); }
        glUniform3f(s_uLicht, licht[0], licht[1], licht[2]);
        bind3d(s_vbo_stad);
        teken_laag(2, zie);
        teken_laag(3, zie);
    }
    if (klein) {
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
        glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE);
        glViewport(0, s_y, s_b, s_h);
        glUseProgram(s_progbeeld);
        glUniform2f(s_uDeel, (float)bb / VOL_B, (float)bh / VOL_H);
        glBindTexture(GL_TEXTURE_2D, s_beeld);
        glDisableVertexAttribArray(1);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_beeld);
        glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 8, (void*)0);
        teken(0, 6);
    }
}
void tekenen_leeg(Kleur k) {
    s_opdrachten = s_punten = 0;
    s_ronde = (s_ronde + 1) % RONDES;
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glDisable(GL_SCISSOR_TEST);
    glDepthMask(GL_TRUE);
    glViewport(0, s_y, s_b, s_h);
    glClearColor(k.r, k.g, k.b, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    s_ui_n = 0; s_snee_n = 0;
}
static void bind2d(GLuint vbo) {
    glBindBuffer(GL_ARRAY_BUFFER, vbo);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)0);
    glVertexAttribPointer(1, 4, GL_UNSIGNED_BYTE, GL_TRUE, sizeof(UIVtx), (void*)offsetof(UIVtx, k));
}
void tekenen_klaar(void) {
    glDisable(GL_SCISSOR_TEST); glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE);
    glViewport(0, s_y, s_b, s_h);
    glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glEnableVertexAttribArray(0); glEnableVertexAttribArray(1);
    glUseProgram(s_prog2d);
    glUniform2f(s_uScherm, (float)SCREEN_W, (float)SCREEN_H);
    glUniform4f(s_uPlek, 0, 0, 1, 1);
    bind2d(s_vbo_ui[s_ronde]);
    glBufferSubData(GL_ARRAY_BUFFER, 0, (GLsizeiptr)((size_t)s_ui_n * sizeof(UIVtx)), s_ui);
    int van = 0;
    for (int i = 0; i < s_snee_n; i++) {
        const Snee* s = &s_snee[i];
        teken(van, s->voor - van);
        van = s->voor;
        const float px = (float)s_b / SCREEN_W, py = (float)s_h / SCREEN_H;
        glEnable(GL_SCISSOR_TEST);
        glScissor((int)(s->x * px), s_y + (int)((SCREEN_H - s->y - s->h) * py), (int)(s->b * px), (int)(s->h * py));
        glUniform4f(s_uPlek, s->x + s->b * 0.5f - s->mx * s->schaal, s->y + s->h * 0.5f - s->mz * s->schaal, s->schaal, s->schaal);
        bind2d(s_plaat[s->kaart].vbo);
        teken(0, s_plaat[s->kaart].n);
        glDisable(GL_SCISSOR_TEST);
        glUniform4f(s_uPlek, 0, 0, 1, 1);
        bind2d(s_vbo_ui[s_ronde]);
    }
    teken(van, s_ui_n - van);
    glDisable(GL_BLEND);
}
void tekenen_wacht(void) { glFinish(); }
void tekenen_telling(int* opdrachten, int* punten) { *opdrachten = s_opdrachten; *punten = s_punten; }
