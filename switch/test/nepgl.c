// Een tekenaar in gewone C die doet wat tekenen.c van OpenGL ES vraagt: platte driehoeken met doorzichtigheid, en één foto. Genoeg om de schermen op
// een computer te bekijken. De GLSL zelf wordt hier niet uitgevoerd; programma 1 is het platte werk en programma 2 de foto.
#include <GLES2/gl2.h>
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define B 1920
#define H 1080
#define BUFS 16
static float s_kleur[H][B][3], s_scherm[2], s_deel[2], s_leeg[3];
bool g_verf = true;               // uit: niets inkleuren; dat scheelt bijna alle tijd
long g_te_veel = 0;
static struct { char* p; size_t n; } s_buf[BUFS];
static struct { GLuint buf; size_t o, stap; } s_attr[2];
static GLuint s_bind, s_prog;
static GLint s_v[4];
static bool s_blend;
static uint16_t* s_foto;
static int s_foto_b, s_foto_h;

GLuint glCreateShader(GLenum t) { return t; }
void glShaderSource(GLuint s, GLsizei n, const GLchar* const* b, const GLint* l) { (void)s; (void)n; (void)b; (void)l; }
void glCompileShader(GLuint s) { (void)s; }
GLuint glCreateProgram(void) { static GLuint n = 0; return n++ % 2 + 1; }
void glAttachShader(GLuint p, GLuint s) { (void)p; (void)s; }
void glBindAttribLocation(GLuint p, GLuint i, const GLchar* n) { (void)p; (void)i; (void)n; }
void glLinkProgram(GLuint p) { (void)p; }
void glGetProgramiv(GLuint p, GLenum w, GLint* uit) { (void)p; (void)w; *uit = 1; }
GLint glGetUniformLocation(GLuint p, const GLchar* n) { (void)p; return !strcmp(n, "uDeel"); }
void glUseProgram(GLuint p) { s_prog = p; }
void glUniform2f(GLint l, GLfloat a, GLfloat b) { float* u = l ? s_deel : s_scherm; u[0] = a; u[1] = b; }
void glUniform4f(GLint l, GLfloat a, GLfloat b, GLfloat c, GLfloat d) { (void)l; (void)a; (void)b; (void)c; (void)d; }   // alleen voor de stadskaart, en die staat niet in de menu's
void glGenTextures(GLsizei n, GLuint* t) { while (n--) t[n] = 1; }
void glBindTexture(GLenum d, GLuint t) { (void)d; (void)t; }
void glTexParameteri(GLenum d, GLenum w, GLint v) { (void)d; (void)w; (void)v; }
void glTexImage2D(GLenum d, GLint l, GLint f, GLsizei b, GLsizei h, GLint r, GLenum g, GLenum t, const void* p) {
    (void)d; (void)l; (void)f; (void)r; (void)g; (void)t;
    free(s_foto);
    s_foto = malloc((size_t)b * (size_t)h * 2);
    s_foto_b = b; s_foto_h = h;
    if (s_foto) memcpy(s_foto, p, (size_t)b * (size_t)h * 2);
}
void glGenBuffers(GLsizei n, GLuint* b) {
    static GLuint k = 0;
    for (int i = 0; i < n; i++) b[i] = k++ % (BUFS - 1) + 1;
}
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
    memcpy(s_buf[s_bind].p + o, p, (size_t)n);
}
void glEnableVertexAttribArray(GLuint i) { (void)i; }
void glDisableVertexAttribArray(GLuint i) { (void)i; }
void glVertexAttribPointer(GLuint i, GLint n, GLenum t, GLboolean g, GLsizei stap, const void* o) {
    (void)n; (void)t; (void)g;
    s_attr[i].buf = s_bind; s_attr[i].o = (size_t)o; s_attr[i].stap = (size_t)stap;
}
void glEnable(GLenum w) { if (w == GL_BLEND) s_blend = true; }
void glDisable(GLenum w) { if (w == GL_BLEND) s_blend = false; }
void glBlendFunc(GLenum a, GLenum b) { (void)a; (void)b; }
void glViewport(GLint x, GLint y, GLsizei b, GLsizei h) { s_v[0] = x; s_v[1] = y; s_v[2] = b; s_v[3] = h; }
void glClearColor(GLfloat r, GLfloat g, GLfloat b, GLfloat a) { (void)a; s_leeg[0] = r; s_leeg[1] = g; s_leeg[2] = b; }
void glClear(GLbitfield w) { (void)w; if (g_verf) for (int y = 0; y < H; y++) for (int x = 0; x < B; x++) memcpy(s_kleur[y][x], s_leeg, sizeof(s_leeg)); }

static void vul(const float p[3][2], const uint8_t k[4]) {
    const float opp = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (opp == 0.0f) return;
    const int x0 = (int)fmaxf((float)s_v[0], floorf(fminf(p[0][0], fminf(p[1][0], p[2][0])))), x1 = (int)fminf((float)(s_v[0] + s_v[2]), ceilf(fmaxf(p[0][0], fmaxf(p[1][0], p[2][0]))));
    const int y0 = (int)fmaxf((float)s_v[1], floorf(fminf(p[0][1], fminf(p[1][1], p[2][1])))), y1 = (int)fminf((float)(s_v[1] + s_v[3]), ceilf(fmaxf(p[0][1], fmaxf(p[1][1], p[2][1]))));
    const float a = s_blend ? k[3] / 255.0f : 1.0f;
    for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
        const float qx = (float)x + 0.5f, qy = (float)y + 0.5f;
        const float u = ((p[1][0] - qx) * (p[2][1] - qy) - (p[2][0] - qx) * (p[1][1] - qy)) / opp, v = ((p[2][0] - qx) * (p[0][1] - qy) - (p[0][0] - qx) * (p[2][1] - qy)) / opp, w = 1.0f - u - v;
        // een punt precies op een rand telt voor één van de twee driehoeken
        if (u < 0 || v < 0 || w < 0 || (w == 0 && opp > 0) || (u == 0 && opp < 0)) continue;
        for (int i = 0; i < 3; i++) s_kleur[y][x][i] = s_kleur[y][x][i] * (1 - a) + k[i] / 255.0f * a;
    }
}
static void foto(void) {
    for (int y = 0; s_foto && y < s_v[3]; y++) for (int x = 0; x < s_v[2]; x++) {
        const float u = 0.5f + (((float)x + 0.5f) / (float)s_v[2] - 0.5f) * s_deel[0], v = 0.5f + (0.5f - ((float)y + 0.5f) / (float)s_v[3]) * s_deel[1];
        const uint16_t k = s_foto[(int)(v * (float)s_foto_h) * s_foto_b + (int)(u * (float)s_foto_b)];
        float* d = s_kleur[y + s_v[1]][x + s_v[0]];
        d[0] = (float)(k >> 11) / 31.0f; d[1] = (float)(k >> 5 & 63) / 63.0f; d[2] = (float)(k & 31) / 31.0f;
    }
}
void glDrawArrays(GLenum m, GLint b, GLsizei n) {
    (void)m;
    if (!g_verf) return;
    if (s_prog == 2) { foto(); return; }
    for (int i = b; i + 2 < b + n; i += 3) {
        float p[3][2];
        for (int j = 0; j < 3; j++) {
            const float* q = (const float*)(s_buf[s_attr[0].buf].p + s_attr[0].o + s_attr[0].stap * (size_t)(i + j));
            p[j][0] = (float)s_v[0] + q[0] / s_scherm[0] * (float)s_v[2];
            p[j][1] = (float)s_v[1] + (1.0f - q[1] / s_scherm[1]) * (float)s_v[3];
        }
        vul((const float(*)[2])p, (const uint8_t*)(s_buf[s_attr[1].buf].p + s_attr[1].o + s_attr[1].stap * (size_t)i));
    }
}
void beeld_bewaar(const char* pad, int breed, int hoog) {
    FILE* f = fopen(pad, "wb");
    if (!f) { perror(pad); exit(1); }
    fprintf(f, "P6\n%d %d\n255\n", breed, hoog);
    for (int y = hoog - 1; y >= 0; y--) for (int x = 0; x < breed; x++) for (int i = 0; i < 3; i++) fputc((int)(fminf(1.0f, fmaxf(0.0f, s_kleur[y][x][i])) * 255 + 0.5f), f);
    fclose(f);
}
