// Wat de speler gekozen heeft. Wordt bewaard op de SD-kaart, zodat alles de volgende keer hetzelfde staat.
#pragma once
#include <stdbool.h>

typedef struct {
    char stad[32], spel_id[16];
    int spel;                 // nummer in g_sg.spellen, hoort bij spel_id
    int baan, spelers;        // baan = nummer in de lijst van de stad
    bool trillen, vanzelf;    // vanzelf bijwerken
    bool echt;                // het echte spel in plaats van een spel uit dit programma (web.h)
} Keuze;
extern Keuze g_keuze;

void keuze_lees(const char* sd);
void keuze_bewaar(void);      // schrijft alleen als er iets veranderd is
void keuze_pas(void);         // zoekt het spel weer op nadat de spelgegevens veranderd zijn
