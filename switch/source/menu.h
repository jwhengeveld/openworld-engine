// Het startscherm en het pauzemenu.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum { TAB_STAD = 0, TAB_SPEL, TAB_SPELERS, TAB_BAAN, TAB_START, TAB_AANTAL } Tab;
typedef enum {
    MENU_NIETS = 0,
    MENU_START,      // begin met de keuze in g_keuze
    MENU_VERDER,     // ga door waar het spel was
    MENU_OPNIEUW,
    MENU_KOPPEL,     // open het systeemscherm voor controllers
    MENU_AFSLUITEN,
} MenuActie;
typedef struct { char stad[32]; int spel, baan, spelers; } Keuze;

extern Keuze g_keuze;

void menu_begin(void);
void menu_startscherm(Tab tab);
void menu_pauze(void);
void menu_melding(const char* kop, const char* tekst);
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
void menu_teken(void);
bool menu_is_pauze(void);
// De knoppen onderin tijdens het spelen.
void menu_spelhulp(bool lang);
