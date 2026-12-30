// Zoekt wat er nieuw is en houdt dit programma zelf bij. Het spel en de pakketten haalt menu.c op, met web.h.
// Kent geen schermen; menu.c laat zien wat hier gebeurt.
#pragma once
#include <stdbool.h>
#include "net.h"

typedef enum { BIJ_NIETS = 0, BIJ_WACHT, BIJ_BEZIG, BIJ_KLAAR, BIJ_MIS } BijStand;
typedef enum { MELDING_NIETS = 0, MELDING_LIJST, MELDING_PROGRAMMA } BijMelding;

// zelf = dit programma kan een nieuwere versie van zichzelf openen
void bijwerken_begin(const char* sd, bool zelf);
// Zoekt opnieuw. false als er geen netwerk is of er al iets loopt.
bool bijwerken_zoek(void);
// Elk beeld van het startscherm. vanzelf = de instelling; geeft wat er net klaar is.
BijMelding bijwerken_stap(bool vanzelf);
// Haalt de nieuwe versie van het programma ook op als vanzelf uit staat.
void bijwerken_nu(void);
// Zet het ophalen stil: iemand wil zelf iets ophalen. Daarna gaat het vanzelf verder.
void bijwerken_wijk(void);

BijStand bijwerken_stand(void);       // van de nieuwe versie van dit programma
const char* bijwerken_versie(void);
const char* bijwerken_fout(void);
bool bijwerken_zocht(bool* gelukt);   // er is gezocht, en of dat gelukt is
const char* bijwerken_klaar_programma(void);  // versie die bij de volgende start opent, of leeg
