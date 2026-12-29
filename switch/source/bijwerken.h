// Houdt het programma, de spelgegevens en de steden op het toestel vanzelf bij. Werkt alleen in het startscherm: tijdens
// het rijden wordt er niets opgehaald. Kent geen schermen; menu.c laat zien wat hier gebeurt.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "net.h"

#define BIJ_VANZELF_TOT (10u * 1024 * 1024)  // meer dan dit samen wordt eerst gevraagd

typedef enum { BIJ_WACHT = 0, BIJ_BEZIG, BIJ_KLAAR, BIJ_MIS } BijStand;
typedef struct { NetTaak taak; char id[32], naam[48], versie[16]; uint32_t grootte; BijStand stand; char fout[96]; } BijDeel;
typedef enum { MELDING_NIETS = 0, MELDING_LIJST, MELDING_STAD, MELDING_SPEL, MELDING_PROGRAMMA } BijMelding;

// zelf = dit programma kan een nieuwere versie van zichzelf openen (dus via het homebrew-menu, niet als losse tegel)
void bijwerken_begin(const char* sd, bool zelf);
bool bijwerken_kan_zelf(void);
// Zoekt opnieuw. false als er geen netwerk is of er al iets loopt.
bool bijwerken_zoek(void);
// Elk beeld van het startscherm. vanzelf = de instelling; geeft wat er net klaar is.
BijMelding bijwerken_stap(bool vanzelf);
// Zet het ophalen stil: er begint een spel, of iemand wil zelf iets ophalen.
void bijwerken_wijk(void);

int bijwerken_aantal(void);
const BijDeel* bijwerken_deel(int i);
uint32_t bijwerken_samen(void);       // bytes die nog wachten
bool bijwerken_vraagt(void);          // er wacht te veel om het zonder vragen te doen
void bijwerken_antwoord(bool ja);
bool bijwerken_loopt(void);
bool bijwerken_zocht(bool* gelukt);   // er is gezocht, en of dat gelukt is
const char* bijwerken_klaar_programma(void);  // versie die bij de volgende start opent, of leeg
