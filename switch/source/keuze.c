#include "keuze.h"
#include <stdio.h>
#include <string.h>
#include "bestand.h"
#include "json.h"
#include "spelgegevens.h"
#include "steden.h"

Keuze g_keuze = {"nieuwegein", "", 0, 0, 1, true, true, false};
static Keuze s_bewaard;
static char s_pad[320];

void keuze_pas(void) {
    int i = 0;
    while (i < g_sg.n_spellen && strcmp(g_sg.spellen[i].id, g_keuze.spel_id)) i++;
    g_keuze.spel = i < g_sg.n_spellen ? i : 0;
    snprintf(g_keuze.spel_id, sizeof(g_keuze.spel_id), "%s", g_sg.spellen[g_keuze.spel].id);
}
void keuze_lees(const char* sd) {
    char t[1024], id[32];
    snprintf(s_pad, sizeof(s_pad), "%s/keuze.json", sd);
    bestand_herstel(s_pad);
    if (bestand_lees(s_pad, t, sizeof(t)) && json_goed(t)) {
        if (json_tekst(json_veld(t, "stad"), id, sizeof(id)) && steden_id_goed(id)) memcpy(g_keuze.stad, id, sizeof(id));
        json_tekst(json_veld(t, "spel"), g_keuze.spel_id, sizeof(g_keuze.spel_id));
        const long long n = json_getal(json_veld(t, "spelers")), b = json_getal(json_veld(t, "baan"));
        if (n >= 1 && n <= 4) g_keuze.spelers = (int)n;
        if (b >= 0 && b < SG_BANEN_LIJST) g_keuze.baan = (int)b;
        if (json_veld(t, "trillen")) g_keuze.trillen = json_waar(json_veld(t, "trillen"));
        g_keuze.echt = json_waar(json_veld(t, "echt"));
        if (json_veld(t, "vanzelf")) g_keuze.vanzelf = json_waar(json_veld(t, "vanzelf"));
    }
    keuze_pas();
    s_bewaard = g_keuze;
}
void keuze_bewaar(void) {
    const Keuze *k = &g_keuze, *o = &s_bewaard;
    if (!s_pad[0] || (!strcmp(k->stad, o->stad) && !strcmp(k->spel_id, o->spel_id) && k->baan == o->baan && k->spelers == o->spelers && k->trillen == o->trillen && k->vanzelf == o->vanzelf && k->echt == o->echt)) return;
    char t[256];
    snprintf(t, sizeof(t), "{\"stad\":\"%s\",\"spel\":\"%s\",\"baan\":%d,\"spelers\":%d,\"trillen\":%s,\"vanzelf\":%s,\"echt\":%s}\n", k->stad, k->spel_id, k->baan, k->spelers,
             k->trillen ? "true" : "false", k->vanzelf ? "true" : "false", k->echt ? "true" : "false");
    bestand_schrijf(s_pad, t);
    s_bewaard = g_keuze;
}
