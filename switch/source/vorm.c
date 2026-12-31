// Zie vorm.h.
#include "vorm.h"
#include <stdlib.h>
#include <string.h>

bool vorm_lees(Vorm* v, Pak* p) {
    memset(v, 0, sizeof(*v));
    v->punten = pak_u32(p); v->n = pak_u32(p); v->stuks = pak_u32(p); v->lijn = pak_u32(p); v->ixb = pak_u32(p);
    v->rijen = pak_u32(p);
    if (v->rijen > RIJEN) { v->rijen = 0; p->fout = true; return false; }
    for (uint32_t i = 0; i < v->rijen && !p->fout; i++) {
        Rij* r = &v->rij[i];
        r->per_stuk = pak_u32(p); r->n = pak_u32(p);
        if (r->n > 8) { r->n = 0; p->fout = true; break; }
        for (uint32_t k = 0; k < r->n; k++) {
            Gegeven* g = &r->g[k];
            g->plek = pak_u32(p); g->soort = pak_u32(p); g->n = pak_u32(p); g->norm = pak_u32(p); g->heel = pak_u32(p); g->van = pak_u32(p);
        }
        uint32_t aantal;
        r->b = pak_rij(p, &aantal, &r->stap);
        r->bytes = aantal * r->stap;
        v->bytes += r->bytes;
    }
    if (v->ixb && !p->fout) {
        uint32_t aantal, stap;
        v->ix = pak_rij(p, &aantal, &stap);
        if (aantal != v->n || stap != v->ixb) p->fout = true;
        v->bytes += aantal * stap;
    }
    if (p->fout) vorm_weg(v);
    return !p->fout;
}
void vorm_kaart(Vorm* v) {
    if (v->vao) return;
    glGenVertexArrays(1, &v->vao);
    glBindVertexArray(v->vao);
    glGenBuffers(2, v->buf);
    uint32_t tot = 0;
    for (uint32_t i = 0; i < v->rijen; i++) tot += (v->rij[i].bytes + 15) & ~15u;
    glBindBuffer(GL_ARRAY_BUFFER, v->buf[0]);
    glBufferData(GL_ARRAY_BUFFER, tot, NULL, GL_STATIC_DRAW);
    uint32_t o = 0;
    for (uint32_t i = 0; i < v->rijen; i++) {
        Rij* r = &v->rij[i];
        glBufferSubData(GL_ARRAY_BUFFER, o, r->bytes, r->b);
        for (uint32_t k = 0; k < r->n; k++) {
            const Gegeven* g = &r->g[k];
            const void* bij = (const void*)(uintptr_t)(o + g->van);
            glEnableVertexAttribArray(g->plek);
            if (g->heel) glVertexAttribIPointer(g->plek, (GLint)g->n, g->soort, (GLsizei)r->stap, bij);
            else glVertexAttribPointer(g->plek, (GLint)g->n, g->soort, (GLboolean)g->norm, (GLsizei)r->stap, bij);
            if (r->per_stuk) glVertexAttribDivisor(g->plek, 1);
        }
        o += (r->bytes + 15) & ~15u;
        free(r->b); r->b = NULL;
    }
    if (v->ixb) {
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, v->buf[1]);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, v->n * v->ixb, v->ix, GL_STATIC_DRAW);
        free(v->ix); v->ix = NULL;
    }
    glBindVertexArray(0);
}
void vorm_weg(Vorm* v) {
    for (uint32_t i = 0; i < v->rijen; i++) free(v->rij[i].b);
    free(v->ix);
    if (v->vao) { glDeleteVertexArrays(1, &v->vao); glDeleteBuffers(2, v->buf); }
    memset(v, 0, sizeof(*v));
}
void vorm_teken(const Vorm* v, uint32_t n, uint32_t stuks) {
    static const GLenum SOORT[4] = { GL_TRIANGLES, GL_LINES, GL_LINE_STRIP, GL_POINTS };
    const GLenum s = SOORT[v->lijn & 3], t = v->ixb == 4 ? GL_UNSIGNED_INT : GL_UNSIGNED_SHORT;
    if (v->ixb && stuks) glDrawElementsInstanced(s, (GLsizei)n, t, NULL, (GLsizei)stuks);
    else if (v->ixb) glDrawElements(s, (GLsizei)n, t, NULL);
    else if (stuks) glDrawArraysInstanced(s, 0, (GLsizei)n, (GLsizei)stuks);
    else glDrawArrays(s, 0, (GLsizei)n);
}
