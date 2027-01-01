// Tekent de opgenomen stad: dezelfde shaders, platen en stoffen als game/engine/beeld/kaal/tekenaar.js, maar dan rechtstreeks.
#pragma once
#include "ruimte.h"
#include "vorm.h"

typedef struct {
    float M[16], bol[4];   // plaats, en een bol eromheen in de maten van het model zelf
    float R, hoog;         // tot hoe ver te zien; hoog: alleen bij de verre stad, hoe hoog de tegel is
    int32_t knip, tx, ty;  // tx, ty: de tegel van de verre stad, tx = 1e6 bij al het andere
    uint32_t stof, tot[KLASSEN];
    bool spiegel;          // binnenstebuiten gezet: de andere kant is voor
    float wereld[4];       // de bol op zijn plaats
    Vorm v;
} Ding;

typedef struct {
    float x, z, b, h;             // het gebied
    int32_t tx, ty, tb, th;       // en in tegels van 250 m
    int32_t (*vak)[2]; uint32_t vakken;
    char naam[64];
} Stad;
extern Stad g_stad;

// leest basis.bin; map is de map van de stad. Zet *p op de wegen, die leest verkeer.c verder.
bool schilder_begin(const char* map, Pak* p);
void schilder_einde(void);
// Elke keer een stukje: programma's vertalen en platen laden. Geeft 0..1 terug.
float schilder_klaarzetten(void);
bool ding_lees(Ding* d, Pak* p);
void ding_weg(Ding* d);

typedef struct { Plek oog, doel; float hoek, tijd; Plek speler; bool auto_; } Kijk;
// maat = beeldpunten van het scherm; schaal = deel daarvan waarin de stad wordt getekend
void schilder_beeld(const Kijk* k, int b, int h, int onder, float schaal);
// Alles hieronder tussen twee keer schilder_beeld: wat er deze keer bij komt.
void schilder_ding(const Ding* d);
void schilder_af(void);                    // tekent alles en zet het op het scherm
void schilder_af_vak(int vx, int vy, int vb, int vh);   // idem, maar naar een deelvak op het scherm (splitscreen)
bool schilder_platen(uint32_t stof);                     // alvast vragen wat hierbij hoort; true als alles er is
bool schilder_te_zien(float x, float y, float z, float r);
bool schilder_plek(float x, float y, float z, float* sx, float* sy);  // waar op het scherm van 1280 bij 720; false als het achter je ligt

// een plaatje van bijvoorbeeld welke tegels er staan
void schilder_masker(int tx, int ty, bool staat);
bool schilder_staat(int tx, int ty);
// Eén gedeelde waarde zetten, bijvoorbeeld uTime.
void schilder_waarde(const char* naam, int n, const float* v);

typedef struct { int keer, drie; } Telling;
extern Telling g_telling;
extern float g_grof;     // boven 1: klein spul eerder weg
