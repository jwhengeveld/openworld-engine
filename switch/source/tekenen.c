#include "tekenen.h"
#include <GLES2/gl2.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "letters.h"
#include "wiskunde.h"

#define MAX_UI 120000
#define RONDES 3            // het beeld van nu schrijft niet in een blok dat de videokaart nog leest

typedef struct { float x, y; uint8_t k[4]; } UIVtx;
static UIVtx s_ui[MAX_UI];
static int s_ui_n = 0;
static uint8_t kb(float v) { return (uint8_t)(clampf(v, 0.0f, 1.0f) * 255.0f + 0.5f); }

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
void ui_verloop(float x, float y, float w, float h, Kleur boven, Kleur onder) {
    if (s_ui_n + 6 > MAX_UI) return;
    const uint8_t b[4] = { kb(boven.r), kb(boven.g), kb(boven.b), kb(boven.a) };
    const uint8_t o[4] = { kb(onder.r), kb(onder.g), kb(onder.b), kb(onder.a) };
    UIVtx* v = &s_ui[s_ui_n];
    v[0].x = x;     v[0].y = y;     memcpy(v[0].k, b, 4);
    v[1].x = x + w; v[1].y = y;     memcpy(v[1].k, b, 4);
    v[2].x = x + w; v[2].y = y + h; memcpy(v[2].k, o, 4);
    v[3].x = x;     v[3].y = y;     memcpy(v[3].k, b, 4);
    v[4].x = x + w; v[4].y = y + h; memcpy(v[4].k, o, 4);
    v[5].x = x;     v[5].y = y + h; memcpy(v[5].k, o, 4);
    s_ui_n += 6;
}
void ui_afgerond(float x, float y, float w, float h, float r, Kleur k) {
    if (w <= 0 || h <= 0) return;
    if (r > w * 0.5f) r = w * 0.5f;
    if (r > h * 0.5f) r = h * 0.5f;
    if (r < 1.0f) { ui_rect(x, y, w, h, k); return; }
    ui_rect(x + r, y, w - 2.0f * r, h, k);
    ui_rect(x, y + r, r, h - 2.0f * r, k);
    ui_rect(x + w - r, y + r, r, h - 2.0f * r, k);
    static const int N = 5;
    const float cx[4] = { x + w - r, x + r, x + r, x + w - r };
    const float cy[4] = { y + r, y + r, y + h - r, y + h - r };
    const float a0[4] = { -PI_F * 0.5f, PI_F, PI_F * 0.5f, 0.0f };
    for (int c = 0; c < 4; c++) {
        for (int i = 0; i < N; i++) {
            const float a = a0[c] + (float)i * (PI_F * 0.5f) / N;
            const float b = a0[c] + (float)(i + 1) * (PI_F * 0.5f) / N;
            ui_driehoek(cx[c], cy[c], cx[c] + cosf(a) * r, cy[c] + sinf(a) * r, cx[c] + cosf(b) * r, cy[c] + sinf(b) * r, k);
        }
    }
}
void ui_kader(float x, float y, float w, float h, float r, float dik, Kleur k) {
    if (w <= 0 || h <= 0 || dik <= 0) return;
    if (r > w * 0.5f) r = w * 0.5f;
    if (r > h * 0.5f) r = h * 0.5f;
    if (r < 1.0f) {
        ui_rect(x, y, w, dik, k);
        ui_rect(x, y + h - dik, w, dik, k);
        ui_rect(x, y, dik, h, k);
        ui_rect(x + w - dik, y, dik, h, k);
        return;
    }
    ui_rect(x + r, y, w - 2.0f * r, dik, k);
    ui_rect(x + r, y + h - dik, w - 2.0f * r, dik, k);
    ui_rect(x, y + r, dik, h - 2.0f * r, k);
    ui_rect(x + w - dik, y + r, dik, h - 2.0f * r, k);
    static const int N = 5;
    const float cx[4] = { x + w - r, x + r, x + r, x + w - r };
    const float cy[4] = { y + r, y + r, y + h - r, y + h - r };
    const float a0[4] = { -PI_F * 0.5f, PI_F, PI_F * 0.5f, 0.0f };
    for (int c = 0; c < 4; c++) {
        for (int i = 0; i < N; i++) {
            const float a = a0[c] + (float)i * (PI_F * 0.5f) / N;
            const float b = a0[c] + (float)(i + 1) * (PI_F * 0.5f) / N;
            ui_lijn(cx[c] + cosf(a) * (r - dik * 0.5f), cy[c] + sinf(a) * (r - dik * 0.5f),
                    cx[c] + cosf(b) * (r - dik * 0.5f), cy[c] + sinf(b) * (r - dik * 0.5f), dik, k);
        }
    }
}
void ui_pil(float x, float y, float w, float h, Kleur k) { ui_afgerond(x, y, w, h, h * 0.5f, k); }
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


// ---- op het scherm ----
static GLuint s_prog2d, s_progfoto, s_vbo[RONDES], s_vbo_foto, s_foto;
static GLint s_uScherm, s_uDeel;
static int s_ronde = 0;
static int s_y = 0;                              // onderste beeldregel die gebruikt wordt, zie tekenen_maat
static int s_b = SCREEN_W, s_h = SCREEN_H;       // echte beeldpunten van het scherm nu
static struct { bool op; float x, y, b, h; } s_plek;
static struct { GLuint g; float x, y, b, h, u[4]; } s_plaat[2]; static int s_platen;
static GLuint s_progplaat; static GLint s_uStuk;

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
// De foto staat als kale punten in de romfs (switch/tools/foto.py), zodat er geen lezer voor JPEG of PNG nodig is.
static void lees_foto(const char* rom) {
    char p[96];
    snprintf(p, sizeof(p), "%s/foto.565", rom);
    FILE* f = fopen(p, "rb");
    uint8_t* d = f ? malloc(FOTO_B * FOTO_H * 2) : NULL;
    if (d && fread(d, 2, FOTO_B * FOTO_H, f) == FOTO_B * FOTO_H) {
        glGenTextures(1, &s_foto);
        glBindTexture(GL_TEXTURE_2D, s_foto);
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGB, FOTO_B, FOTO_H, 0, GL_RGB, GL_UNSIGNED_SHORT_5_6_5, d);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
    }
    free(d);
    if (f) fclose(f);
}
bool tekenen_begin(const char* rom) {
    s_prog2d = maak_prog(
        "attribute vec2 aPos; attribute vec4 aCol; uniform vec2 uScherm; varying vec4 vCol;"
        "void main(){ vec2 p = aPos / uScherm * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vCol = aCol; }",
        "precision mediump float; varying vec4 vCol; void main(){ gl_FragColor = vCol; }", "aPos", "aCol");
    // uDeel = het stuk van de foto dat in beeld is, zodat hij nooit uitgerekt wordt; de eerste rij van de foto is de bovenste
    s_progfoto = maak_prog(
        "attribute vec2 aPos; uniform vec2 uDeel; varying vec2 vPlek;"
        "void main(){ gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); vPlek = vec2(0.5) + (vec2(aPos.x, 1.0 - aPos.y) - 0.5) * uDeel; }",
        "precision mediump float; varying highp vec2 vPlek; uniform sampler2D uBeeld; void main(){ gl_FragColor = texture2D(uBeeld, vPlek); }", "aPos", NULL);
    if (!s_prog2d) return false;
    s_uScherm = glGetUniformLocation(s_prog2d, "uScherm");
    glGenBuffers(RONDES, s_vbo);
    for (int i = 0; i < RONDES; i++) {
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo[i]);
        glBufferData(GL_ARRAY_BUFFER, sizeof(s_ui), NULL, GL_STREAM_DRAW);
    }
    s_progplaat = maak_prog(
        "attribute vec2 aPos; uniform vec4 uStuk; varying vec2 vPlek;"
        "void main(){ gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0); vPlek = mix(uStuk.xy, uStuk.zw, vec2(aPos.x, 1.0 - aPos.y)); }",
        "precision mediump float; varying highp vec2 vPlek; uniform sampler2D uBeeld;"
        "void main(){ vec2 r = step(vec2(0.0), vPlek) * step(vPlek, vec2(1.0)); gl_FragColor = vec4(mix(vec3(0.867, 0.886, 0.839), texture2D(uBeeld, vPlek).rgb, r.x * r.y), 1.0); }", "aPos", NULL);
    if (s_progplaat) s_uStuk = glGetUniformLocation(s_progplaat, "uStuk");
    if (!s_progfoto) return true;
    static const float HEEL[12] = {0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1};
    s_uDeel = glGetUniformLocation(s_progfoto, "uDeel");
    glGenBuffers(1, &s_vbo_foto);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo_foto);
    glBufferData(GL_ARRAY_BUFFER, sizeof(HEEL), HEEL, GL_STATIC_DRAW);
    lees_foto(rom);
    return true;
}
void tekenen_maat(int b, int h, int onder) { s_b = b; s_h = h; s_y = onder; }
void tekenen_maten(int* b, int* h, int* onder) { *b = s_b; *h = s_h; *onder = s_y; }
void tekenen_erover(void) {
    s_ronde = (s_ronde + 1) % RONDES;
    s_ui_n = 0;
    s_plek.op = false; s_platen = 0;
}
void tekenen_leeg(Kleur k) {
    tekenen_erover();
    glDisable(GL_SCISSOR_TEST);
    glViewport(0, s_y, s_b, s_h);
    glClearColor(k.r, k.g, k.b, 1.0f);
    glClear(GL_COLOR_BUFFER_BIT);
}
void ui_plaat(unsigned plaat, float x, float y, float b, float h, float u0, float v0, float u1, float v1) {
    if (s_platen == 2 || !plaat || !s_progplaat) return;
    s_plaat[s_platen].g = plaat; s_plaat[s_platen].x = x; s_plaat[s_platen].y = y; s_plaat[s_platen].b = b; s_plaat[s_platen].h = h;
    const float u[4] = { u0, v0, u1, v1 };
    memcpy(s_plaat[s_platen++].u, u, sizeof(u));
}
bool ui_foto(float x, float y, float b, float h) {
    if (!s_foto) return false;
    s_plek.op = true; s_plek.x = x; s_plek.y = y; s_plek.b = b; s_plek.h = h;
    return true;
}
void tekenen_klaar(void) {
    const float px = (float)s_b / SCREEN_W, py = (float)s_h / SCREEN_H;
    glDisable(GL_DEPTH_TEST); glDisable(GL_CULL_FACE); glDisable(GL_BLEND);
    glEnableVertexAttribArray(0);
    if (s_plek.op) {
        const float vorm = s_plek.b / s_plek.h, foto = (float)FOTO_B / FOTO_H;
        glViewport((int)(s_plek.x * px), s_y + (int)((SCREEN_H - s_plek.y - s_plek.h) * py), (int)(s_plek.b * px), (int)(s_plek.h * py));
        glDisableVertexAttribArray(1);
        glUseProgram(s_progfoto);
        glUniform2f(s_uDeel, vorm < foto ? vorm / foto : 1.0f, vorm < foto ? 1.0f : foto / vorm);
        glBindTexture(GL_TEXTURE_2D, s_foto);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_foto);
        glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 8, (void*)0);
        glDrawArrays(GL_TRIANGLES, 0, 6);
    }
    for (int i = 0; i < s_platen; i++) {
        glViewport((int)(s_plaat[i].x * px), s_y + (int)((SCREEN_H - s_plaat[i].y - s_plaat[i].h) * py), (int)(s_plaat[i].b * px), (int)(s_plaat[i].h * py));
        glDisableVertexAttribArray(1);
        glUseProgram(s_progplaat);
        glUniform4f(s_uStuk, s_plaat[i].u[0], s_plaat[i].u[1], s_plaat[i].u[2], s_plaat[i].u[3]);
        glBindTexture(GL_TEXTURE_2D, s_plaat[i].g);
        glBindBuffer(GL_ARRAY_BUFFER, s_vbo_foto);
        glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, 8, (void*)0);
        glDrawArrays(GL_TRIANGLES, 0, 6);
    }
    glViewport(0, s_y, s_b, s_h);
    glEnable(GL_BLEND); glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    glEnableVertexAttribArray(1);
    glUseProgram(s_prog2d);
    glUniform2f(s_uScherm, (float)SCREEN_W, (float)SCREEN_H);
    glBindBuffer(GL_ARRAY_BUFFER, s_vbo[s_ronde]);
    glVertexAttribPointer(0, 2, GL_FLOAT, GL_FALSE, sizeof(UIVtx), (void*)0);
    glVertexAttribPointer(1, 4, GL_UNSIGNED_BYTE, GL_TRUE, sizeof(UIVtx), (void*)offsetof(UIVtx, k));
    glBufferSubData(GL_ARRAY_BUFFER, 0, (GLsizeiptr)((size_t)s_ui_n * sizeof(UIVtx)), s_ui);
    glDrawArrays(GL_TRIANGLES, 0, s_ui_n);
    glDisable(GL_BLEND);
}
