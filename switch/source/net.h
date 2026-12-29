// Ophalen van de stedenlijst en van steden, in een eigen thread zodat het beeld blijft lopen.
// Er loopt altijd hooguit één taak.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "steden.h"

// Hier staan cities.json en de steden. Een regel in bron.txt (zie main.c) gaat hiervoor.
#define NET_BRON "https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/switch/"

typedef enum { NET_VRIJ = 0, NET_BEZIG, NET_KLAAR, NET_MIS, NET_GESTOPT } NetStand;
typedef enum { TAAK_LIJST, TAAK_STAD } NetTaak;

// Kiest de bron. Geeft false als bron_bestand er is maar geen bruikbaar https-adres bevat; dan geldt NET_BRON.
bool net_begin(const char* bron_bestand);
void net_einde(void);
const char* net_bron(void);

bool net_haal_lijst(void);
bool net_haal_stad(const StadInfo* s);
void net_stop(void);

NetStand net_stand(void);
NetTaak net_taak(void);
void net_voortgang(uint32_t* nu, uint32_t* totaal);
// Pas geldig na NET_MIS: wat er misging, in gewone woorden.
const char* net_fout(void);
// Pas geldig na NET_KLAAR van TAAK_LIJST.
const char* net_lijst(void);
// Rondt een afgelopen taak af; daarna is er weer plek voor een nieuwe.
void net_weg(void);
