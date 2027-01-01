// Wat de spellen onderling gebruiken: teksten in beeld, een wijzer boven een plek, een andere auto laten rijden en een pad over de weg.
#pragma once
#include "taak.h"
#include "wegen.h"

typedef struct {
    void (*begin)(int keuze); void (*stop)(void); void (*stap)(const Invoer* k, float dt); void (*teken)(void); void (*scherm)(void);
    bool (*plek)(int keuze, float* x, float* z);
    void (*stap_allen)(const Invoer in[MAX_SPELERS], float dt);
    int (*schermen)(void);
    bool (*kijk)(int speler, void* kijk_uit, float dt);
    void (*teken_voor)(int speler);
    void (*focus)(int beeld, float* x, float* z, float* vx, float* vz);
} Spel;
extern const Spel SPEL_RACE, SPEL_BUS, SPEL_TRAM, SPEL_TREIN, SPEL_AMBULANCE, SPEL_POLITIE, SPEL_KART;

// teksten: een vaste regel linksboven met een kleinere eronder, en een bericht dat vanzelf verdwijnt
void zeg_kop(const char* f, ...) __attribute__((format(printf, 1, 2)));
void zeg_onder(const char* f, ...) __attribute__((format(printf, 1, 2)));
void zeg(float tellen, const char* f, ...) __attribute__((format(printf, 2, 3)));
void groot_midden(const char* t);                            // 3, 2, 1
void balk(float deel);                                       // onder de vaste regel; onder 0 is geen balk
void cabinetekst(const float q[3], const char* groot, const char* klein);   // een getal met een woord eronder, op een scherm in de cabine
void wijzer(float x, float y, float z, const char* t);       // een stip met naam boven een plek in de stad
void uitslag(const char* titel, const char* f, ...) __attribute__((format(printf, 2, 3)));
void klok(float t, char uit[16]);
void vast_zet(bool vast);                                    // houdt de auto stil
void in_wagen(const char* naam, float r, float g, float b, float x, float z, float h);
bool staat_bij(float x, float z, float r);                   // de speler staat hier stil

// een pad over de weg langs een rij punten, om de drie meter een punt, met hoe hard je er kunt
typedef struct { float (*p)[2]; float *h, *v; int n; bool rond; } Pad;
bool pad_maak(Pad* d, const float* wp, int n, bool rond);
void pad_weg(Pad* d);
void pad_op(const Pad* d, float s, float opzij, float* x, float* z, float* h, float* v);
int pad_bij(const Pad* d, int i, float x, float z, float* ver);   // zoekt verder vanaf punt i
#define PAD_STAP 3.0f
