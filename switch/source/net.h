// Ophalen van het overzicht, het spel met zijn pakketten en dit programma zelf, in een eigen thread zodat het beeld blijft
// lopen. Er loopt altijd hooguit één taak. Elk bestand komt eerst onder een tijdelijke naam binnen en komt pas op zijn
// plek als de grootte, het controlegetal en de inhoud kloppen.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "extras.h"
#include "overzicht.h"
#include "steden.h"

// overzicht.json en het programma zijn bijlagen van één vaste release: die adressen kennen geen aanvraaggrens zoals de
// API van GitHub en verwijzen zelf door. De gegevens komen uit de repository, op de stand die in het overzicht staat.
// Een regel in bron.txt gaat hiervoor; dan komt alles uit die ene map.
#define NET_RELEASE "https://github.com/jwhengeveld/openworld-engine/releases/download/switch-latest/"
#define NET_REPO "https://raw.githubusercontent.com/jwhengeveld/openworld-engine/"
// Brewser komt rechtstreeks van zijn eigen makers
#define NET_BREWSER "https://github.com/natureglass/Brewser/releases/download/v"
// en Sphaira van die van hem
#define NET_SPHAIRA "https://github.com/NaGaa95/sphaira/releases/download/"
#define NET_BRON NET_REPO "main/switch/"

typedef enum { NET_VRIJ = 0, NET_BEZIG, NET_KLAAR, NET_MIS, NET_GESTOPT } NetStand;
typedef enum { TAAK_LIJST, TAAK_PROGRAMMA, TAAK_WEB, TAAK_TEGEL } NetTaak;

// Kiest de bron. Geeft false als bron_bestand er is maar geen bruikbaar https-adres bevat; dan geldt NET_BRON.
bool net_begin(const char* bron_bestand);
void net_einde(void);
const char* net_bron(void);
bool net_eigen_bron(void);
bool net_bron_goed(const char* adres);
// De map op de SD-kaart waar programma/ in komt.
void net_map(const char* sd);

// Haalt overzicht.json en daarna het aanbod met de lijstjes van alle pakketten.
bool net_haal_lijst(void);
bool net_haal_programma(const Deel* d);
struct WebVraag;
bool net_haal_web(const struct WebVraag* v);  // het spel en zijn pakketten, zie web.h
bool net_haal_tegel(const Deel* d);  // Sphaira, zie tegel.h
void net_stop(void);

NetStand net_stand(void);
NetTaak net_taak(void);
void net_voortgang(uint32_t* nu, uint32_t* totaal);
// Pas geldig na NET_MIS: wat er misging, in gewone woorden.
const char* net_fout(void);
// Pas geldig na NET_KLAAR van TAAK_LIJST.
const char* net_lijst(void);
// Pas geldig na NET_KLAAR van TAAK_LIJST: de steden uit het aanbod, of -1 als het niet te halen was.
int net_aanbod(const Stad** uit);
// En de landen en uitbreidingen daarbij, met hun lijstjes; -1 als het niet te halen was.
int net_extras(const Extra** uit);
// Rondt een afgelopen taak af; daarna is er weer plek voor een nieuwe.
void net_weg(void);

// ---- alleen voor web.c, vanuit de draad die ophaalt ----
// Haalt één bestand naar half en kijkt grootte en controlegetal na. Bij alles wat misgaat verdwijnt half weer.
NetStand net_bestand(const char* basis, const char* pad, const char* half, uint32_t grootte, const char* sha256, bool volg);
bool net_tekst(const char* basis, const char* pad, char* uit, size_t max, bool volg);
void net_tel(uint32_t voor, uint32_t totaal);  // wat er al binnen is voor het volgende bestand
bool net_gestopt(void);
void net_zeg(const char* fout);
