// Een hulpdraad op een eigen rekenkern. Op de Switch kiezen we de kern zelf: 0 tekent, 1 laadt de stad, 2 rekent verkeer.
#pragma once
#include <stdbool.h>

typedef struct Draad Draad;
Draad* draad_start(void (*f)(void*), void* arg, int kern, bool haast);   // haast: gaat voor op die kern (geluid)
void draad_wacht(Draad* d);   // tot hij klaar is, en ruimt op
void draad_slaap(int ms);
double draad_ms(void);        // de klok, om te meten
