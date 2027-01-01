// Zie schilder.h. Eén programma per soort materiaal; per ding wordt alleen gezet wat anders is dan bij het vorige.
#include "schilder.h"
#include "draad.h"
#include "leven.h"
#include "platen.h"
#include "stukken.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define GEDEELD 48
#define PLAATS 12
#define MAX_LIJST 4096

typedef struct { char naam[20]; int n; float v[16]; uint32_t versie; } Waarde;
typedef struct { char naam[20]; int plaat; } GPlaat;
typedef struct { char naam[20]; int soort; int gedeeld; } Vak;  // gedeeld: -1 = hoort bij de stof, -2 = masker
typedef struct {
    char *vs, *fs, sleutel[24];
    GLuint p;
    GLint loc[GEDEELD], M;
    uint32_t gezien;
    Vak vak[PLAATS]; int vakken;
    struct { char naam[20]; uint32_t plek; } A[16]; uint32_t nA;
    bool stuk;
} Prog;
typedef struct { char naam[20]; int n; float v[16]; GLint loc; } SWaarde;
typedef struct {
    uint32_t prog, kant, meng, diep, schrijf; int32_t orde; float off[2];
    SWaarde w[12]; uint32_t nw;
    struct { char naam[20]; int plaat; } p[8]; uint32_t np;
    int vak[PLAATS]; bool klaar, gaten;
} Stof;

Stad g_stad;
Telling g_telling;
float g_grof = 1;
static Waarde s_w[GEDEELD]; static int s_nw;
static GPlaat s_gp[12]; static uint32_t s_ngp;
static Prog* s_prog; static uint32_t s_progs;
static Stof* s_stof; static uint32_t s_stoffen;
static uint32_t s_versie = 1, s_stap;
static GLuint s_fb, s_kl, s_dp, s_leeg, s_op, s_masker;
static int s_fb_b, s_fb_h;
static uint8_t* s_mask; static bool s_mask_nieuw;

typedef struct { const Ding* d; uint32_t n, stof; float z; } Regel;
static Regel s_lijst[MAX_LIJST]; static int s_n;
static Kijk s_k; static Kader s_kader; static int s_b, s_h, s_onder; static float s_schaal;

static void kort(char* uit, size_t n, const char* s) { snprintf(uit, n, "%s", s); }
static Waarde* waarde(const char* naam) {
    for (int i = 0; i < s_nw; i++) if (!strcmp(s_w[i].naam, naam)) return &s_w[i];
    if (s_nw == GEDEELD) return NULL;
    Waarde* w = &s_w[s_nw++];
    memset(w, 0, sizeof(*w));
    kort(w->naam, sizeof(w->naam), naam);
    return w;
}
void schilder_waarde(const char* naam, int n, const float* v) {
    Waarde* w = waarde(naam);
    if (!w || (w->n == n && !memcmp(w->v, v, sizeof(float) * (size_t)n))) return;
    w->n = n; memcpy(w->v, v, sizeof(float) * (size_t)n); w->versie = ++s_versie;
}
static void zet(GLint loc, int n, const float* v) {
    if (loc < 0) return;
    if (n == 1) glUniform1f(loc, v[0]);
    else if (n == 2) glUniform2fv(loc, 1, v);
    else if (n == 3) glUniform3fv(loc, 1, v);
    else if (n == 4) glUniform4fv(loc, 1, v);
    else if (n == 9) glUniformMatrix3fv(loc, 1, GL_FALSE, v);
    else if (n == 16) glUniformMatrix4fv(loc, 1, GL_FALSE, v);
}

// ---- lezen
bool schilder_begin(const char* map, Pak* p) {
    char pad[600];
    snprintf(pad, sizeof(pad), "%s/basis.bin", map);
    if (!pak_open(p, pad)) return false;
    platen_begin(map);
    kort(g_stad.naam, sizeof(g_stad.naam), pak_tekst(p));
    g_stad.x = pak_f32(p); g_stad.z = pak_f32(p); g_stad.b = pak_f32(p); g_stad.h = pak_f32(p);
    g_stad.tx = pak_i32(p); g_stad.ty = pak_i32(p); g_stad.tb = pak_i32(p); g_stad.th = pak_i32(p);
    for (uint32_t i = pak_u32(p) * 2; i-- && !p->fout;) pak_i32(p);
    g_stad.vakken = pak_u32(p);
    if (g_stad.vakken > 20000 || g_stad.tb < 1 || g_stad.th < 1 || g_stad.tb > 256 || g_stad.th > 256) return false;
    g_stad.vak = calloc(g_stad.vakken + 1, sizeof(*g_stad.vak));
    for (uint32_t i = 0; i < g_stad.vakken; i++) { g_stad.vak[i][0] = pak_i32(p); g_stad.vak[i][1] = pak_i32(p); }
    for (uint32_t i = pak_u32(p); i-- && !p->fout;) {
        const char* n = pak_tekst(p);
        const uint32_t k = pak_u32(p);
        float v[16];
        if (k > 16) return false;
        pak_f32s(p, v, k);
        schilder_waarde(n, (int)k, v);
    }
    s_ngp = pak_u32(p);
    if (s_ngp > 12) return false;
    for (uint32_t i = 0; i < s_ngp; i++) { kort(s_gp[i].naam, 20, pak_tekst(p)); s_gp[i].plaat = (int)pak_u32(p); }
    s_progs = pak_u32(p);
    if (s_progs > 512 || !(s_prog = calloc(s_progs + 1, sizeof(Prog)))) return false;
    for (uint32_t i = 0; i < s_progs && !p->fout; i++) {
        Prog* g = &s_prog[i];
        kort(g->sleutel, sizeof(g->sleutel), pak_tekst(p));
        g->vs = strdup(pak_tekst(p)); g->fs = strdup(pak_tekst(p));
        const uint32_t na = pak_u32(p);
        for (uint32_t k = 0; k < na && !p->fout; k++) {
            const char* n = pak_tekst(p); const uint32_t plek = pak_u32(p);
            if (g->nA < 16) { kort(g->A[g->nA].naam, 20, n); g->A[g->nA++].plek = plek; }
        }
        for (uint32_t k = pak_u32(p); k-- && !p->fout;) {
            const char* n = pak_tekst(p); const int soort = (int)pak_u32(p);
            if (soort && g->vakken < PLAATS) { kort(g->vak[g->vakken].naam, 20, n); g->vak[g->vakken].soort = soort; g->vak[g->vakken++].gedeeld = -1; }
        }
    }
    s_stoffen = pak_u32(p);
    if (p->fout || s_stoffen > 20000 || !(s_stof = calloc(s_stoffen + 1, sizeof(Stof)))) return false;
    for (uint32_t i = 0; i < s_stoffen && !p->fout; i++) {
        Stof* s = &s_stof[i];
        s->prog = pak_u32(p); s->kant = pak_u32(p); s->meng = pak_u32(p); s->diep = pak_u32(p); s->schrijf = pak_u32(p); s->orde = pak_i32(p);
        pak_f32s(p, s->off, 2);
        for (uint32_t k = pak_u32(p); k-- && !p->fout;) {
            const char* n = pak_tekst(p); const uint32_t c = pak_u32(p);
            float v[16];
            if (c > 16) return false;
            pak_f32s(p, v, c);
            if (s->nw < 12) { SWaarde* w = &s->w[s->nw++]; kort(w->naam, 20, n); w->n = (int)c; memcpy(w->v, v, sizeof(v)); }
        }
        for (uint32_t k = pak_u32(p); k-- && !p->fout;) {
            const char* n = pak_tekst(p); const int nr = pak_i32(p);
            if (s->np < 8) { kort(s->p[s->np].naam, 20, n); s->p[s->np++].plaat = nr; }
        }
        if (s->prog >= s_progs) return false;
    }
    s_mask = calloc((size_t)g_stad.tb * (size_t)g_stad.th, 1);
    s_mask_nieuw = true; s_stap = 0;
    return !p->fout && stukken_lees(p, s_stoffen);
}
bool ding_lees(Ding* d, Pak* p) {
    memset(d, 0, sizeof(*d));
    d->stof = pak_u32(p);
    pak_f32s(p, d->M, 16); pak_f32s(p, d->bol, 4);
    d->R = pak_f32(p); d->hoog = pak_f32(p);
    d->knip = pak_i32(p); d->tx = pak_i32(p); d->ty = pak_i32(p);
    for (int i = 0; i < KLASSEN; i++) d->tot[i] = pak_u32(p);
    if (d->stof >= s_stoffen) p->fout = true;
    if (p->fout || !vorm_lees(&d->v, p)) return false;
    const float *M = d->M, *b = d->bol;
    for (int i = 0; i < 3; i++) d->wereld[i] = M[i] * b[0] + M[4 + i] * b[1] + M[8 + i] * b[2] + M[12 + i];
    float m = 0;
    for (int k = 0; k < 3; k++) m = fmaxf(m, M[k * 4] * M[k * 4] + M[k * 4 + 1] * M[k * 4 + 1] + M[k * 4 + 2] * M[k * 4 + 2]);
    d->wereld[3] = b[3] * sqrtf(m);
    d->spiegel = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) < 0;
    return true;
}
void ding_weg(Ding* d) { vorm_weg(&d->v); }

// ---- programma's
static GLuint vertaal(const char* vs, const char* fs, const Prog* g) {
    const GLuint p = glCreateProgram();
    const char* bron[2] = { vs, fs };
    const GLenum soort[2] = { GL_VERTEX_SHADER, GL_FRAGMENT_SHADER };
    for (int i = 0; i < 2; i++) {
        const GLuint s = glCreateShader(soort[i]);
        glShaderSource(s, 1, &bron[i], NULL);
        glCompileShader(s);
        GLint ok; glGetShaderiv(s, GL_COMPILE_STATUS, &ok);
        if (!ok) { char f[600]; glGetShaderInfoLog(s, sizeof(f), NULL, f); fprintf(stderr, "shader %s: %s\n", g ? g->sleutel : "scherm", f); }
        glAttachShader(p, s);
        glDeleteShader(s);
    }
    for (uint32_t i = 0; g && i < g->nA; i++) glBindAttribLocation(p, g->A[i].plek, g->A[i].naam);
    glLinkProgram(p);
    GLint ok; glGetProgramiv(p, GL_LINK_STATUS, &ok);
    if (!ok) { glDeleteProgram(p); return 0; }
    return p;
}
// Een shader die beeldpunten weggooit en daarna pas een plaat leest, krijgt op sommige videokaarten de grofste maat van die plaat: de
// buurpunten waar de kaart de maat uit afleidt zijn er dan niet meer. Bladeren worden daarvan dichte vlakken. Dus: onthouden, en pas aan het
// eind weggooien.
static char* laat_weg(const char* fs) {
    static const char UIT[] = "out vec4 uit_;", WEG[] = "discard", ZET[] = "weg_=true";
    const char *kop = strstr(fs, UIT), *slot = kop ? strstr(kop + sizeof(UIT), "uit_=") : NULL;
    if (!slot || !strstr(kop, WEG)) return NULL;
    size_t n = strlen(fs) + 64;
    for (const char* q = kop; (q = strstr(q, WEG)); q++) n += 4;
    char *b = malloc(n), *u = b;
    if (!b) return NULL;
    kop += sizeof(UIT) - 1;
    memcpy(u, fs, (size_t)(kop - fs)); u += kop - fs;
    static const char BEGIN[] = "\nbool weg_=false;", EIND[] = "if(weg_)discard; ";
    memcpy(u, BEGIN, sizeof(BEGIN) - 1); u += sizeof(BEGIN) - 1;
    for (const char* q = kop; *q;) {
        if (q == slot) { memcpy(u, EIND, sizeof(EIND) - 1); u += sizeof(EIND) - 1; }
        if (q < slot && !strncmp(q, WEG, sizeof(WEG) - 1)) { memcpy(u, ZET, sizeof(ZET) - 1); u += sizeof(ZET) - 1; q += sizeof(WEG) - 1; }
        else *u++ = *q++;
    }
    *u = 0;
    return b;
}
static void maak(Prog* g) {
    const double t = draad_ms();
    fprintf(stderr, "shader %s", g->sleutel);   // de naam eerst: loopt het toestel hier vast, dan weten we waar
    char* fs = laat_weg(g->fs);
    g->p = vertaal(g->vs, fs ? fs : g->fs, g);
    free(fs);
    fprintf(stderr, " %.0f ms\n", draad_ms() - t);
    free(g->vs); free(g->fs); g->vs = g->fs = NULL;
    if (!g->p) { g->stuk = true; return; }
    glUseProgram(g->p);
    for (int i = 0; i < GEDEELD; i++) g->loc[i] = -1;
    g->M = glGetUniformLocation(g->p, "modelMatrix");
    for (int i = 0; i < g->vakken; i++) {
        glUniform1i(glGetUniformLocation(g->p, g->vak[i].naam), i);
        if (!strcmp(g->vak[i].naam, "uMask")) { g->vak[i].gedeeld = -2; continue; }
        for (uint32_t k = 0; k < s_ngp; k++) if (!strcmp(s_gp[k].naam, g->vak[i].naam)) g->vak[i].gedeeld = (int)k;
    }
}
static void maak_doel(int b, int h) {
    if (s_fb && b <= s_fb_b && h <= s_fb_h) return;
    if (s_fb) { if (b < s_fb_b) b = s_fb_b; if (h < s_fb_h) h = s_fb_h; }
    if (!s_fb) {
        glGenFramebuffers(1, &s_fb); glGenVertexArrays(1, &s_leeg);
        s_op = vertaal("#version 300 es\nout vec2 u; uniform vec2 deel; void main(){ vec2 q=vec2(float(gl_VertexID==1)*2.,float(gl_VertexID==2)*2.); u=q; gl_Position=vec4(q*2.-1.,0.,1.); }",
                       "#version 300 es\nprecision highp float; in vec2 u; uniform vec2 deel; uniform sampler2D b; out vec4 uit; void main(){ vec3 c=textureLod(b,u*deel,0.).rgb; vec2 d=u-.5; c*=1.-smoothstep(.25,.95,dot(d,d)*2.2)*.07; uit=vec4(c,1.); }", NULL);
    } else { glDeleteTextures(1, &s_kl); glDeleteRenderbuffers(1, &s_dp); }
    s_fb_b = b; s_fb_h = h;
    glGenTextures(1, &s_kl); glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, s_kl);
    glTexStorage2D(GL_TEXTURE_2D, 1, GL_RGBA8, b, h);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    glGenRenderbuffers(1, &s_dp); glBindRenderbuffer(GL_RENDERBUFFER, s_dp);
    glRenderbufferStorage(GL_RENDERBUFFER, GL_DEPTH_COMPONENT24, b, h);
    glBindFramebuffer(GL_FRAMEBUFFER, s_fb);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, s_kl, 0);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, s_dp);
}
float schilder_klaarzetten(void) {
    const uint32_t n = s_progs + s_ngp;
    if (s_stap < s_progs) maak(&s_prog[s_stap]);
    else if (s_stap < n) plaat_nu(s_gp[s_stap - s_progs].plaat);
    if (s_stap < n) s_stap++;
    return (float)s_stap / (float)n;
}

// ---- het beeld
void schilder_masker(int tx, int ty, bool staat) {
    const int x = tx - g_stad.tx, y = ty - g_stad.ty;
    if (x < 0 || y < 0 || x >= g_stad.tb || y >= g_stad.th) return;
    s_mask[y * g_stad.tb + x] = staat ? 255 : 0;
    s_mask_nieuw = true;
}
bool schilder_staat(int tx, int ty) {
    const int x = tx - g_stad.tx, y = ty - g_stad.ty;
    return x >= 0 && y >= 0 && x < g_stad.tb && y < g_stad.th && s_mask[y * g_stad.tb + x];
}
static void masker_kaart(void) {
    if (!s_mask_nieuw) return;
    s_mask_nieuw = false;
    if (!s_masker) glGenTextures(1, &s_masker);
    glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, s_masker);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    // rood en groen, want in de browser is het zo'n plaat
    uint8_t* q = malloc((size_t)g_stad.tb * (size_t)g_stad.th * 2);
    for (int i = 0; i < g_stad.tb * g_stad.th; i++) q[i * 2] = q[i * 2 + 1] = s_mask[i];
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RG8, g_stad.tb, g_stad.th, 0, GL_RG, GL_UNSIGNED_BYTE, q);
    free(q);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE); glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
}
static float s_vp[16];      // van de wereld naar het scherm, van dit beeld
void schilder_beeld(const Kijk* k, int b, int h, int onder, float schaal) {
    float V[16], P[16]; float* const VP = s_vp;
    s_k = *k; s_b = b; s_h = h; s_onder = onder; s_schaal = schaal; s_n = 0;
    m4_kijk(V, k->oog, k->doel);
    m4_lens(P, k->hoek * 0.0174532925f, (float)b / (float)h, 0.12f, 6500);
    m4_keer(VP, P, V);
    kader_van(&s_kader, VP);
    schilder_waarde("viewMatrix", 16, V);
    schilder_waarde("projectionMatrix", 16, P);
    const float oog[3] = { k->oog.x, k->oog.y, k->oog.z }, sp[3] = { k->speler.x, k->speler.y, k->speler.z }, nul = 0;
    schilder_waarde("cameraPosition", 3, oog);
    schilder_waarde("uCam", 3, oog);
    schilder_waarde("uPlayer", 3, sp);
    schilder_waarde("uTime", 1, &k->tijd);
    schilder_waarde("uTop", 1, &nul); schilder_waarde("uCut", 1, &nul); schilder_waarde("uKap", 1, &nul);
}
bool schilder_plek(float x, float y, float z, float* sx, float* sy) {
    const float *m = s_vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < 0.5f) return false;
    *sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5f + 0.5f) * 1280; *sy = (0.5f - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5f) * 720;
    return true;
}
bool schilder_te_zien(float x, float y, float z, float r) { return kader_bol(&s_kader, x, y, z, r); }
bool schilder_platen(uint32_t stof) {
    bool alle = true;
    for (uint32_t k = 0; k < s_stof[stof].np; k++) if (s_stof[stof].p[k].plaat >= 0) { plaat(s_stof[stof].p[k].plaat, 1, false); alle &= plaat_er(s_stof[stof].p[k].plaat); }
    return alle;
}
void schilder_ding(const Ding* d) {
    const float *w = d->wereld, dx = w[0] - s_k.oog.x, dy = w[1] - s_k.oog.y, dz = w[2] - s_k.oog.z;
    if (!d->v.vao || s_n == MAX_LIJST) return;
    if (d->knip && !kader_bol(&s_kader, w[0], w[1], w[2], w[3])) return;
    const float a = sqrtf(dx * dx + dy * dy + dz * dz) - w[3];
    if (a > d->R) return;
    if (d->tx < 1000000) {  // de verre stad: niet waar de echte tegel staat, en alleen wat van hier hoog genoeg is
        const float v = sqrtf(dx * dx + dz * dz) - 200;
        if (schilder_staat(d->tx, d->ty) || (d->hoog > 0 && d->hoog + fmaxf(0, s_k.oog.y - 15) * 0.5f < v * 0.011f * fminf(2.2f, sqrtf(g_grof)))) return;
    }
    const float klein = fmaxf(0, a) * 0.011f * g_grof;
    int s = KLASSEN - 1;
    while (s > 0 && ldexpf(1, 6 - s) < klein) s--;
    if (!d->tot[s]) return;
    s_lijst[s_n++] = (Regel){ d, d->tot[s], d->stof, a };
}
static int volgorde(const void* a, const void* b) {
    const Regel *p = a, *q = b;
    const Stof *s = &s_stof[p->stof], *t = &s_stof[q->stof];
    const int d = (s->meng != 0) - (t->meng != 0);
    if (d) return d;
    if (s->orde != t->orde) return s->orde < t->orde ? -1 : 1;
    if (s->meng) return p->z > q->z ? -1 : p->z < q->z;
    if (s->prog != t->prog) return s->prog < t->prog ? -1 : 1;
    if (p->stof != q->stof) return p->stof < q->stof ? -1 : 1;
    return p->z < q->z ? -1 : p->z > q->z;
}
static GLuint s_vast[PLAATS]; static uint32_t s_nu; static int s_kant, s_meng, s_diep, s_schr, s_cw; static bool s_off;
bool schilder_stof(uint32_t nr) {
    Stof* s = &s_stof[nr]; Prog* g = &s_prog[s->prog];
    if (!g->p) { if (g->stuk) return false; maak(g); s_nu = ~0u; if (!g->p) return false; }
    if (!s->klaar) {
        s->klaar = true;
        for (uint32_t i = 0; i < s->nw; i++) { s->w[i].loc = glGetUniformLocation(g->p, s->w[i].naam); if (!strcmp(s->w[i].naam, "uDek_") && s->w[i].v[0] > 0) s->gaten = true; }
        for (int i = 0; i < g->vakken; i++) {
            s->vak[i] = -2;
            for (uint32_t k = 0; k < s->np; k++) if (!strcmp(s->p[k].naam, g->vak[i].naam)) s->vak[i] = s->p[k].plaat;
        }
    }
    if (s_nu != s->prog) { s_nu = s->prog; glUseProgram(g->p); }
    if (g->gezien != s_versie) {
        for (int i = 0; i < s_nw; i++) {
            if (s_w[i].versie <= g->gezien) continue;
            if (!g->gezien || g->loc[i] == -1) g->loc[i] = glGetUniformLocation(g->p, s_w[i].naam), g->loc[i] = g->loc[i] < 0 ? -2 : g->loc[i];
            zet(g->loc[i], s_w[i].n, s_w[i].v);
        }
        g->gezien = s_versie;
    }
    for (uint32_t i = 0; i < s->nw; i++) zet(s->w[i].loc, s->w[i].n, s->w[i].v);
    for (int i = 0; i < g->vakken; i++) {
        const Vak* v = &g->vak[i];
        const GLuint t = v->gedeeld == -2 ? s_masker : plaat(v->gedeeld >= 0 && s->vak[i] < 0 ? s_gp[v->gedeeld].plaat : s->vak[i], v->soort, s->gaten);
        if (s_vast[i] == t) continue;
        s_vast[i] = t;
        glActiveTexture(GL_TEXTURE0 + (GLenum)i);
        glBindTexture(v->soort == 3 ? GL_TEXTURE_CUBE_MAP : v->soort == 2 ? GL_TEXTURE_2D_ARRAY : GL_TEXTURE_2D, t);
    }
    if (s_kant != (int)s->kant) {
        s_kant = (int)s->kant;
        if (!s_kant) glDisable(GL_CULL_FACE); else { glEnable(GL_CULL_FACE); glCullFace(s_kant == 2 ? GL_FRONT : GL_BACK); }
    }
    if (s_meng != (int)s->meng) {
        s_meng = (int)s->meng;
        if (!s_meng) glDisable(GL_BLEND);
        else { glEnable(GL_BLEND); glBlendFunc(s_meng == 3 ? GL_ONE : GL_SRC_ALPHA, s_meng == 2 ? GL_ONE : GL_ONE_MINUS_SRC_ALPHA); }
    }
    if (s_diep != (int)s->diep) { s_diep = (int)s->diep; if (s_diep) glEnable(GL_DEPTH_TEST); else glDisable(GL_DEPTH_TEST); }
    if (s_schr != (int)s->schrijf) { s_schr = (int)s->schrijf; glDepthMask((GLboolean)s_schr); }
    const bool off = s->off[0] != 0 || s->off[1] != 0;
    if (off) { glEnable(GL_POLYGON_OFFSET_FILL); glPolygonOffset(s->off[0], s->off[1]); } else if (s_off) glDisable(GL_POLYGON_OFFSET_FILL);
    s_off = off;
    return true;
}
void schilder_plaats(const float* M, bool spiegel) {
    if (s_prog[s_nu].M >= 0) glUniformMatrix4fv(s_prog[s_nu].M, 1, GL_FALSE, M);
    if (s_cw != spiegel) { s_cw = spiegel; glFrontFace(spiegel ? GL_CW : GL_CCW); }
}
uint32_t schilder_prog(uint32_t stof) { return s_stof[stof].prog; }
void schilder_af(void) {
    schilder_af_vak(0, s_onder, s_b, s_h);
}
void schilder_af_vak(int vx, int vy, int vb, int vh) {
    static const float EEN[9][4] = { {0,0,0,1}, {1,0,0,0}, {0,1,0,0}, {0,0,1,0}, {0,0,0,1}, {1,1,1,1}, {1,1,1,1}, {0,1,0,0}, {0,0,0,1} };
    masker_kaart();
    // de plaat groeit alleen naar de volle schermmaat; splitscreen tekent elk deelvak in de linkeronderhoek
    maak_doel(vb, vh);
    int b = (int)((float)vb * s_schaal) & ~1, h = (int)((float)vh * s_schaal) & ~1;
    if (b < 2) b = 2; if (h < 2) h = 2;
    if (b > s_fb_b) b = s_fb_b; if (h > s_fb_h) h = s_fb_h;
    glBindFramebuffer(GL_FRAMEBUFFER, s_fb);
    glViewport(0, 0, b, h);
    glDisable(GL_SCISSOR_TEST); glEnable(GL_DEPTH_TEST); glDepthFunc(GL_LEQUAL); glDepthMask(GL_TRUE); glFrontFace(GL_CCW);
    glClearColor(0.5f, 0.6f, 0.7f, 1);
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);
    for (GLuint i = 1; i < 9; i++) glVertexAttrib4fv(i, EEN[i]);
    memset(s_vast, 0xff, sizeof(s_vast));
    s_nu = ~0u; s_kant = s_meng = -1; s_diep = s_schr = 1; s_cw = 0; s_off = false;
    glDisable(GL_POLYGON_OFFSET_FILL);
    g_telling = (Telling){ 0, 0 };
    qsort(s_lijst, (size_t)s_n, sizeof(Regel), volgorde);
    bool stukken = false;
    for (int i = 0; i <= s_n; i++) {
        if (!stukken && (i == s_n || s_stof[s_lijst[i].stof].meng)) {   // voor al het doorzichtige
            stukken = true;
            stukken_teken(&s_k);
            for (int q = 0; q < 3; q++) leven_teken(q, &s_k);
        }
        if (i == s_n) break;
        const Regel* r = &s_lijst[i]; const Ding* d = r->d;
        if (!schilder_stof(r->stof)) continue;
        schilder_plaats(d->M, d->spiegel);
        glBindVertexArray(d->v.vao);
        vorm_teken(&d->v, r->n, d->v.stuks);
        g_telling.keer++; g_telling.drie += (int)(r->n / 3 * (d->v.stuks ? d->v.stuks : 1));
    }
    leven_teken(3, &s_k);
    glBindVertexArray(s_leeg);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    glViewport(vx, vy, vb, vh);
    glDisable(GL_DEPTH_TEST); glDisable(GL_BLEND); glDisable(GL_CULL_FACE); glDisable(GL_POLYGON_OFFSET_FILL); glDepthMask(GL_TRUE); glFrontFace(GL_CCW);
    glUseProgram(s_op);
    glUniform2f(glGetUniformLocation(s_op, "deel"), (float)b / (float)s_fb_b, (float)h / (float)s_fb_h);
    glActiveTexture(GL_TEXTURE0); glBindTexture(GL_TEXTURE_2D, s_kl);
    glDrawArrays(GL_TRIANGLES, 0, 3);
    glBindVertexArray(0);
}
void schilder_einde(void) {
    for (uint32_t i = 0; i < s_progs; i++) { free(s_prog[i].vs); free(s_prog[i].fs); if (s_prog[i].p) glDeleteProgram(s_prog[i].p); }
    free(s_prog); free(s_stof); free(s_mask); free(g_stad.vak);
    s_prog = NULL; s_stof = NULL; s_mask = NULL; g_stad.vak = NULL; s_progs = s_stoffen = g_stad.vakken = 0;
    if (s_fb) { glDeleteFramebuffers(1, &s_fb); glDeleteTextures(1, &s_kl); glDeleteRenderbuffers(1, &s_dp); glDeleteVertexArrays(1, &s_leeg); glDeleteProgram(s_op); }
    if (s_masker) glDeleteTextures(1, &s_masker);
    s_fb = s_masker = 0; s_nw = 0; s_ngp = 0; s_versie = 1;
    stukken_einde(); platen_einde();
}
