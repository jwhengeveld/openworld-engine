// Modellen die elk beeld op andere plekken staan, zoals bakken van een tram of trein: één model, en per keer een plaats en vier losse getallen.
#pragma once
#include "schilder.h"

#define PER 20           // plaats (16) en vier losse getallen
#define TEGELIJK 160
typedef struct { uint32_t stof, glas, plek[2]; Vorm v; GLuint buf; } Laag;
typedef struct { Laag l[3]; int lagen, n; bool aan; float rij[TEGELIJK * PER]; } Serie;

bool laag_lees(Laag* l, Pak* p);
void serie_weg(Serie** s, int* n);
float* serie_plek(Serie* s);               // plaats en getallen van het volgende exemplaar; NULL als het vol is
void serie_teken(Serie* s, bool glas);

// een paar losse modellen achter elkaar
Ding* rij_lees(Pak* p, int* n);
void rij_weg(Ding** d, int* n);
void los_teken(const Ding* d, const float* M);
