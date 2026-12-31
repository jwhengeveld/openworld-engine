// Eén beeld van het startscherm. Kent het toestel zelf niet, zodat switch/test dezelfde schermen op een computer kan doorlopen.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum {
    APP_DOOR = 0, APP_STOP,
    APP_TYP,        // open het toetsenbord met app_tekst erin; geef het antwoord aan app_getypt
    APP_HERSTART,   // sluit af en open de starter opnieuw
    APP_WEB,        // sluit af en open het spel (web.h)
    APP_EIGEN,      // speel de stad in app_eigen_map() met stadspel.h, en kom daarna terug
    APP_TEGEL,      // sluit af en open Sphaira (tegel.h)
} AppVraag;

typedef struct {
    bool netwerk;
    bool zelf_bijwerken;   // een nieuwere versie van het programma kan hier geopend worden
    bool weinig_geheugen;  // geopend vanuit het album
    const char* kaart;     // de map met alle homebrew, waar het spel in staat
    const char* starter;   // het bestand van dit programma, om naar terug te keren; NULL als er niets anders te openen is
} AppToestel;

// sd is de eigen map op de kaart, rom die met foto.565; roep daarna app_beeld aan voor elk beeld.
bool app_begin(const char* sd, const char* rom, AppToestel t);
// Rekent en tekent één beeld; dt is de echte tijd sinds het vorige. Wisselen doet de aanroeper.
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt);
const char* app_eigen_map(void);
void app_terug(const char* fout);   // na het spelen; fout: wat er misging, of NULL
const char* app_tekst(void);
void app_getypt(const char* tekst);
void app_einde(void);
