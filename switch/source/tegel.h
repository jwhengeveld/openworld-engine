// Een tegel op het beginscherm van de Switch. Die maakt Sphaira (https://github.com/NaGaa95/sphaira, GPL-3.0), een los programma dat hier ongewijzigd
// bij de makers opgehaald wordt; er zit niets van in dit programma.
#pragma once
#include <stdbool.h>
#include "net.h"
#include "overzicht.h"

void tegel_begin(const char* kaart);
bool tegel_er(char pad[320]);  // staat Sphaira op de kaart
// Haalt de zip op, kijkt hem na en zet er alleen het programma uit op de kaart. In de draad van net.c.
NetStand tegel_haal(const Deel* d, const char* basis);
