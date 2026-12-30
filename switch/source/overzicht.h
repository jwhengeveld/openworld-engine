// overzicht.json: één klein bestand met de nieuwste versie van het programma, de spelgegevens en elke stad.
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
    Deel programma, spel;
    Deel web, brewser;             // het echte spel (de lijst met zijn bestanden) en wat het draait, zie web.h
    char vast[41];                 // de vastgezette stand van de repository waar de gegevens bij horen, of leeg
} Overzicht;

extern Overzicht g_overzicht;
// Verwerkt overzicht.json of een oude cities.json (die heeft alleen steden). Geeft het aantal steden, of -1.
int overzicht_lees(const char* json);
// Kan dit programma het deel gebruiken?
bool overzicht_past(const char* vraagt);
