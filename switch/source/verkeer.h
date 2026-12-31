// Auto's, fietsers en voetgangers rond de speler. Rekent op een eigen kern; de tekendraad leest steeds de laatste stand die af is.
#pragma once
#include <stdbool.h>

#define MAX_AUTO 48
#define MAX_FIETS 12
#define MAX_MENS 40
typedef struct { int soort, wie, id; float x, y, z, h, op, v, weg, stuur; bool rem, staat; int licht; float kleur[3]; } VAuto;  // wie: figuur achter het stuur
typedef struct { int soort, wie; float x, y, z, h, v, weg, helt; float kleur[3]; } VFiets;
typedef struct { int wie, jas, broek; float x, y, z, h, v, fase, maat; } VMens;
typedef struct { VAuto a[MAX_AUTO]; VFiets f[MAX_FIETS]; VMens m[MAX_MENS]; int na, nf, nm; } Drukte;

typedef struct { float x, z, y, vx, vz, h, kx, kz; bool rijdt; int soort; float druk; bool sirene; float tram[80][4]; int trams; } VSpeler;  // k: kijkrichting; druk: 0..1, hoe druk het mag zijn; tram: x, z, richting en halve lengte van elke bak
void verkeer_begin(void);
void verkeer_einde(void);
void verkeer_stap(float dt, const VSpeler* s);   // vraagt de volgende stap; wacht niet
const Drukte* verkeer(void);                     // de laatste stand
void verkeer_duw(int id, float vx, float vz, float draai);    // de speler raakt een auto
int verkeer_neem(int id, VAuto* a);              // de speler stapt in: haalt hem uit het verkeer. false als hij weg is
void verkeer_zet(const VAuto* a);                // en laat hem weer staan
void verkeer_volg(const VAuto* a);               // een auto die iemand anders bestuurt, bijvoorbeeld een tegenstander: elk beeld zijn plek
void verkeer_haal(int id);                       // en weer weg
extern const float KLEREN[18][3];                // 12 jassen, 6 broeken
