// Haalt één bestand uit een zip.
#pragma once
#include <stdbool.h>
#include <stdint.h>

// false als het er niet in zit, niet heel is of groter dan max; dan blijft er niets achter.
bool uitpak_een(const char* zip, const char* naam, const char* doel, uint32_t max);
