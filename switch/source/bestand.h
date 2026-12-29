// Kleine hulpen voor bestanden op de SD-kaart. Hernoemen over een bestaand bestand kan daar niet.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

long bestand_maat(const char* pad);                          // -1 als het er niet is
bool bestand_lees(const char* pad, char* uit, size_t maat);  // tekst; false als hij er niet is of niet past
bool bestand_schrijf(const char* pad, const char* tekst);    // via een tijdelijk bestand
bool bestand_sha256(const char* pad, char hex[65]);
void map_voor(const char* pad);                              // maakt alle mappen in het pad
// Zet half op de plek van doel. Mislukt het, dan blijft doel zoals het was.
bool bestand_wissel(const char* half, const char* doel);
// Herstelt wat bestand_wissel achterliet als de stroom uitviel.
void bestand_herstel(const char* doel);
// Vrije ruimte in bytes, of -1 als dat niet te zeggen is.
long long ruimte_vrij(const char* map);
