// Het startscherm en het pauzemenu.
#pragma once
#include <stdbool.h>
#include "invoer.h"
#include "keuze.h"

typedef enum { TAB_STAD = 0, TAB_SPEL, TAB_SPELERS, TAB_BAAN, TAB_START, TAB_EXTRA, TAB_TOESTEL, TAB_AANTAL } Tab;
typedef enum {
    MENU_NIETS = 0,
    MENU_START,      // begin met de keuze in g_keuze
    MENU_VERDER,     // ga door waar het spel was
    MENU_OPNIEUW,
    MENU_KOPPEL,     // open het systeemscherm voor controllers
    MENU_TYP,        // vraag het adres van een eigen bron
    MENU_MEETRIT,
    MENU_HERSTART,   // de nieuwe versie openen
    MENU_WEB,        // het echte spel openen; alles staat klaar
    MENU_AFSLUITEN,
} MenuActie;

void menu_begin(const char* sd, const char* rom, bool weinig_geheugen);
void menu_startscherm(Tab tab);
void menu_pauze(void);
void menu_einde(const char* uitslag);          // als pauze, maar het spel is afgelopen
void menu_melding(const char* kop, const char* tekst);
void menu_zoek(void);                          // zoek opnieuw naar updates
void menu_meten_mag(void);                     // laat de rijen om te meten zien
void menu_spel_weg(void);                      // er loopt geen spel meer om naar terug te gaan
void menu_rust(void);                          // wacht tot de kaart in de achtergrond klaar is
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
bool menu_wil_opnieuw(void);
bool menu_op_web(void);                        // staat de aanwijzer op het echte spel?
void menu_web_mag(bool kan_openen);             // kan dit programma een ander programma openen?
const char* menu_zoekvraag(void);              // waarmee het echte spel opent
void menu_teken(void);
bool menu_is_pauze(void);
void menu_laden(bool meetrit);
void menu_ritbalk(int spelers, float rest);
// De knoppen onderin tijdens het spelen.
void menu_spelhulp(bool lang);
