#include "keuze.h"
#include <stdio.h>
#include <string.h>
#include "bestand.h"
#include "json.h"
#include "steden.h"

Keuze g_keuze = {"nieuwegein", true};
static Keuze s_bewaard;
static char s_pad[320];

void keuze_lees(const char* sd) {
    char t[1024], id[32];
    snprintf(s_pad, sizeof(s_pad), "%s/keuze.json", sd);
    bestand_herstel(s_pad);
    if (bestand_lees(s_pad, t, sizeof(t)) && json_goed(t)) {
        if (json_tekst(json_veld(t, "stad"), id, sizeof(id)) && steden_id_goed(id)) memcpy(g_keuze.stad, id, sizeof(id));
        if (json_veld(t, "vanzelf")) g_keuze.vanzelf = json_waar(json_veld(t, "vanzelf"));
    }
    s_bewaard = g_keuze;
}
void keuze_bewaar(void) {
    if (!s_pad[0] || (!strcmp(g_keuze.stad, s_bewaard.stad) && g_keuze.vanzelf == s_bewaard.vanzelf)) return;
    char t[96];
    snprintf(t, sizeof(t), "{\"stad\":\"%s\",\"vanzelf\":%s}\n", g_keuze.stad, g_keuze.vanzelf ? "true" : "false");
    if (bestand_schrijf(s_pad, t)) s_bewaard = g_keuze;
}
