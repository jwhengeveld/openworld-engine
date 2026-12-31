// Het aanbod (aanbod.json, docs/AANBOD.md): de goedgekeurde steden, en per pakket het lijstje switch/lijst.json uit
// zijn repository, waarin staat welke versie er is. Alleen lezen en nakijken van tekst; ophalen doet net.c. Alles wat hier binnenkomt is tekst van buiten.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include "steden.h"

#define AANBOD_BRON "https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/"
#define AANBOD_UITWIJK "https://jwhengeveld.github.io/openworld-engine/"
#define AANBOD_MAX_BYTES (256 * 1024)
#define LIJSTJE_MAX_BYTES 4096
#define LIJSTJE_FORMAAT 1

// Van 'pakket' in het aanbod naar de map switch/ met https. Alleen eigenaar/naam[@label], raw.githubusercontent.com
// en github.io; anders false en is uit leeg.
bool aanbod_basis(const char* pakket, char* uit, size_t maat);
// De steden uit aanbod.json; andere soorten en regels die niet deugen vallen weg. Geeft het aantal, of -1.
int aanbod_lees(const char* json, Stad* uit, int max);
// De versie uit switch/lijst.json van een pakket. Zonder zo'n lijstje is het pakket te gebruiken, maar niet vanzelf bij te werken.
void aanbod_eigen(const char* json, Stad* s);
bool aanbod_eigen_basis(const char* sw, const char* versie, char* uit, size_t maat);
bool aanbod_versie(const char* json, const char* id, char uit[16]);
// Tekst van buiten, afgekapt op een heel teken; met opmaak (< of >) telt hij niet.
bool aanbod_tekst(const char* waarde, char* uit, size_t maat);
