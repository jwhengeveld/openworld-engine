// Alles wat beweegt en de lucht: voertuigen, mensen, schaduwvlekjes en wolken. Modellen worden pas gelezen als iemand ze nodig heeft.
#pragma once
#include "schilder.h"

#define WAGENS 40
#define FIGUREN 32
typedef enum { H_LOOP, H_REN, H_SPRINT, H_STA, H_FIETS, HOUDINGEN } Houding;
typedef struct {
    char naam[16], soort[12];   // soort: hatch, estate, suv, van, big of fiets
    bool sport, groot;
    float deel, L, B, H, wiel, voor, achter, half, oog[3];  // half: halve breedte om mee te botsen
} WagenSoort;
typedef struct { char naam[16], rol[12]; bool vrouw, kind, jas, broek; float kans; } FiguurSoort;
extern WagenSoort g_wagen[WAGENS]; extern int g_wagens;
extern FiguurSoort g_figuur[FIGUREN]; extern int g_figuren;

bool leven_begin(const char* map);
void leven_einde(void);
int wagen_nr(const char* naam);            // -1: is er niet
bool leven_haal(void);                     // op de hulpdraad: één model lezen; false als er niets te doen is
bool leven_kaart(void);                    // op de tekendraad: hooguit één model naar de videokaart

// Tussen schilder_beeld en schilder_af.
void leven_leeg(const Kijk* k);
typedef struct { float x, y, z, h, op, rol, kleur[3], weg, id, stuur, licht; bool dienst; } WagenStand;  // op: neus omhoog; licht: 0 niets, 1 links, 2 rechts, 8 zwaailicht; dienst: politiestrepen
void leven_wagen(int nr, const WagenStand* w, bool dichtbij);
// Eén mens; fase 0..1 is waar hij in de beweging is. jas en broek: kleur, of NULL voor zijn eigen kleren.
typedef struct { float x, y, z, h, maat, op, rol, oog; const float *jas, *broek; } MensStand;
void leven_mens(int nr, Houding houding, float fase, const MensStand* m);
void leven_bestuurder(int nr, int wagen, const MensStand* m);
float leven_pas(int nr, Houding houding);  // meters (of tellen, bij staan) per ronde
void leven_schaduw(float x, float y, float z, float h, float helling, float L, float B, float sterk);
// van schilder_af: keer 0 = dicht, 1 = lucht, 2 = schaduw, 3 = glas en wolken
void leven_teken(int keer, const Kijk* k);
