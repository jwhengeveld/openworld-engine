// Een eigen rasterletter van 5 bij 9 (de onderste twee rijen zijn voor staarten).
#pragma once
#include <stdint.h>

typedef struct { uint8_t rij[9]; uint8_t links, breed; } Letter;

// Leest één teken uit UTF-8 en geeft de vorm. Kleine klinkers houden hun accent of trema, andere letters met accent krijgen de gewone letter.
const Letter* letter_volgende(const char** s);
