// Wat de speler gekozen heeft. Wordt bewaard op de SD-kaart, zodat alles de volgende keer hetzelfde staat.
#pragma once
#include <stdbool.h>

typedef struct {
    char stad[32];
    bool vanzelf;    // vanzelf bijwerken
    bool brewser;    // altijd via Brewser spelen, met alle spellen
} Keuze;
extern Keuze g_keuze;

void keuze_lees(const char* sd);
void keuze_bewaar(void);      // schrijft alleen als er iets veranderd is
