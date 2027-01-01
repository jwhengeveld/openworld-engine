// Hoe een kart rijdt, op een baan van rijtuig.h. Zelfde getallen als game/spellen/kart/kartrijden.js: mens en computer rijden met dezelfde regels.
#pragma once
#include <stdbool.h>

typedef struct { float x, gas, rem; bool drift; } KartStuur;      // x: rechts is positief
typedef struct {
    float x, y, z, h, v, vy, px, pz, draai, stuur, hoek, rol, duik, weg, lading, boost, sprong;
    float s, opzij, tempo, terug, rust; int i, ronde, munten, turbo, drift;   // i: rij van de baan; s: meter langs de baan
    float spin, ster, schok, rol_t;                                // power-ups: rondtollen, onkwetsbaar, bliksem, item-roulette
    int item, rol_item;                                            // 0 geen, 1 turbo, 2 schild, 3 banaan, 4 ster, 5 bliksem
    bool lucht, buiten, mens, was, schans, ogen;                   // ogen: per-speler eerst-persoons camera
    float klap;                                                    // hoe hard hij net iets raakte; de aanroeper zet hem op 0
} Kart;
int kart_bij(float x, float z, int i, int ver, float* langs, float* opzij);   // de rij van de baan het dichtst bij (x, z), gezocht vanaf rij i
void kart_zet(Kart* k, float s, float opzij);
void kart_stap(Kart* k, const KartStuur* in, float top, float acc, float dt);
void kart_boost(Kart* k, float t);
