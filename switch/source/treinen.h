// De treinen die door de stad rijden: volgens een vaste ronde, met een stop bij de perrons. De overwegen gaan op tijd dicht.
#pragma once
#include "treinstel.h"

typedef struct { bool er, mijn; int spoor, type, n; float s, v, open, lang, regel, hendel; BakStand kop; } Trein;
extern Trein g_mijn;                       // de trein die de speler rijdt

void treinen_begin(void);
void treinen_stap(float dt);
void treinen_teken(void);
float treinen_tijd(void);
int treinen_dozen(float (*uit)[4], int max);        // waar het verkeer voor wacht: elk spoor van een dichte overweg
float treinen_bel(void);                    // 0..1: hoe hard je de bel van een overweg hoort
void trein_neem(const TreinRit* r, float s);        // treinen die in de weg kunnen zitten rijden zolang niet
void trein_los(void);
float trein_mag(int spoor, float s);                // hoe hard het hier mag
