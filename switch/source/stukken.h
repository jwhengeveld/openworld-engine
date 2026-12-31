// Dingen die heel vaak voorkomen (lantaarns, fietsen, bomen van dichtbij): één model, veel plekken. Elk beeld gaan alleen de plekken mee die in beeld zijn.
#pragma once
#include "schilder.h"

bool stukken_lees(Pak* p, uint32_t stoffen);
void stukken_teken(const Kijk* k);
void stukken_einde(void);

// van schilder.c, voor wie zelf tekent
bool schilder_stof(uint32_t nr);
void schilder_plaats(const float* M, bool spiegel);
