// Zie platen.h.
#include "platen.h"
#include "pak.h"
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { uint32_t w, h, d, vorm, min, mag, s, t, mip; void* b; GLuint g; atomic_int stand; } Plaat;
enum { NIETS, GEVRAAGD, GELEZEN, KLAAR, STUK };
static Plaat s_p[PLATEN];
static GLuint s_grijs[6];
static char s_map[512];

void platen_begin(const char* map) { snprintf(s_map, sizeof(s_map), "%s", map); memset(s_p, 0, sizeof(s_p)); }
void platen_einde(void) {
    for (int i = 0; i < PLATEN; i++) { free(s_p[i].b); if (s_p[i].g) glDeleteTextures(1, &s_p[i].g); }
    for (int i = 0; i < 6; i++) if (s_grijs[i]) glDeleteTextures(1, &s_grijs[i]);
    memset(s_p, 0, sizeof(s_p)); memset(s_grijs, 0, sizeof(s_grijs));
}
static void lees(int nr) {
    Plaat* q = &s_p[nr];
    char pad[600];
    Pak p;
    snprintf(pad, sizeof(pad), "%s/plaat/%d.bin", s_map, nr);
    if (!pak_open(&p, pad)) { atomic_store(&q->stand, STUK); return; }
    q->w = pak_u32(&p); q->h = pak_u32(&p); q->d = pak_u32(&p); q->vorm = pak_u32(&p);
    q->min = pak_u32(&p); q->mag = pak_u32(&p); q->s = pak_u32(&p); q->t = pak_u32(&p); q->mip = pak_u32(&p);
    uint32_t n, st;
    static const uint32_t MAAT[7] = { 4, 4, 1, 2, 2, 4, 8 };
    q->b = pak_rij(&p, &n, &st);
    const bool goed = q->b && q->vorm < 7 && q->w <= 8192 && q->h <= 8192 && (uint64_t)n * st == (uint64_t)q->w * q->h * (q->d ? q->d : 1) * MAAT[q->vorm];
    pak_dicht(&p);
    if (!goed) { free(q->b); q->b = NULL; }
    atomic_store(&q->stand, goed ? GELEZEN : STUK);
}
static void kaart(Plaat* q) {
    static const struct { GLenum in, f, t; } V[7] = {
        { GL_SRGB8_ALPHA8, GL_RGBA, GL_UNSIGNED_BYTE }, { GL_RGBA8, GL_RGBA, GL_UNSIGNED_BYTE }, { GL_R8, GL_RED, GL_UNSIGNED_BYTE },
        { GL_RG8, GL_RG, GL_UNSIGNED_BYTE }, { GL_R16F, GL_RED, GL_HALF_FLOAT }, { GL_R11F_G11F_B10F, GL_RGB, GL_UNSIGNED_INT_10F_11F_11F_REV },
        { GL_RGBA16F, GL_RGBA, GL_HALF_FLOAT } };
    const GLenum doel = q->d ? GL_TEXTURE_2D_ARRAY : GL_TEXTURE_2D;
    int trap = 1;
    if (q->mip) for (uint32_t m = q->w > q->h ? q->w : q->h; m > 1; m >>= 1) trap++;
    glGenTextures(1, &q->g);
    glActiveTexture(GL_TEXTURE0 + 15);
    glBindTexture(doel, q->g);
    glPixelStorei(GL_UNPACK_ALIGNMENT, 1);
    if (q->d) { glTexStorage3D(doel, trap, V[q->vorm].in, (GLsizei)q->w, (GLsizei)q->h, (GLsizei)q->d); glTexSubImage3D(doel, 0, 0, 0, 0, (GLsizei)q->w, (GLsizei)q->h, (GLsizei)q->d, V[q->vorm].f, V[q->vorm].t, q->b); }
    else { glTexStorage2D(doel, trap, V[q->vorm].in, (GLsizei)q->w, (GLsizei)q->h); glTexSubImage2D(doel, 0, 0, 0, (GLsizei)q->w, (GLsizei)q->h, V[q->vorm].f, V[q->vorm].t, q->b); }
    if (trap > 1) glGenerateMipmap(doel);
    glTexParameteri(doel, GL_TEXTURE_MIN_FILTER, (GLint)q->min); glTexParameteri(doel, GL_TEXTURE_MAG_FILTER, (GLint)q->mag);
    glTexParameteri(doel, GL_TEXTURE_WRAP_S, (GLint)q->s); glTexParameteri(doel, GL_TEXTURE_WRAP_T, (GLint)q->t);
    if (trap > 1 && !q->d) glTexParameterf(doel, 0x84FE, 2.0f);  // schuin gezien blijft tekst op straat leesbaar
    free(q->b); q->b = NULL;
    atomic_store(&q->stand, KLAAR);
}
// 0 wit, 1 grijs, 2 grijs met lagen; 4 en 5 hetzelfde als 1 en 2, maar doorzichtig
static GLuint grijs(int soort) {
    if (s_grijs[soort]) return s_grijs[soort];
    const GLenum doel = soort == 2 || soort == 5 ? GL_TEXTURE_2D_ARRAY : GL_TEXTURE_2D;
    static const uint8_t N[4] = { 170, 168, 162, 255 }, L[4] = { 90, 100, 60, 0 }, W[4] = { 255, 255, 255, 255 };
    const uint8_t* G = soort > 3 ? L : N;
    glGenTextures(1, &s_grijs[soort]);
    glActiveTexture(GL_TEXTURE0 + 15); glBindTexture(doel, s_grijs[soort]);
    if (soort == 2 || soort == 5) glTexImage3D(doel, 0, GL_RGBA8, 1, 1, 1, 0, GL_RGBA, GL_UNSIGNED_BYTE, G);
    else glTexImage2D(doel, 0, GL_RGBA8, 1, 1, 0, GL_RGBA, GL_UNSIGNED_BYTE, soort ? G : W);
    glTexParameteri(doel, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    return s_grijs[soort];
}
GLuint plaat(int nr, int soort, bool gaten) {
    if (nr < 0 || nr >= PLATEN) return grijs(soort == 2 ? 2 : 0);
    Plaat* q = &s_p[nr];
    int n = NIETS;
    if (atomic_load(&q->stand) == KLAAR) return q->g;
    atomic_compare_exchange_strong(&q->stand, &n, GEVRAAGD);
    return grijs((soort == 2 ? 2 : 1) + (gaten ? 3 : 0));
}
bool plaat_er(int nr) { const int s = nr < 0 || nr >= PLATEN ? STUK : atomic_load(&s_p[nr].stand); return s == KLAAR || s == STUK; }
int platen_nog(void) {
    int n = 0;
    for (int i = 0; i < PLATEN; i++) { const int s = atomic_load(&s_p[i].stand); n += s == GEVRAAGD || s == GELEZEN; }
    return n;
}
void plaat_nu(int nr) {
    if (nr < 0 || nr >= PLATEN) return;
    if (atomic_load(&s_p[nr].stand) == NIETS) lees(nr);
    if (atomic_load(&s_p[nr].stand) == GELEZEN) kaart(&s_p[nr]);
}
bool platen_haal(void) {
    for (int i = 0; i < PLATEN; i++) if (atomic_load(&s_p[i].stand) == GEVRAAGD) { lees(i); return true; }
    return false;
}
bool platen_kaart(void) {
    for (int i = 0; i < PLATEN; i++) if (atomic_load(&s_p[i].stand) == GELEZEN) { kaart(&s_p[i]); return true; }
    return false;
}
