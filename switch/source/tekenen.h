// Alles wat op het scherm komt, met OpenGL ES 2.0: vlakken, letters en één foto. Het verwisselen van beeld gebeurt in main.c.
#pragma once
#include <stdbool.h>

#define SCREEN_W 1280
#define SCREEN_H 720
#define FOTO_B 960
#define FOTO_H 540

typedef struct { float r, g, b, a; } Kleur;
#define RGB(hex) ((Kleur){(((hex) >> 16) & 255) / 255.0f, (((hex) >> 8) & 255) / 255.0f, ((hex) & 255) / 255.0f, 1.0f})

// rom = de map met foto.565; zonder die foto werkt alles ook.
bool tekenen_begin(const char* rom);
// Hoeveel beeldpunten het scherm nu heeft: 1280 bij 720 in de hand, 1920 bij 1080 in de houder. Alles blijft in SCREEN_W
// bij SCREEN_H rekenen. onder = hoeveel regels er onderin het venster ongebruikt blijven.
void tekenen_maat(int b, int h, int onder);
// Begint een beeld in één kleur.
void tekenen_leeg(Kleur k);
// Begint een beeld bovenop wat er al getekend is.
void tekenen_erover(void);
void tekenen_maten(int* b, int* h, int* onder);
// Zet alles op het scherm. Eén keer per beeld, als laatste.
void tekenen_klaar(void);

// ---- plat werk, in beeldpunten vanaf linksboven ----
void ui_rect(float x, float y, float w, float h, Kleur k);
void ui_verloop(float x, float y, float w, float h, Kleur boven, Kleur onder);
void ui_afgerond(float x, float y, float w, float h, float r, Kleur k);
void ui_kader(float x, float y, float w, float h, float r, float dik, Kleur k);
void ui_pil(float x, float y, float w, float h, Kleur k);
void ui_driehoek(float x0, float y0, float x1, float y1, float x2, float y2, Kleur k);
void ui_lijn(float x0, float y0, float x1, float y1, float dik, Kleur k);
void ui_rond(float x, float y, float straal, Kleur k);
// maat = grootte van één stip; een hoofdletter is 7 stippen hoog
void ui_tekst(float x, float y, int maat, Kleur k, const char* s);
float ui_breedte(int maat, const char* s);
// Breekt af op spaties en geeft de y onder de laatste regel.
float ui_blok(float x, float y, float breed, int maat, Kleur k, const char* s);
// Als ui_tekst, maar kort in met puntjes als het niet past.
void ui_tekst_in(float x, float y, float breed, int maat, Kleur k, const char* s);
// De foto in dit vlak, onder al het andere. false als hij er niet is.
// Een stuk (u0, v0) tot (u1, v1) van een plaat uit de videokaart, onder al het andere. Hooguit twee per beeld.
void ui_plaat(unsigned plaat, float x, float y, float b, float h, float u0, float v0, float u1, float v1);
bool ui_foto(float x, float y, float b, float h);
