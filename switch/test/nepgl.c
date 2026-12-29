// Een tekenaar in gewone C die doet wat tekenen.c van OpenGL ES vraagt: driehoeken met dieptetest, achterkanten
// weglaten, mist en doorzichtigheid. Traag, maar genoeg om de schermen op een computer te bekijken.
// De GLSL zelf wordt hier niet uitgevoerd; programma 1 is de wereld en programma 2 het platte werk.
#include <GLES2/gl2.h>
#include <math.h>
#include <stdio.h>
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>

#define B 1920
#define H 1080
#define BUFS 64
// vlak 0 is het scherm, vlak 1 het beeld waar de wereld kleiner in getekend kan worden
static float s_kleuren[2][H][B][3], s_diepten[2][H][B], s_leeg[3], s_mvp[16], s_mist[3], s_licht[3], s_van, s_tot, s_scherm[2], s_plek[4], s_deel[2];
static float (*s_kleur)[B][3] = s_kleuren[0], (*s_diep)[B] = s_diepten[0];
bool g_verf = true;               // uit: alleen tellen, niets inkleuren; dat scheelt bijna alle tijd
long g_opdrachten = 0, g_punten = 0, g_bytes = 0;
static struct { char* p; size_t n; } s_buf[BUFS];
static struct { GLuint buf; size_t o, stap; int n; bool bytes; } s_attr[2];
static GLuint s_bind, s_prog;
static GLint s_v[4], s_s[4];
static int s_cull, s_dt, s_blend, s_sc, s_dm = 1;
long g_driehoeken = 0, g_te_veel = 0;

static int* vlag(GLenum w) { return w == GL_CULL_FACE ? &s_cull : w == GL_DEPTH_TEST ? &s_dt : w == GL_BLEND ? &s_blend : &s_sc; }
GLuint glCreateShader(GLenum t) { return t; }
void glShaderSource(GLuint s, GLsizei n, const GLchar* const* b, const GLint* l) { (void)s; (void)n; (void)b; (void)l; }
void glCompileShader(GLuint s) { (void)s; }
GLuint glCreateProgram(void) { static GLuint n = 0; return ++n; }
void glAttachShader(GLuint p, GLuint s) { (void)p; (void)s; }
void glBindAttribLocation(GLuint p, GLuint i, const GLchar* n) { (void)p; (void)i; (void)n; }
void glLinkProgram(GLuint p) { (void)p; }
void glGetProgramiv(GLuint p, GLenum w, GLint* uit) { (void)p; (void)w; *uit = 1; }
enum { U_MVP, U_MIST, U_VER, U_LICHT, U_SCHERM, U_PLEK, U_DEEL, U_AANTAL };
GLint glGetUniformLocation(GLuint p, const GLchar* n) {
    static const char* const NAAM[U_AANTAL] = {"uMVP", "uMist", "uVer", "uLicht", "uScherm", "uPlek", "uDeel"};
    (void)p;
    for (int i = 0; i < U_AANTAL; i++) if (!strcmp(n, NAAM[i])) return i;
    return -1;
}
void glUseProgram(GLuint p) { s_prog = p; }
void glUniform2f(GLint l, GLfloat a, GLfloat b) { float* u = l == U_SCHERM ? s_scherm : s_deel; if (l == U_VER) { s_van = a; s_tot = b; } else { u[0] = a; u[1] = b; } }
void glUniform3f(GLint l, GLfloat a, GLfloat b, GLfloat c) { float* u = l == U_MIST ? s_mist : s_licht; u[0] = a; u[1] = b; u[2] = c; }
void glUniform4f(GLint l, GLfloat a, GLfloat b, GLfloat c, GLfloat d) { (void)l; s_plek[0] = a; s_plek[1] = b; s_plek[2] = c; s_plek[3] = d; }
void glDisableVertexAttribArray(GLuint i) { (void)i; }
void glDepthMask(GLboolean b) { s_dm = b; }
void glFinish(void) {}
GLenum glGetError(void) { return 0; }
void glGenTextures(GLsizei n, GLuint* t) { while (n--) t[n] = 1; }
void glBindTexture(GLenum d, GLuint t) { (void)d; (void)t; }
void glTexImage2D(GLenum d, GLint l, GLint f, GLsizei b, GLsizei h, GLint r, GLenum g, GLenum t, const void* p) { (void)d; (void)l; (void)f; (void)b; (void)h; (void)r; (void)g; (void)t; (void)p; }
void glTexParameteri(GLenum d, GLenum w, GLint v) { (void)d; (void)w; (void)v; }
void glGenFramebuffers(GLsizei n, GLuint* f) { while (n--) f[n] = 1; }
void glBindFramebuffer(GLenum d, GLuint f) { (void)d; s_kleur = s_kleuren[f]; s_diep = s_diepten[f]; }
void glFramebufferTexture2D(GLenum d, GLenum a, GLenum t, GLuint b, GLint l) { (void)d; (void)a; (void)t; (void)b; (void)l; }
void glGenRenderbuffers(GLsizei n, GLuint* r) { while (n--) r[n] = 1; }
void glBindRenderbuffer(GLenum d, GLuint r) { (void)d; (void)r; }
void glRenderbufferStorage(GLenum d, GLenum f, GLsizei b, GLsizei h) { (void)d; (void)f; (void)b; (void)h; }
void glFramebufferRenderbuffer(GLenum d, GLenum a, GLenum s, GLuint r) { (void)d; (void)a; (void)s; (void)r; }
GLenum glCheckFramebufferStatus(GLenum d) { (void)d; return GL_FRAMEBUFFER_COMPLETE; }
void glUniformMatrix4fv(GLint l, GLsizei n, GLboolean t, const GLfloat* m) { (void)l; (void)n; (void)t; memcpy(s_mvp, m, sizeof(s_mvp)); }
// waar een punt van de wereld op het scherm komt: -1 is de linkerrand, 1 de rechter
float scherm_x(const float m[16], float x, float y, float z) {
    return (m[0] * x + m[4] * y + m[8] * z + m[12]) / (m[3] * x + m[7] * y + m[11] * z + m[15]);
}
void scherm_mvp(float uit[16]) { memcpy(uit, s_mvp, sizeof(s_mvp)); }
void glGenBuffers(GLsizei n, GLuint* b) {
    static GLuint volgende = 1;
    for (int i = 0; i < n; i++) {
        GLuint k = 1;
        while (k < volgende && s_buf[k].n != (size_t)-1) k++;
        if (k == volgende) volgende++;
        if (k >= BUFS) { fprintf(stderr, "te veel buffers\n"); exit(1); }
        s_buf[k].p = NULL; s_buf[k].n = 0; b[i] = k;
    }
}
void glDeleteBuffers(GLsizei n, const GLuint* b) { for (int i = 0; i < n; i++) { free(s_buf[b[i]].p); s_buf[b[i]].p = NULL; s_buf[b[i]].n = (size_t)-1; } }
void glBindBuffer(GLenum d, GLuint b) { (void)d; s_bind = b; }
void glBufferData(GLenum d, GLsizeiptr n, const void* p, GLenum g) {
    (void)d; (void)g;
    free(s_buf[s_bind].p);
    s_buf[s_bind].p = calloc(1, (size_t)n + 1); s_buf[s_bind].n = (size_t)n;
    if (p) memcpy(s_buf[s_bind].p, p, (size_t)n);
}
void glBufferSubData(GLenum d, GLintptr o, GLsizeiptr n, const void* p) {
    (void)d;
    if ((size_t)(o + n) > s_buf[s_bind].n) { g_te_veel++; return; }
    g_bytes += n;
    memcpy(s_buf[s_bind].p + o, p, (size_t)n);
}
void glEnableVertexAttribArray(GLuint i) { (void)i; }
void glVertexAttribPointer(GLuint i, GLint n, GLenum t, GLboolean g, GLsizei stap, const void* o) {
    (void)g;
    s_attr[i].bytes = t == GL_UNSIGNED_BYTE;
    s_attr[i].buf = s_bind; s_attr[i].o = (size_t)o; s_attr[i].stap = (size_t)stap; s_attr[i].n = n;
}
void glEnable(GLenum w) { *vlag(w) = 1; }
void glDisable(GLenum w) { *vlag(w) = 0; }
void glCullFace(GLenum w) { (void)w; }
void glBlendFunc(GLenum a, GLenum b) { (void)a; (void)b; }
void glViewport(GLint x, GLint y, GLsizei b, GLsizei h) { s_v[0] = x; s_v[1] = y; s_v[2] = b; s_v[3] = h; }
void glScissor(GLint x, GLint y, GLsizei b, GLsizei h) { s_s[0] = x; s_s[1] = y; s_s[2] = b; s_s[3] = h; }
void glClearColor(GLfloat r, GLfloat g, GLfloat b, GLfloat a) { (void)a; s_leeg[0] = r; s_leeg[1] = g; s_leeg[2] = b; }
void glClear(GLbitfield w) {
    if (!g_verf) return;
    for (int y = 0; y < H; y++) for (int x = 0; x < B; x++) {
        if (s_sc && (x < s_s[0] || x >= s_s[0] + s_s[2] || y < s_s[1] || y >= s_s[1] + s_s[3])) continue;
        if (w & GL_COLOR_BUFFER_BIT) memcpy(s_kleur[y][x], s_leeg, sizeof(s_leeg));
        if (w & GL_DEPTH_BUFFER_BIT) s_diep[y][x] = 1.0f;
    }
}
typedef struct { float p[4], k[4]; } Punt;
static void vul(const Punt* a, const Punt* b, const Punt* c) {
    const Punt* t[3] = {a, b, c};
    float x[3], y[3], z[3], iw[3];
    for (int i = 0; i < 3; i++) {
        iw[i] = 1.0f / t[i]->p[3];
        x[i] = s_v[0] + (t[i]->p[0] * iw[i] * 0.5f + 0.5f) * s_v[2];
        y[i] = s_v[1] + (t[i]->p[1] * iw[i] * 0.5f + 0.5f) * s_v[3];
        z[i] = t[i]->p[2] * iw[i] * 0.5f + 0.5f;
    }
    const float opp = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
    if (opp == 0.0f || (s_cull && opp < 0.0f)) return;
    g_driehoeken++;
    int x0 = (int)floorf(fminf(x[0], fminf(x[1], x[2]))), x1 = (int)ceilf(fmaxf(x[0], fmaxf(x[1], x[2])));
    int y0 = (int)floorf(fminf(y[0], fminf(y[1], y[2]))), y1 = (int)ceilf(fmaxf(y[0], fmaxf(y[1], y[2])));
    if (x0 < s_v[0]) x0 = s_v[0];
    if (y0 < s_v[1]) y0 = s_v[1];
    if (s_sc) {
        if (x0 < s_s[0]) x0 = s_s[0];
        if (y0 < s_s[1]) y0 = s_s[1];
        if (x1 > s_s[0] + s_s[2]) x1 = s_s[0] + s_s[2];
        if (y1 > s_s[1] + s_s[3]) y1 = s_s[1] + s_s[3];
    }
    if (x1 > s_v[0] + s_v[2]) x1 = s_v[0] + s_v[2];
    if (y1 > s_v[1] + s_v[3]) y1 = s_v[1] + s_v[3];
    for (int py = y0; py < y1; py++) for (int px = x0; px < x1; px++) {
        const float qx = px + 0.5f, qy = py + 0.5f;
        float u = ((x[1] - qx) * (y[2] - qy) - (x[2] - qx) * (y[1] - qy)) / opp;
        float v = ((x[2] - qx) * (y[0] - qy) - (x[0] - qx) * (y[2] - qy)) / opp;
        float w = 1.0f - u - v;
        // een punt precies op een rand telt voor één van de twee driehoeken
        if (u < 0 || v < 0 || w < 0 || (w == 0 && opp > 0) || (u == 0 && opp < 0)) continue;
        const float d = u * z[0] + v * z[1] + w * z[2];
        if (s_dt) { if (d >= s_diep[py][px] || d < 0) continue; if (s_dm) s_diep[py][px] = d; }
        const float som = u * iw[0] + v * iw[1] + w * iw[2];
        float k[4];
        for (int i = 0; i < 4; i++) k[i] = (u * iw[0] * t[0]->k[i] + v * iw[1] * t[1]->k[i] + w * iw[2] * t[2]->k[i]) / som;
        if (s_prog == 1) {
            float f = (1.0f / som - s_van) / (s_tot - s_van);
            f = f < 0 ? 0 : f > 1 ? 1 : f;
            for (int i = 0; i < 3; i++) { k[i] = k[i] * s_licht[i]; k[i] = (k[i] > 1 ? 1 : k[i]) + (s_mist[i] - (k[i] > 1 ? 1 : k[i])) * f; }
            k[3] = 1;
        }
        for (int i = 0; i < 3; i++) s_kleur[py][px][i] = s_blend ? s_kleur[py][px][i] * (1 - k[3]) + k[i] * k[3] : k[i];
    }
}
void glDrawArrays(GLenum m, GLint b, GLsizei n) {
    (void)m;
    g_opdrachten++; g_punten += n;
    if (!g_verf) return;
    if (s_prog == 3) {  // het kleinere beeld uitrekken over het scherm
        for (int y = 0; y < s_v[3]; y++) for (int x = 0; x < s_v[2]; x++)
            memcpy(s_kleur[y][x], s_kleuren[1][(int)((y + 0.5f) / s_v[3] * s_deel[1] * H)][(int)((x + 0.5f) / s_v[2] * s_deel[0] * B)], 12);
        return;
    }
    for (int i = b; i + 2 < b + n; i += 3) {
        Punt t[3];
        for (int j = 0; j < 3; j++) {
            const float* p = (const float*)(s_buf[s_attr[0].buf].p + s_attr[0].o + s_attr[0].stap * (size_t)(i + j));
            const unsigned char* k = (const unsigned char*)(s_buf[s_attr[1].buf].p + s_attr[1].o + s_attr[1].stap * (size_t)(i + j));
            if (s_prog == 1) for (int r = 0; r < 4; r++) t[j].p[r] = s_mvp[r] * p[0] + s_mvp[4 + r] * p[1] + s_mvp[8 + r] * p[2] + s_mvp[12 + r];
            else { t[j].p[0] = (p[0] * s_plek[2] + s_plek[0]) / s_scherm[0] * 2 - 1; t[j].p[1] = 1 - (p[1] * s_plek[3] + s_plek[1]) / s_scherm[1] * 2; t[j].p[2] = 0; t[j].p[3] = 1; }
            for (int r = 0; r < 4; r++) t[j].k[r] = k[r] / 255.0f;
        }
        // afsnijden aan het vlak vlak voor de camera
        Punt uit[4];
        int c = 0;
        for (int j = 0; j < 3; j++) {
            const Punt *a = &t[j], *d = &t[(j + 1) % 3];
            const float da = a->p[2] + a->p[3], dd = d->p[2] + d->p[3];
            if (da > 0) uit[c++] = *a;
            if ((da > 0) != (dd > 0)) {
                const float f = da / (da - dd);
                Punt q;
                for (int r = 0; r < 4; r++) { q.p[r] = a->p[r] + (d->p[r] - a->p[r]) * f; q.k[r] = a->k[r] + (d->k[r] - a->k[r]) * f; }
                uit[c++] = q;
            }
        }
        for (int j = 2; j < c; j++) vul(&uit[0], &uit[j - 1], &uit[j]);
    }
}
void beeld_bewaar(const char* pad, int breed, int hoog) {
    FILE* f = fopen(pad, "wb");
    if (!f) { perror(pad); exit(1); }
    fprintf(f, "P6\n%d %d\n255\n", breed, hoog);
    for (int y = hoog - 1; y >= 0; y--) for (int x = 0; x < breed; x++) for (int i = 0; i < 3; i++) {
        float v = s_kleuren[0][y][x][i];
        fputc((int)((v < 0 ? 0 : v > 1 ? 1 : v) * 255 + 0.5f), f);
    }
    fclose(f);
}
