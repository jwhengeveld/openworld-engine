// Een model: eerst in het werkgeheugen (mag op een hulpdraad), daarna op de videokaart.
#pragma once
#include "gl3.h"
#include "pak.h"

#define KLASSEN 12      // hoeveel maten onderdelen; hoe verder weg, hoe eerder we in de lijst stoppen
#define RIJEN 10

typedef struct { uint32_t plek, soort, n, norm, heel, van; } Gegeven;
typedef struct {
    uint8_t* b; uint32_t bytes, stap, per_stuk, n;
    Gegeven g[8];
} Rij;
typedef struct {
    uint32_t punten, n, stuks, lijn, ixb;  // ixb: bytes per nummer, 0 = zonder nummers
    uint32_t rijen;
    Rij rij[RIJEN];
    uint8_t* ix;
    GLuint vao, buf[2];
    uint32_t bytes;
} Vorm;

bool vorm_lees(Vorm* v, Pak* p);
void vorm_kaart(Vorm* v);  // naar de videokaart; laat het werkgeheugen los
void vorm_weg(Vorm* v);
void vorm_teken(const Vorm* v, uint32_t n, uint32_t stuks);
