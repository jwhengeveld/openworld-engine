// Het programma dat je installeert is ook de starter. Nieuwe versies komen in <sd>/programma/ en de starter opent
// de nieuwste goede. Het geïnstalleerde bestand zelf wordt nooit aangeraakt en is dus altijd de laatste reserve.
//
//   programma/nieuw.nro   opgehaald en nagekeken, wordt bij de volgende start in gebruik genomen
//   programma/spel.nro    de versie die nu gebruikt wordt
//   programma/vorige.nro  de versie daarvoor
//   programma/proef.txt   deze versie heeft nog niet laten zien dat hij werkt: <versie> <aantal keer begonnen>
//   programma/slecht.txt  versies die niet wilden starten; die komen niet nog eens
#pragma once
#include <stdbool.h>
#include <stddef.h>

#ifndef VERSIE
#define VERSIE "0.0.0"
#endif
#define NRO_MAX_BYTES (32u * 1024 * 1024)
#define PROEF_KEER 2  // zo vaak mag een nieuwe versie beginnen zonder dat er een beeld komt

// Zet een opgehaalde versie klaar, ruimt op en kiest wat er moet starten. Geeft true met het pad van de .nro in uit,
// of false als dit programma zelf verder moet. Roep dit aan voordat er iets anders geopend is.
bool starter_kies(const char* sd, const char* eigen, char* uit, size_t maat);
// Deze versie werkt: hij heeft beeld en leest de knoppen.
void starter_goed(const char* sd);
bool starter_slecht(const char* sd, const char* versie);
// De versie die in een .nro staat (uit de NACP erin). false als het geen heel .nro-bestand is.
bool nro_versie(const char* pad, char uit[16]);
// Waar de romfs in een .nro begint, of -1. Voor de steden van een geïnstalleerd programma van vóór 2.1.
long long nro_romfs(const char* pad);
// Plek voor het halve bestand; maakt de map.
bool starter_klaar_voor(const char* sd, char* half, size_t maat);
// Neemt het nagekeken halve bestand op als nieuw.nro. De versie in het bestand moet kloppen met wat er beloofd was.
bool starter_zet_klaar(const char* sd, const char* versie, const char* sha256);
// De versie van nieuw.nro, of leeg.
void starter_wacht(const char* sd, char uit[16]);
