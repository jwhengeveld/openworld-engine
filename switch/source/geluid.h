// Geluid dat we zelf uitrekenen: motor, wind en banden, voetstappen, een klap en zacht wat vogels. Loopt in een eigen draad.
#pragma once
#include <stdbool.h>
#include <stdint.h>

typedef struct {
    float vaart, gas, slip;   // m/s, 0..1 en 0..1
    bool rijdt, groot, water, stil, sirene, rail;   // rail: in een tram of trein
    float bel;                                      // 0..1, de bel van een overweg
} Klank;
void geluid_begin(void);
void geluid_einde(void);
void geluid_zet(const Klank* k);     // elk beeld: hoe het nu is
void geluid_klap(float hard);        // 0..1
void geluid_stap(void);              // één voetstap
void geluid_maak(int16_t* uit, int n);  // n keer links en rechts, 48 kHz; ook voor de proef op een computer
