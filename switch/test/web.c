// Proeft het ophalen van het echte spel (source/web.c). Gebruik: web <map die de SD-kaart speelt> <adres van de bron>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "../source/bestand.h"
#include "../source/web.h"

static int s_fout = 0;
static char s_kaart[300];
static void klopt(bool ok, const char* wat) { printf("%s %s%s%s\n", ok ? "goed" : "FOUT", wat, ok ? "" : " / ", ok ? "" : net_fout()); s_fout += !ok; }
static NetStand af(void) { while (net_stand() == NET_BEZIG) usleep(2000); const NetStand s = net_stand(); net_weg(); return s; }
static void pad(const char* p, char* uit) { snprintf(uit, 700, "%s/brewser/apps/com.jwh.openworld/%s", s_kaart, p); }
static bool is(const char* p, const char* inhoud) { char q[700], t[400]; pad(p, q); return bestand_lees(q, t, sizeof(t)) && !strcmp(t, inhoud); }
static bool er(const char* p) { char q[700]; pad(p, q); return bestand_maat(q) >= 0; }
static void zoek(const char* adres, const char* map) {
    char b[400], t[400];
    snprintf(b, sizeof(b), "%s/bron.txt", s_kaart);
    snprintf(t, sizeof(t), "%s/%s/\n", adres, map);
    bestand_schrijf(b, t);
    net_einde();
    net_begin(b);
    net_haal_lijst();
    af();
    const StadInfo* a; const Extra* e;
    overzicht_lees(net_lijst());
    steden_aanbod(a = NULL, 0);
    if (net_aanbod(&a) >= 0) steden_aanbod(a, net_aanbod(&a));
    if (net_extras(&e) >= 0) extras_aanbod(e, net_extras(&e), true);
    steden_zoek();
}
static NetStand haal(bool nieuwer) {
    WebVraag v; const char* u;
    const int i = steden_index("dorp");
    return i >= 0 && web_nodig(&g_steden[i], nieuwer, &v, &u) && net_haal_web(&v) ? af() : NET_VRIJ;
}

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    char sd[400], p[320], v[16], stad[32], z[WEB_ZOEK_MAX], q[700];
    snprintf(s_kaart, sizeof(s_kaart), "%s", argv[1]);
    snprintf(sd, sizeof(sd), "%s/opencity", s_kaart);
    net_map(s_kaart);
    steden_begin(sd, "weg");
    extras_begin(sd);
    web_begin(s_kaart);

    WebVraag w; const char* uitleg;
    Stad leeg = {.id = "dorp"};
    klopt(!web_nodig(&leeg, true, &w, &uitleg) && uitleg[0], "zonder internet en zonder spel: uitleg");
    zoek(argv[2], "web1");
    klopt(g_overzicht.web.er && g_overzicht.brewser.er, "het overzicht noemt het spel en Brewser");
    Extra* mod = NULL;
    for (int i = 0; i < g_n_extras; i++) if (!strcmp(g_extras[i].id, "muts")) mod = &g_extras[i];
    klopt(mod && extras_zet(mod, true), "uitbreiding aan");
    const int i = steden_index("dorp");
    klopt(i >= 0 && web_nodig(&g_steden[i], true, &w, &uitleg) && w.spel.er && w.brewser.er && w.n == 3, "eerste keer: spel, Brewser, stad, land en uitbreiding");
    klopt(haal(true) == NET_KLAAR, "alles opgehaald");
    klopt(is("main.js", "een") && is("tex/a.txt", "aa") && is("oud.txt", "weg straks") && is("steden/dorp/data/net.bin", "net 1") && is("steden/muts/uitbreiding.js", "muts"), "elk bestand op zijn plek");
    klopt(web_brewser(p) && web_versie("", v) && !strcmp(v, "1.0.0") && web_versie("dorp", v) && !strcmp(v, "1.0.0") && !er("nieuw~/main.js"), "versies bekend en niets half");
    pad("steden/dorp/bron.txt", q);
    klopt(bestand_lees(q, z, sizeof(z)) && strstr(z, "/pakweb/dorp/") && !strstr(z, "switch"), "het adres van het pakket staat erbij");
    klopt(web_nodig(&g_steden[i], true, &w, &uitleg) && web_leeg(&w), "daarna is er niets meer nodig");

    // web2: van alles wat hetzelfde bleef geeft de server nu iets kapots; alleen het nieuwe mag dus opgehaald worden
    zoek(argv[2], "web2");
    klopt(web_nodig(&g_steden[i], false, &w, &uitleg) && web_leeg(&w), "vanzelf bijwerken uit: niets nodig");
    klopt(haal(true) == NET_KLAAR && is("main.js", "twee") && is("tex/a.txt", "aa") && !er("oud.txt"), "bijwerken haalt alleen wat anders is en ruimt op");
    klopt(web_versie("", v) && !strcmp(v, "2.0.0"), "nieuwe versie");

    zoek(argv[2], "web3");
    klopt(haal(true) == NET_MIS && is("main.js", "twee") && web_versie("", v) && !strcmp(v, "2.0.0"), "een kapot bestand: de oude versie blijft heel");
    klopt(er("nieuw~/tex/b.txt"), "wat al goed binnen was blijft liggen");
    zoek(argv[2], "web4");
    klopt(haal(true) == NET_KLAAR && is("main.js", "drie") && is("tex/b.txt", "bb"), "de volgende keer gaat het daar verder");
    zoek(argv[2], "web5");
    klopt(haal(true) == NET_MIS && is("main.js", "drie"), "een lijst die buiten de map wil wordt geweigerd");
    pad("web-lijst.json", q);
    remove(q);
    zoek(argv[2], "web4");
    klopt(!web_versie("", v) && haal(true) == NET_KLAAR && web_versie("", v), "zonder lijst telt het spel niet; hij komt terug");

    klopt(web_zet_start("dorp", "?mode=trein&stad=dorp", "sdmc:/switch/n/n.nro") && is("start.json", "{\"stad\":\"dorp\",\"zoek\":\"?mode=trein&stad=dorp\",\"terug\":\"sdmc:/switch/n/n.nro\",\"pakketten\":[\"dorp\",\"muts\",\"land-nl\"]}\n"), "start.json");
    extras_zet(mod, false);
    klopt(web_zet_start("dorp", "?a=\"},x", "x") && is("start.json", "{\"stad\":\"dorp\",\"zoek\":\"\",\"terug\":\"x\",\"pakketten\":[\"dorp\",\"land-nl\"]}\n"), "vreemde tekens gaan niet mee, en wat uit staat ook niet");
    pad("wens.json", q);
    bestand_schrijf(q, "{\"stad\":\"dorp\",\"zoek\":\"?stad=dorp&mode=tram\"}");
    klopt(web_wens(stad, z) && !strcmp(stad, "dorp") && !strcmp(z, "?stad=dorp&mode=tram") && !er("wens.json") && !web_wens(stad, z), "een wens geldt een keer");
    bestand_schrijf(q, "{\"stad\":\"../x\"}");
    klopt(!web_wens(stad, z) && !er("wens.json"), "een foute wens gaat weg");
    net_einde();
    return s_fout != 0;
}
