// Meet hoe lang elk deel van een beeld duurt en houdt het spel vlot: wordt het te zwaar, dan gaan zicht en
// beeldpunten een trapje omlaag, en als er lang genoeg ruimte over is weer omhoog. Kent het toestel niet.
#pragma once
#include <stdbool.h>

typedef enum { DEEL_KNOPPEN = 0, DEEL_WERELD, DEEL_TEKENEN, DEEL_WISSELEN, DEEL_AANTAL } Deeltijd;
#define TRAPPEN 6

double tijd_ms(void);
// Opnieuw beginnen: een nieuw spel, of het toestel ging in of uit de houder.
void kwaliteit_begin(int spelers);
void kwaliteit_deel(Deeltijd d, float ms);
// Een heel beeld is klaar; ms is de tijd sinds het vorige.
void kwaliteit_beeld(float ms);
// Wil de videokaart dit beeld meten? Dan wacht de aanroeper tot alles getekend is en geeft de tijd door.
bool kwaliteit_wil_wachten(void);
void kwaliteit_gewacht(float ms);

int kwaliteit_trap(void);          // 0 is alles aan
float kwaliteit_zicht(void);       // meters; schuift langzaam zodat je het niet ziet verspringen
float kwaliteit_schaal(void);      // deel van de beeldpunten in lengte en breedte

typedef struct {
    float fps, laagste;            // gemiddeld, en van de traagste 1 op de 100 beelden
    float onder40;                 // deel van de beelden dat langer dan 25 ms duurde, 0 tot 1
    float deel[DEEL_AANTAL], meest[DEEL_AANTAL];
    float gpu;                     // laatst gemeten tot en met de videokaart
    int beelden, laagste_trap;
} Meetstand;
void meting_nul(void);
Meetstand meting(void);            // sinds meting_nul
