// Leest een stad en zoekt de banen erin, in een eigen draad: het menu blijft dan soepel als je door de steden loopt.
#pragma once
#include <stdbool.h>
#include "spelgegevens.h"
#include "steden.h"
#include "verkeersnet.h"

typedef enum { SK_LEEG = 0, SK_BEZIG, SK_KLAAR, SK_STUK } SkStand;
// Vraag elk beeld de stad die in beeld is. Bij SK_KLAAR staat hij in KAART_MENU en kloppen de banen hieronder.
SkStand stadkaart(const Stad* s);
// Baan i uit banen_van; n is 0 als er in deze stad geen rondje van te maken is.
const Route* stadkaart_baan(int i);
void stadkaart_wacht(void);
void stadkaart_vergeet(void);
