// De platen (textures) van een stad. Een hulpdraad leest en pakt uit, de tekendraad zet ze op de videokaart als ze klaar zijn.
#pragma once
#include "gl3.h"
#include <stdbool.h>

#define PLATEN 1024

void platen_begin(const char* map);
void platen_einde(void);
// Nog niet binnen: een grijs plaatje, en hij komt op de lijst. soort: 1 gewoon, 2 lagen, 3 kubus. gaten: bladeren en hekken zijn zolang
// onzichtbaar, anders staat er een dicht vlak.
GLuint plaat(int nr, int soort, bool gaten);
bool plaat_er(int nr);             // staat hij op de videokaart (of is hij niet te lezen)?
int platen_nog(void);              // hoeveel er nog onderweg zijn
void plaat_nu(int nr);             // meteen lezen
bool platen_haal(void);            // op de hulpdraad: één plaat van de lijst lezen; false als er niets te doen is
bool platen_kaart(void);           // op de tekendraad: hooguit één plaat naar de videokaart
