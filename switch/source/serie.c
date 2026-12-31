// Zie serie.h.
#include "serie.h"
#include "stukken.h"
#include <stdlib.h>
#include <string.h>

bool laag_lees(Laag* l, Pak* p) {
    l->stof = pak_u32(p); l->plek[0] = pak_u32(p); l->plek[1] = pak_u32(p);
    if (p->fout || !vorm_lees(&l->v, p)) return false;
    vorm_kaart(&l->v);
    glGenBuffers(1, &l->buf);
    glBindVertexArray(l->v.vao); glBindBuffer(GL_ARRAY_BUFFER, l->buf);
    for (GLuint c = 0; c < 5; c++) {
        const GLuint q = c < 4 ? l->plek[0] + c : l->plek[1];
        if (q > 15) continue;
        glEnableVertexAttribArray(q);
        glVertexAttribPointer(q, 4, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)(c * 16));
        glVertexAttribDivisor(q, 1);
    }
    glBindVertexArray(0);
    schilder_platen(l->stof);
    return true;
}
void serie_weg(Serie** s, int* n) {
    for (int i = 0; i < *n; i++) for (int k = 0; k < (*s)[i].lagen; k++) { vorm_weg(&(*s)[i].l[k].v); glDeleteBuffers(1, &(*s)[i].l[k].buf); }
    free(*s); *s = NULL; *n = 0;
}
Ding* rij_lees(Pak* p, int* n) {
    const uint32_t wil = pak_u32(p);
    *n = 0;
    Ding* d = wil < 256 && !p->fout ? calloc(wil + 1, sizeof(Ding)) : NULL;
    while (d && *n < (int)wil && ding_lees(&d[*n], p)) { vorm_kaart(&d[*n].v); schilder_platen(d[*n].stof); ++*n; }
    return d;
}
void rij_weg(Ding** d, int* n) { for (int i = 0; i < *n; i++) ding_weg(&(*d)[i]); free(*d); *d = NULL; *n = 0; }

float* serie_plek(Serie* s) { return s->n < TEGELIJK ? s->rij + PER * s->n++ : NULL; }
void serie_teken(Serie* s, bool glas) {
    static const float EEN[16] = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 };
    for (int k = 0; s->n && k < s->lagen; k++) {
        Laag* l = &s->l[k];
        if ((l->glas == 1) != glas || !schilder_stof(l->stof)) continue;
        schilder_plaats(EEN, false);
        glBindVertexArray(l->v.vao);
        glBindBuffer(GL_ARRAY_BUFFER, l->buf);
        glBufferData(GL_ARRAY_BUFFER, s->n * PER * 4, s->rij, GL_STREAM_DRAW);
        vorm_teken(&l->v, l->v.n, (uint32_t)s->n);
        g_telling.keer++; g_telling.drie += (int)l->v.n / 3 * s->n;
    }
}
void los_teken(const Ding* d, const float* M) {
    if (!schilder_stof(d->stof)) return;
    schilder_plaats(M, false);
    glBindVertexArray(d->v.vao);
    vorm_teken(&d->v, d->v.n, 0);
    g_telling.keer++; g_telling.drie += (int)d->v.n / 3;
}
