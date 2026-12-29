// Eén beeld van het hele programma: startscherm, spel of pauze. Kent het toestel zelf niet, zodat switch/test
// dezelfde schermen op een computer kan doorlopen.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum { APP_DOOR = 0, APP_STOP, APP_KOPPEL } AppVraag;

// sd en rom zijn de mappen met cities/ erin; roep daarna app_beeld aan voor elk beeld.
bool app_begin(const char* sd, const char* rom, bool netwerk);
// Rekent en tekent één beeld. Wisselen van beeld doet de aanroeper.
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
void app_koppel_mislukt(void);
void app_einde(void);
