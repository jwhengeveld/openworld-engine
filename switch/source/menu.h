// Het startscherm: stad kiezen, extra's aanzetten, ophalen, bijwerken en openen.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum { TAB_STAD = 0, TAB_START, TAB_EXTRA, TAB_TOESTEL, TAB_AANTAL } Tab;
typedef enum {
    MENU_NIETS = 0,
    MENU_TYP,        // vraag het adres van een eigen bron
    MENU_HERSTART,   // de nieuwe versie openen
    MENU_WEB,        // het spel openen in Brewser; alles staat klaar
    MENU_EIGEN,      // de stad openen in dit programma zelf
    MENU_TEGEL,      // Sphaira openen
    MENU_AFSLUITEN,
} MenuActie;

// kan_openen = dit programma kan een ander programma openen; weinig = geopend vanuit het album
void menu_begin(const char* sd, bool kan_openen, bool weinig);
void menu_tab(Tab tab);
void menu_melding(const char* kop, const char* tekst);
void menu_zoek(void);              // zoek opnieuw naar steden en updates
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
void menu_teken(void);
void menu_ververs(void);           // kijk opnieuw wat er op de kaart staat
const char* menu_zoekvraag(void);  // waarmee het spel opent
