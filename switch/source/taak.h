// De spellen in de stad: race, bus, tram, trein, ambulance, politie en karten. Hier staat wat ze delen; elk spel heeft zijn eigen bestand (taak_*.c).
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include "invoer.h"

typedef enum { T_GEEN, T_RACE, T_BUS, T_TRAM, T_TREIN, T_AMBULANCE, T_POLITIE, T_KART, TAKEN } TaakSoort;
extern TaakSoort g_taak;
const char* taak_naam(TaakSoort s);
int taak_keuzes(TaakSoort s);                                // hoeveel banen of lijnen; 0 = dat kan hier niet
void taak_keus(TaakSoort s, int i, char* uit, size_t n);
bool taak_kies(TaakSoort s, int i, float* x, float* z);      // geeft de plek waar het begint; daar eerst heen, dan taak_begin
void taak_begin(void);
void taak_stop(void);
void taak_stap(const Invoer* k, float dt);
void taak_stap_allen(const Invoer in[MAX_SPELERS], float dt);
bool taak_houdt(void);                                       // de auto mag nu niet rijden
void taak_teken(void);                                       // tussen schilder_beeld en schilder_af
void taak_teken_voor(int speler);                            // idem, voor één splitscreen-vak
void taak_scherm(void);
bool taak_meter(void);                                       // de cabine laat zelf zien hoe hard je gaat
bool taak_klaar(void);                                       // de uitslag staat in beeld; A of B sluit hem
float taak_druk(void);                                       // hoeveel verkeer erbij past, 0..1
bool taak_sirene(void);
int taak_schermen(void);                                     // 1 normaal, 2..4 bij splitscreen karten
bool taak_kijk(int speler, void* kijk_uit, float dt);        // camera per speler bij splitscreen
void taak_vakken_focus(int beeld, float* x, float* z, float* vx, float* vz);
void taak_kart_spelers(int n);                               // 1..4 menselijke spelers in kartmodus
int taak_kart_aantal(void);
