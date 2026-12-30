// overzicht.json: één klein bestand met de nieuwste versie van dit programma, van het spel en van Brewser.
#pragma once
#include <stdbool.h>
#include <stdint.h>

typedef struct {
    bool er;                       // staat erin en klopt
    char versie[16], sha256[65], pad[160];
    char vraagt[16];               // vanaf deze versie van het programma te gebruiken; leeg = altijd
    uint32_t grootte;
} Deel;
typedef struct {
    Deel programma;
    Deel web, brewser;             // het spel (de lijst met zijn bestanden) en wat het draait, zie web.h
    Deel sphaira;                  // maakt een tegel op het beginscherm, zie tegel.h
    char vast[41];                 // de vastgezette stand van de repository waar de gegevens bij horen, of leeg
} Overzicht;

extern Overzicht g_overzicht;
bool overzicht_lees(const char* json);
// Kan dit programma het deel gebruiken?
bool overzicht_past(const char* vraagt);
