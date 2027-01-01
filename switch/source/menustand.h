// Wat menu.c (kiezen en ophalen) en menuteken.c (het beeld) van elkaar moeten weten.
#pragma once
#include "extras.h"
#include "menu.h"
#include "steden.h"

#define RIJEN 6
typedef enum { VRAAG_GEEN, VRAAG_WEG, VRAAG_AFSLUITEN, VRAAG_MEER, VRAAG_HERSTART, VRAAG_BRON, VRAAG_EERSTE, VRAAG_TEGEL } Vraag;
typedef enum { T_ZOEK, T_BIJ, T_HERSTART, T_VANZELF, T_BREWSER, T_METING, T_TEGEL, T_BRON, T_AANTAL } ToestelRij;
enum { S_STAD, S_EXTRA, S_START, S_AANTAL };  // rijen van het tabblad Start
typedef enum { D_OPENEN, D_STAD, D_PAK, D_BIJ, D_TEGEL } Doel;
typedef enum { F_NIETS, F_KIJKT, F_VRAAGT, F_HAALT } Fase;
typedef struct { float x, y, w, h; int tab, rij; uint32_t knop; } Zone;

typedef struct {
    Tab tab;
    int rij, boven, meer;            // meer = rij in het venster met wat je nog meer met een stad kunt
    Vraag vraag;
    Doel doel;
    Fase fase;
    bool stopt, los, weinig;         // los = de eerste speler houdt een losse Joy-Con
    bool pad_aan[4], pad_los[4];     // welke controllers P1..P4 verbonden zijn
    int nieuw;                       // hoeveel er bijgewerkt kan worden
    char naam[48];                   // wat er opgehaald wordt
    char kop[48], tekst[420];        // melding
    char bericht[160];               // regel onder de lijst
    char start[200];                 // wat er gebeurt als je op Start drukt
    Zone zones[40];
    int n_zones;
} MenuStand;
extern MenuStand g_menu;

int menu_rijen(void);
Stad* menu_stad(void);               // de gekozen stad, of NULL
Stad* menu_stad_op(int rij);
Stad* menu_stad_doel(void);          // die nu opgehaald wordt
Extra* menu_extra_op(int rij);
int menu_toestel(ToestelRij uit[T_AANTAL]);
int menu_meer(const char* uit[3]);   // wat er met de aangewezen stad of extra nog kan
int menu_extras_aan(void);
