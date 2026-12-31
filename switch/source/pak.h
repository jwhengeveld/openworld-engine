// Leest de bestanden van de lichte stand (gemaakt door tools/switch/opname/pakken.mjs). Een bestand is "OWL1", de maat na het uitpakken en dan
// één zlib-stroom. Daarbinnen staat alles op vier bytes. Een rij heeft eerst alle eerste bytes van elk stuk, dan alle tweede, enzovoort.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef struct { uint8_t* b; size_t n, o; bool fout; } Pak;

// Is de map een bundel (tools/switch/opname/bergen.mjs)? Dan zoekt pak_open de stukken daarin op. Roep dit aan voor het eerste stuk.
void pak_bundel(const char* map);
bool pak_open(Pak* p, const char* pad);
void pak_dicht(Pak* p);
uint32_t pak_u32(Pak* p);
int32_t pak_i32(Pak* p);
float pak_f32(Pak* p);
void pak_f32s(Pak* p, float* uit, uint32_t n);
const char* pak_tekst(Pak* p);  // blijft staan tot pak_dicht
// Nieuw geheugen met de rij in de gewone volgorde; de aanroeper geeft het vrij. NULL bij een fout.
void* pak_rij(Pak* p, uint32_t* aantal, uint32_t* stap);
