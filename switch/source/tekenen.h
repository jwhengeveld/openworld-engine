// Alles wat op het scherm komt, met OpenGL ES 2.0. Het verwisselen van beeld gebeurt in main.c.
#pragma once
#include <stdbool.h>
#include "wereld.h"

#define SCREEN_W 1280
#define SCREEN_H 720

typedef struct { float r, g, b, a; } Kleur;
#define RGB(hex) ((Kleur){(((hex) >> 16) & 255) / 255.0f, (((hex) >> 8) & 255) / 255.0f, ((hex) & 255) / 255.0f, 1.0f})

bool tekenen_begin(void);
// Zet een stad om naar vaste blokken op de videokaart.
bool tekenen_wereld(const Wereld* w);
// De baan uit g_route; haalt de vorige weg.
void tekenen_route(void);
// Hoeveel beeldpunten het scherm nu heeft: 1280 bij 720 in de hand, 1920 bij 1080 in de houder. Al het platte werk
// blijft in SCREEN_W bij SCREEN_H rekenen. onder = hoeveel regels er onderin het venster ongebruikt blijven.
void tekenen_maat(int b, int h, int onder);
// De wereld, voor elke speler een vak. Begint een nieuw vlak voor het platte werk.
void tekenen_spel(void);
void beeld_vak(int speler, float uit[4]);
// Een leeg vlak in één kleur, voor het startscherm.
void tekenen_leeg(Kleur k);
// Zet al het platte werk op het scherm. Eén keer per beeld, als laatste.
void tekenen_klaar(void);
void tekenen_wacht(void);    // wacht tot de videokaart klaar is, om te meten
void tekenen_telling(int* opdrachten, int* punten);

// De kleur van een kart, ook voor het startscherm.
Kleur kart_kleur(int i);

// ---- plat werk, in beeldpunten vanaf linksboven ----
void ui_rect(float x, float y, float w, float h, Kleur k);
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

// ---- kaart van een stad, van boven ----
enum { KAART_SPEL = 0, KAART_MENU, KAARTEN };
void kaart_maak(int welke, const Wereld* w);   // NULL haalt hem weg
bool kaart_er(int welke);
// In het vlak x, y, b, h, met (mx, mz) in het midden en schaal beeldpunten per meter.
void ui_kaart(int welke, float x, float y, float b, float h, float mx, float mz, float schaal);
