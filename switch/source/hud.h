// Wat er tijdens het spelen over het beeld staat: standen, kaartje, aftellen en het meetscherm.
#pragma once
#include <stdbool.h>

extern bool g_grote_kaart, g_meetscherm;
void hud_teken(bool kaartje);
void hud_meting(void);
const char* hud_tijd(float s);   // 1:23.4
// Hoe het afliep, voor boven het menu aan het eind.
void hud_uitslag(char* uit, int maat);
