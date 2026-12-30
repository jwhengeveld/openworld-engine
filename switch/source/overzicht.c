#include "overzicht.h"
#include <string.h>
#include "json.h"
#include "spelgegevens.h"
#include "starter.h"
#include "steden.h"

Overzicht g_overzicht;

bool overzicht_past(const char* vraagt) { return !vraagt[0] || versie_vergelijk(vraagt, VERSIE) <= 0; }

static void lees_deel(const char* o, Deel* d, long long meest) {
    memset(d, 0, sizeof(*d));
    const long long n = json_getal(json_veld(o, "grootte"));
    json_tekst(json_veld(o, "vraagt"), d->vraagt, sizeof(d->vraagt));
    if (!json_tekst(json_veld(o, "versie"), d->versie, sizeof(d->versie)) || !versie_goed(d->versie)) return;
    if (!json_tekst(json_veld(o, "sha256"), d->sha256, sizeof(d->sha256)) || !sha_goed(d->sha256)) return;
    if (!json_tekst(json_veld(o, "pad"), d->pad, sizeof(d->pad)) || !pad_goed(d->pad)) return;
    if (n < 1 || n > meest) return;
    d->grootte = (uint32_t)n;
    d->er = true;
}
int overzicht_lees(const char* json) {
    const int n = steden_lijst(json);
    if (n < 0) return -1;
    memset(&g_overzicht, 0, sizeof(g_overzicht));
    lees_deel(json_veld(json, "programma"), &g_overzicht.programma, NRO_MAX_BYTES);
    lees_deel(json_veld(json, "spel"), &g_overzicht.spel, SG_MAX_BYTES - 1);
    lees_deel(json_veld(json, "web"), &g_overzicht.web, 2 * 1024 * 1024);
    lees_deel(json_veld(json, "brewser"), &g_overzicht.brewser, 150 * 1000 * 1000);
    char v[41];
    if (json_tekst(json_veld(json, "vast"), v, sizeof(v)) && strlen(v) == 40 && strspn(v, "0123456789abcdef") == 40) memcpy(g_overzicht.vast, v, 41);
    return n;
}
