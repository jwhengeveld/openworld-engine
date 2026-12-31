// Het spel zelf (de webversie met alle spellen) op de Switch. Brewser (https://github.com/natureglass/Brewser, MPL-2.0) draait het; dit programma is
// de voordeur: het haalt op wat er nog niet is, houdt het bij, en opent het spel. Alles staat op de SD-kaart:
//
//   <kaart>/brewser.nro                                   Brewser zelf, ongewijzigd
//   <kaart>/brewser/apps/com.jwh.openworld/               het spel, met web-lijst.json (elk bestand met grootte en controlegetal)
//   <kaart>/brewser/apps/com.jwh.openworld/steden/<id>    een stad, land of uitbreiding, met haar pack.json en bron.txt
//   <kaart>/opencity/eigen/<id>                           een stad voor ons eigen programma (stadspel.h), met pack.json
//   …/start.json                                          wat er moet openen; gemaakt vlak voor het openen
//   …/wens.json                                           wat het spel hierna wil openen; gemaakt door het spel zelf
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "extras.h"
#include "net.h"
#include "overzicht.h"

#define WEB_LIJST_MAX (2u * 1024 * 1024)
#define WEB_BESTAND_MAX (64u * 1024 * 1024)
#define WEB_ZOEK_MAX 400

// Een pakket dat compleet op de kaart staat.
typedef struct { char id[32], soort[16], naam[48], regio[48], versie[16]; } WebPak;
// Wat er opgehaald moet worden. spel en brewser tellen alleen mee als er is waar is.
typedef struct WebVraag {
    Deel spel, brewser;
    int n;
    struct { char id[32], naam[48], basis[200]; bool eigen; } pak[MAX_EXTRAS + 1];
} WebVraag;

void web_begin(const char* kaart);
// De versie die er staat, van het spel (id "") of van een pakket. false als het er niet (heel) staat.
bool web_versie(const char* id, char uit[16]);
bool web_brewser(char pad[320]);
// Alle pakketten op de kaart. Leest de kaart alleen opnieuw na web_vergeet, want sommige lijsten zijn groot.
int web_pakketten(const WebPak** uit);
// En de steden voor ons eigen programma.
int web_eigen(const WebPak** uit);
void web_eigen_map(const char* id, char uit[330]);
void web_vergeet(void);
bool web_verwijder(const char* id, bool eigen);
// Vult de vraag: wat er ontbreekt voor deze stad met alles wat aan staat, en met nieuwer ook wat er bijgewerkt kan worden.
// false als er iets ontbreekt dat nu niet op te halen is; waarom staat dan in uitleg.
bool web_nodig(const Stad* stad, bool nieuwer, WebVraag* v, const char** uitleg);
// Alles wat al op de kaart staat en waar een nieuwere versie van is. Geeft hoeveel dat er zijn.
int web_nieuwer(WebVraag* v);
// Alleen dit ene pakket. false als het nu niet op te halen is.
bool web_los(const char* id, const char* naam, const char* basis, WebVraag* v);
bool web_leeg(const WebVraag* v);
// Het werk zelf, in de draad van net.c.
NetStand web_haal(const WebVraag* v, const char* web_basis, const char* bestand_basis, const char* brewser_basis, bool volg);
bool web_zet_start(const char* stad, const char* zoek, const char* terug);
// Leest en wist wat het spel hierna wil openen.
bool web_wens(char stad[32], char zoek[WEB_ZOEK_MAX]);
// Leest en wist hoever het laden de vorige keer kwam. true als het halverwege stopte; dan staat in uit waar dat was.
bool web_gestopt(char* uit, size_t maat);
// Hoe vlot het spel de laatste keer liep, in gewone regels. Onwaar als er nog niet gespeeld is.
bool web_meting(char* uit, size_t maat);
