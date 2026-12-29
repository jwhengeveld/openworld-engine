// Knoppen zoals het spel ze ziet. Een losse Joy-Con zijwaarts is dan al omgerekend: A is altijd de rechterknop,
// B de onderste, en de stick wijst de kant op die de speler bedoelt.
#pragma once
#include <stdbool.h>
#include <stdint.h>

enum {
    K_A = 1 << 0, K_B = 1 << 1, K_X = 1 << 2, K_Y = 1 << 3,
    K_LINKS = 1 << 4, K_RECHTS = 1 << 5, K_OP = 1 << 6, K_NEER = 1 << 7,
    K_L = 1 << 8, K_R = 1 << 9, K_ZL = 1 << 10, K_ZR = 1 << 11,
    K_SL = 1 << 12, K_SR = 1 << 13, K_PLUS = 1 << 14, K_MIN = 1 << 15,
    K_LS = 1 << 16, K_RS = 1 << 17,  // op de sticks drukken
};
typedef struct {
    uint32_t vast, nieuw;  // ingedrukt, en net dit beeld ingedrukt
    float x, y;            // stick, -1 tot 1; y omhoog
    float kijk;            // rechterstick, naar links of rechts kijken
    float gas, rem;        // 0 tot 1; invoer_lees vult alleen echte trekkers, pedalen() de knoppen
    bool aan;              // er is een controller
    bool los;              // een losse Joy-Con zijwaarts
} Invoer;
typedef struct { bool nieuw; float x, y; } Raak;

#define MAX_SPELERS 4

// Knoppen als pedaal: ze lopen in een paar beelden op naar vol, zodat een korte tik een beetje gas is.
void pedalen(Invoer in[MAX_SPELERS], float dt);

void invoer_begin(void);
void invoer_lees(Invoer in[MAX_SPELERS], Raak* raak);
// Laat de controller van speler i kort trillen, sterk van 0 tot 1. Loopt vanzelf weer af.
void invoer_tril(int i, float sterk);
// Opent het systeemscherm om controllers te koppelen. false als dat hier niet kan.
bool invoer_koppel(int spelers);
