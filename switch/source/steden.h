// Welke steden er zijn: ingebakken in het programma, op de SD-kaart, en op te halen volgens de lijst.
// Gebruikt alleen gewone C, zodat de proeven in switch/test dezelfde code op een computer kunnen draaien.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define MAX_STEDEN 200
#define LIJST_FORMAAT 1

// is er voor de Switch iets op te halen? Alleen van belang voor een stad uit het aanbod
typedef enum { SW_JA = 0, SW_NEE, SW_ONBEKEND } SwitchStand;

typedef struct {
    char id[32], naam[48], regio[48], versie[16];
    char sha256[65];
    char pad[160];      // alleen in de lijst: plek van world.bin naast cities.json
    char vraagt[16];    // alleen in de lijst: vanaf deze versie van het programma
    uint32_t grootte;
    bool proef;
    char basis[200];    // uit het aanbod: de map switch/ van het pakket; leeg = de gewone bron
    SwitchStand sw;
    bool uit_pakket;    // alleen van stad.json: opgehaald uit een pakket
} StadInfo;

typedef enum { PLEK_GEEN = 0, PLEK_ROM, PLEK_SD } Plek;
typedef enum { STAND_OP_TOESTEL = 0, STAND_OP_TE_HALEN, STAND_NIEUWERE, STAND_NIET_TE_HALEN } Stand;
typedef struct {
    char id[32], naam[48], regio[48];
    Plek plek;
    bool ook_rom;       // op de SD-kaart, en ook ingebakken
    StadInfo hier;      // wat er op het toestel staat; lege versie als dat onbekend is
    bool in_lijst;
    StadInfo daar;      // wat de lijst of het pakket zegt; zonder in_lijst alleen naam en regio
    char web[200], web_versie[16];  // de map switch/ van het pakket, ook als de gewone lijst voorgaat; voor het echte spel (web.h)
} Stad;

extern Stad g_steden[MAX_STEDEN];
extern int g_n_steden;

// sd = map met cities/ erin op de kaart, rom = map met cities/ in het programma. Ruimt ook resten van een
// afgebroken download op; doe dit dus alleen bij het begin.
void steden_begin(const char* sd, const char* rom);
void steden_zoek(void);
// Verwerkt cities.json. Geeft het aantal bruikbare steden, of -1 als de lijst niet te lezen is.
int steden_lijst(const char* json);
// De steden uit het aanbod (aanbod.h); ze komen bij de volgende steden_zoek in de lijst.
void steden_aanbod(const StadInfo* lijst, int n);
Stand steden_stand(const Stad* s);
int steden_index(const char* id);
// Het bestand van een stad op het toestel.
void steden_pad(const Stad* s, char* uit, size_t maat);

// Ophalen: maakt de map en geeft de plek voor het halve bestand. Daarna neemt steden_zet het in gebruik.
bool steden_klaar_voor(const StadInfo* s, char* half, size_t maat);
bool steden_zet(const StadInfo* s);
bool steden_verwijder(const char* id);

bool steden_id_goed(const char* id);
bool pad_goed(const char* pad);      // alleen letters, cijfers en -_./ en nooit buiten de map
bool sha_goed(const char* sha256);
bool versie_goed(const char* versie);  // begint met een cijfer, dan cijfers en punten
int versie_vergelijk(const char* a, const char* b);
