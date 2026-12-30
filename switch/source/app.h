// Eén beeld van het hele programma: startscherm, spel of pauze. Kent het toestel zelf niet, zodat switch/test
// dezelfde schermen op een computer kan doorlopen.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum {
    APP_DOOR = 0, APP_STOP,
    APP_KOPPEL,     // open het systeemscherm voor controllers
    APP_TYP,        // open het toetsenbord met app_tekst erin; geef het antwoord aan app_getypt
    APP_HERSTART,   // sluit af en open de starter opnieuw
    APP_WEB,        // sluit af en open het echte spel (web.h)
} AppVraag;

typedef struct {
    bool netwerk;
    bool zelf_bijwerken;   // een nieuwere versie van het programma kan hier geopend worden
    bool weinig_geheugen;  // geopend vanuit het album
    const char* kaart;     // de map met alle homebrew, waar het echte spel in staat
    const char* starter;   // het bestand van dit programma, om naar terug te keren; NULL als er niets anders te openen is
    const char* oude_steden;  // steden uit het geïnstalleerde programma van vóór 2.1; anders NULL
} AppToestel;

// sd en rom zijn de mappen met cities/ erin; roep daarna app_beeld aan voor elk beeld.
bool app_begin(const char* sd, const char* rom, AppToestel t);
// Rekent en tekent één beeld; dt is de echte tijd sinds het vorige, ook als dat lang was. Wisselen doet de aanroeper.
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
void app_koppel_mislukt(void);
const char* app_tekst(void);
void app_getypt(const char* tekst);
// Het toestel ging in of uit de houder: b bij h beeldpunten, met onder ongebruikte regels.
void app_maat(int b, int h, int onder);
void app_einde(void);
