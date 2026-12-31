// De speler: lopen, fietsen en rijden, in- en uitstappen, en de camera erachter. Zelfde getallen als game/engine/speler/.
#pragma once
#include <stdbool.h>
#include "schilder.h"
#include "verkeer.h"

typedef enum { S_LOPEN, S_AUTO, S_ANDERS } SpelerStand;    // S_ANDERS: een spel beweegt je, zoals in de tram of de kart
typedef struct {
    SpelerStand stand;
    float x, y, z, h, vx, vz, vy, v;    // h: neus van auto of mens; v: vooruit
    float stuur, draai, op, rol, veer, veerV, slip, weg, fase, lucht, lood, gas;
    int soort, id, figuur; float kleur[3];
    float kijk, neer, rust, ver, vooruit, tempo, hoek, schud;   // camera
    bool ogen, water, rem, los;         // ogen: door zijn eigen ogen; los: niet meer in het beeld hoeven tekenen
    float klap;                         // hoe hard de laatste botsing was; de aanroeper zet hem op 0
    int raak;                           // nummer van de auto die je het laatst raakte; idem
    float licht; bool dienst;           // zwaailicht (8) en politiestrepen
    float cam[4];                       // bij S_ANDERS: hoe ver en hoe hoog de camera erachter staat, en hoe hoog en ver naar voren de ogen
    int gewisseld;                      // 1 = net ingestapt, 2 = net uitgestapt; idem
} Speler;
extern Speler g_ik;

typedef struct { float stuur, gas, lx, ly, kx, ky; bool rem_hand, ren, spring, stap, wissel_oog, achter; } Sturing;  // gas: -1 remmen .. 1
void speler_begin(float x, float z, float h, int figuur);
void speler_auto(int soort, const float kleur[3]);      // zet hem meteen achter het stuur
void speler_ander(const char* lijkt_op, float ver, float hoog, float oog, float voor);   // lijkt_op: de auto waar het verkeer hem voor aanziet
void speler_uit_ander(void);          // terug in een gewone auto
void speler_stap(const Sturing* s, float dt);
void speler_kijk(Kijk* k, float dt);
void speler_teken(void);
void speler_vraag(VSpeler* v);        // wat het verkeer over de speler moet weten
int speler_instap(void);              // nummer van een auto dichtbij genoeg om in te stappen, of 0
void speler_op_weg(void);             // terug op de dichtstbijzijnde weg
