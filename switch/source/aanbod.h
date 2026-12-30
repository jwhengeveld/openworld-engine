// Het aanbod (aanbod.json, docs/AANBOD.md): de goedgekeurde steden, en per stad het lijstje switch/lijst.json uit haar
// repository. Alleen lezen en nakijken van tekst; ophalen doet net.c. Alles wat hier binnenkomt is tekst van buiten.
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
int aanbod_lees(const char* json, StadInfo* uit, int max);
// Vult een stad uit het aanbod aan met haar switch/lijst.json. Bij false is ze niet voor de Switch.
bool aanbod_lijstje(const char* json, StadInfo* s);
