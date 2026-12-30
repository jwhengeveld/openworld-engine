#include "tegel.h"
#include <stdio.h>
#include <string.h>
#include "bestand.h"
#include "uitpak.h"

#define IN_ZIP "switch/sphaira/sphaira.nro"
static char s_kaart[96] = ".";

void tegel_begin(const char* kaart) { snprintf(s_kaart, sizeof(s_kaart), "%s", kaart); }
bool tegel_er(char pad[320]) {
    static const char* const PLEK[] = {"sphaira/sphaira.nro", "sphaira.nro"};
    for (int i = 0; i < 2; i++) {
        snprintf(pad, 320, "%s/%s", s_kaart, PLEK[i]);
        if (bestand_maat(pad) > 1000000) return true;
    }
    return false;
}
NetStand tegel_haal(const Deel* d, const char* basis) {
    char zip[320], half[320], doel[320];
    snprintf(doel, sizeof(doel), "%s/sphaira/sphaira.nro", s_kaart);
    snprintf(half, sizeof(half), "%s/sphaira/sphaira.nro.deel", s_kaart);
    snprintf(zip, sizeof(zip), "%s/sphaira/sphaira.zip.deel", s_kaart);
    map_voor(zip);
    NetStand st = net_bestand(basis, d->pad, zip, d->grootte, d->sha256, true);
    if (st == NET_KLAAR && (!uitpak_een(zip, IN_ZIP, half, 64u * 1024 * 1024) || !bestand_wissel(half, doel))) {
        net_zeg("Sphaira laat zich niet uitpakken.");
        st = NET_MIS;
    }
    remove(zip);
    remove(half);
    return st;
}
