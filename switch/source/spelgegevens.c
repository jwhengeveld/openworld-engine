#include "spelgegevens.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "bestand.h"
#include "json.h"
#include "steden.h"

#define PAD 320
Spelgegevens g_sg;
bool g_sg_van_kaart = false;
static Spelgegevens s_proef;

static float tussen(const char* w, float anders, float laag, float hoog) {
    const float v = (float)json_komma(w, anders);
    return v < laag ? laag : v > hoog ? hoog : v;
}
static bool lees_spel(const char* o, SpelDef* s) {
    static const char* const SOORT[MODE_AANTAL] = {"race", "vrij", "jacht"};
    char t[16];
    memset(s, 0, sizeof(*s));
    if (!json_tekst(json_veld(o, "id"), s->id, sizeof(s->id)) || !steden_id_goed(s->id)) return false;
    if (!json_tekst(json_veld(o, "naam"), s->naam, sizeof(s->naam)) || !s->naam[0]) return false;
    if (!json_tekst(json_veld(o, "soort"), t, sizeof(t))) return false;
    for (s->soort = 0; s->soort < MODE_AANTAL && strcmp(t, SOORT[s->soort]); s->soort++) {}
    if (s->soort == MODE_AANTAL) return false;  // een soort van later; dit programma kent hem niet
    json_tekst(json_veld(o, "kort"), s->kort, sizeof(s->kort));
    json_tekst(json_veld(o, "lang"), s->lang, sizeof(s->lang));
    s->anderen = (int)tussen(json_veld(o, "anderen"), 5, 0, 7);
    s->ronden = (int)tussen(json_veld(o, "ronden"), 3, 1, 20);
    s->vaart = tussen(json_veld(o, "vaart"), 0.92f, 0.3f, 1.1f);
    s->spullen = json_waar(json_veld(o, "spullen"));
    return true;
}
static bool lees_baan(const char* o, BaanDef* b) {
    char t[16];
    memset(b, 0, sizeof(*b));
    if (!json_tekst(json_veld(o, "stad"), b->stad, sizeof(b->stad)) || (strcmp(b->stad, "*") && !steden_id_goed(b->stad))) return false;
    if (!json_tekst(json_veld(o, "naam"), b->naam, sizeof(b->naam)) || !b->naam[0]) return false;
    json_tekst(json_veld(o, "thema"), t, sizeof(t));
    b->thema = !strcmp(t, "nacht") ? THEMA_NACHT : !strcmp(t, "schemer") ? THEMA_SCHEMER : THEMA_DAG;
    for (const char* p = json_eerste(json_veld(o, "punten")); p && b->n < SG_MAX_PUNTEN; p = json_volgende(p)) {
        const char* x = json_eerste(p);
        const char* z = json_volgende(x);
        const double vx = json_komma(x, 1e9), vz = json_komma(z, 1e9);
        if (fabs(vx) > 5000 || fabs(vz) > 5000) return false;
        b->p[b->n++] = (BaanPunt){(float)vx, (float)vz};
    }
    return b->n >= 3;
}
bool spelgegevens_lees(const char* json, Spelgegevens* u) {
    memset(u, 0, sizeof(*u));
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != SG_FORMAAT) return false;
    if (!json_tekst(json_veld(json, "versie"), u->versie, sizeof(u->versie)) || !versie_goed(u->versie)) return false;
    for (const char* o = json_eerste(json_veld(json, "spellen")); o && u->n_spellen < SG_MAX_SPELLEN; o = json_volgende(o))
        if (lees_spel(o, &u->spellen[u->n_spellen])) u->n_spellen++;
    bool overal = false;
    for (const char* o = json_eerste(json_veld(json, "banen")); o && u->n_banen < SG_MAX_BANEN; o = json_volgende(o))
        if (lees_baan(o, &u->banen[u->n_banen])) overal |= u->banen[u->n_banen++].stad[0] == '*';
    const char* r = json_veld(json, "rijden");
    u->rijden = (Rijden){
        tussen(json_veld(r, "top"), 34, 10, 70), tussen(json_veld(r, "gas"), 18, 4, 60), tussen(json_veld(r, "rem"), 34, 5, 90),
        tussen(json_veld(r, "uitrol"), 0.7f, 0.1f, 5), tussen(json_veld(r, "sturen"), 2.1f, 0.5f, 5),
        tussen(json_veld(r, "driften"), 2.7f, 0.5f, 6), tussen(json_veld(r, "gras"), 0.55f, 0.2f, 1)};
    return u->n_spellen > 0 && overal;
}
static bool lees_bestand(const char* pad, Spelgegevens* u) {
    static char t[SG_MAX_BYTES];
    return bestand_lees(pad, t, sizeof(t)) && spelgegevens_lees(t, u);
}
static void vast(Spelgegevens* u) {
    spelgegevens_lees("{\"formaat\":1,\"versie\":\"0.0.0\",\"spellen\":["
        "{\"id\":\"kart\",\"soort\":\"race\",\"naam\":\"Racen\",\"kort\":\"Een race door de stad\",\"spullen\":true},"
        "{\"id\":\"vrij\",\"soort\":\"vrij\",\"naam\":\"Vrij rondrijden\",\"kort\":\"Rijd waar je wilt\"}],"
        "\"banen\":[{\"stad\":\"*\",\"naam\":\"Rondje centrum\",\"punten\":[[-250,-250],[250,-250],[250,250],[-250,250]]}]}", u);
}
static void sd_pad(const char* sd, char* uit) { snprintf(uit, PAD, "%.250s/spel/spel.json", sd); }

void spelgegevens_begin(const char* sd, const char* rom) {
    char p[PAD];
    snprintf(p, sizeof(p), "%.250s/spel.json", rom);
    if (!lees_bestand(p, &g_sg)) vast(&g_sg);
    sd_pad(sd, p);
    bestand_herstel(p);
    g_sg_van_kaart = lees_bestand(p, &s_proef) && versie_vergelijk(s_proef.versie, g_sg.versie) > 0;
    if (g_sg_van_kaart) g_sg = s_proef;
}
bool spelgegevens_klaar_voor(const char* sd, char* half, size_t maat) {
    char p[PAD];
    sd_pad(sd, p);
    map_voor(p);
    snprintf(half, maat, "%s.deel", p);
    return true;
}
bool spelgegevens_zet(const char* sd) {
    char p[PAD], half[PAD];
    sd_pad(sd, p);
    spelgegevens_klaar_voor(sd, half, sizeof(half));
    static Spelgegevens n;
    static char t[SG_MAX_BYTES];
    if (!bestand_lees(half, t, sizeof(t)) || !spelgegevens_lees(t, &n)) { remove(half); return false; }
    return bestand_wissel(half, p);
}
int banen_van(const char* stad, int uit[SG_BANEN_LIJST]) {
    for (int keer = 0; keer < 2; keer++) {
        int n = 0;
        for (int i = 0; i < g_sg.n_banen && n < SG_BANEN_LIJST; i++) if (!strcmp(g_sg.banen[i].stad, keer ? "*" : stad)) uit[n++] = i;
        if (n) return n;
    }
    return 0;
}
