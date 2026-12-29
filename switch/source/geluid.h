// Zelf gemaakt geluid: motor, belletje en botsing.
#pragma once
#include <stdbool.h>

void geluid_begin(void);
void geluid_stap(float snelheid, bool turbo);
void geluid_einde(void);
void geluid_bel(float duur);
void geluid_klap(float duur);
