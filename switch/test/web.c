// Proeft het ophalen van het echte spel (source/web.c). Gebruik: web <map die de SD-kaart speelt> <adres van de bron>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>
#include "../source/bestand.h"
#include "../source/tegel.h"
#include "../source/web.h"

static int s_fout = 0;
static char s_kaart[300];
static void klopt(bool ok, const char* wat) { printf("%s %s%s%s\n", ok ? "goed" : "FOUT", wat, ok ? "" : " / ", ok ? "" : net_fout()); s_fout += !ok; }
static NetStand af(void) { while (net_stand() == NET_BEZIG) usleep(2000); const NetStand s = net_stand(); net_weg(); return s; }
static void pad(const char* p, char* uit) { snprintf(uit, 700, "%s/brewser/apps/com.jwh.openworld/%s", s_kaart, p); }
static bool is(const char* p, const char* inhoud) { char q[700], t[400]; pad(p, q); return bestand_lees(q, t, sizeof(t)) && !strcmp(t, inhoud); }
static bool er(const char* p) { char q[700]; pad(p, q); return bestand_maat(q) >= 0; }
static void ververs(void) { web_vergeet(); steden_zoek(); extras_zoek(); }
static Extra* extra(const char* id) { for (int i = 0; i < g_n_extras; i++) if (!strcmp(g_extras[i].id, id)) return &g_extras[i]; return NULL; }
static const Stad* dorp(void) { return &g_steden[steden_index("dorp")]; }
static void zoek(const char* adres, const char* map) {
    char b[400], t[400];
    snprintf(b, sizeof(b), "%s/bron.txt", s_kaart);
    snprintf(t, sizeof(t), "%s/%s/\n", adres, map);
    bestand_schrijf(b, t);
    net_einde();
    net_begin(b);
    net_haal_lijst();
    af();
    const Stad* a; const Extra* e;
    overzicht_lees(net_lijst());
    if (net_aanbod(&a) >= 0) steden_aanbod(a, net_aanbod(&a));
    if (net_extras(&e) >= 0) extras_aanbod(e, net_extras(&e));
    ververs();
}
static NetStand haal(bool nieuwer) {
    WebVraag v; const char* u;
    const NetStand st = web_nodig(dorp(), nieuwer, &v, &u) && net_haal_web(&v) ? af() : NET_VRIJ;
    ververs();
    return st;
}

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    char sd[400], p[320], v[16], stad[32], z[WEB_ZOEK_MAX], q[700];
    snprintf(s_kaart, sizeof(s_kaart), "%s", argv[1]);
    snprintf(sd, sizeof(sd), "%s/opencity", s_kaart);
    net_map(s_kaart);
    web_begin(s_kaart);
    tegel_begin(s_kaart);
    extras_begin(sd);

    WebVraag w; const char* uitleg;
    Stad leeg = {.id = "dorp"};
    klopt(!web_nodig(&leeg, true, &w, &uitleg) && uitleg[0], "zonder internet en zonder spel: uitleg");
    zoek(argv[2], "web1");
    klopt(g_overzicht.web.er && g_overzicht.brewser.er, "het overzicht noemt het spel en Brewser");
    klopt(extra("muts") && !extra("muts")->spel && extras_zet(extra("muts"), true), "uitbreiding aan");
    klopt(extra("potje") && extra("potje")->spel && extras_zet(extra("potje"), true), "los spel aan");
    klopt(extra("land-nl") && !extras_zet(extra("land-nl"), true), "een land zet je niet zelf aan");
    klopt(steden_index("dorp") >= 0 && web_nodig(dorp(), true, &w, &uitleg) && w.spel.er && w.brewser.er && w.n == 4, "eerste keer: spel, Brewser, stad, land, uitbreiding en los spel");
    klopt(haal(true) == NET_KLAAR, "alles opgehaald");
    klopt(is("main.js", "een") && is("tex/a.txt", "aa") && is("oud.txt", "weg straks") && is("steden/dorp/data/net.bin", "net 1") && is("steden/muts/uitbreiding.js", "muts") && is("steden/potje/spellen/potje/spel.js", "potje"), "elk bestand op zijn plek");
    klopt(web_brewser(p) && web_versie("", v) && !strcmp(v, "1.0.0") && web_versie("dorp", v) && !strcmp(v, "1.0.0") && !er("nieuw~/main.js"), "versies bekend en niets half");
    pad("steden/dorp/bron.txt", q);
    klopt(bestand_lees(q, z, sizeof(z)) && strstr(z, "/pakweb/dorp/") && !strstr(z, "switch"), "het adres van het pakket staat erbij");
    klopt(web_nodig(dorp(), true, &w, &uitleg) && web_leeg(&w) && !web_nieuwer(&w), "daarna is er niets meer nodig");
    klopt(!strcmp(dorp()->hier, "1.0.0") && !strcmp(extra("muts")->hier, "1.0.0") && !strcmp(extra("land-nl")->hier, "1.0.0"), "het startscherm ziet wat er op de kaart staat");

    // web2: van alles wat hetzelfde bleef geeft de server nu iets kapots; alleen het nieuwe mag dus opgehaald worden
    zoek(argv[2], "web2");
    klopt(web_nodig(dorp(), false, &w, &uitleg) && web_leeg(&w), "vanzelf bijwerken uit: niets nodig");
    klopt(web_nieuwer(&w) == 1 && w.spel.er && !w.n, "er is precies een update");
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

    klopt(web_zet_start("dorp", "?mode=trein&stad=dorp", "sdmc:/switch/n/n.nro") && is("start.json", "{\"stad\":\"dorp\",\"zoek\":\"?mode=trein&stad=dorp\",\"terug\":\"sdmc:/switch/n/n.nro\",\"pakketten\":[\"dorp\",\"muts\",\"potje\",\"land-nl\"]}\n"), "start.json");
    extras_zet(extra("muts"), false);
    extras_zet(extra("potje"), false);
    extras_begin(sd);
    klopt(extra("potje") && extra("potje")->spel && !extra("potje")->aan, "na opnieuw openen is het nog steeds een los spel");
    klopt(web_zet_start("dorp", "?a=\"},x", "x") && is("start.json", "{\"stad\":\"dorp\",\"zoek\":\"\",\"terug\":\"x\",\"pakketten\":[\"dorp\",\"land-nl\"]}\n"), "vreemde tekens gaan niet mee, en wat uit staat ook niet");
    pad("wens.json", q);
    bestand_schrijf(q, "{\"stad\":\"dorp\",\"zoek\":\"?stad=dorp&mode=tram\"}");
    klopt(web_wens(stad, z) && !strcmp(stad, "dorp") && !strcmp(z, "?stad=dorp&mode=tram") && !er("wens.json") && !web_wens(stad, z), "een wens geldt een keer");
    bestand_schrijf(q, "{\"stad\":\"../x\"}");
    klopt(!web_wens(stad, z) && !er("wens.json"), "een foute wens gaat weg");
    char waar[420];
    pad("stap.txt", q);
    bestand_schrijf(q, "winkels\n64%\n210 512 900 2600\n");
    klopt(web_gestopt(waar, sizeof(waar)) && strstr(waar, "op 64%, bij: winkels. Geheugen: 210 van 512 MB en 900 van 2600 MB.") && !er("stap.txt") && !web_gestopt(waar, sizeof(waar)), "waar het laden stopte, een keer");
    bestand_schrijf(q, "klaar\n100%\n210 512 900 2600\n");
    klopt(!web_gestopt(waar, sizeof(waar)) && !er("stap.txt"), "na goed laden geen melding");
    bestand_schrijf(q, "%s%n\n\n");
    klopt(!web_gestopt(waar, sizeof(waar)) && !er("stap.txt"), "een half logboek telt niet");
    zoek(argv[2], "web4");
    klopt(web_verwijder("muts", false) && !er("steden/muts/uitbreiding.js") && !web_verwijder("../x", false) && !web_verwijder("../x", true), "verwijderen, en nooit buiten de map");
    ververs();
    klopt(!extra("muts")->hier[0] && dorp()->hier[0], "daarna staat het er niet meer");
    klopt(web_los("muts", "Muts", extra("muts")->basis, &w) && net_haal_web(&w) && af() == NET_KLAAR && is("steden/muts/uitbreiding.js", "muts"), "een los pakket ophalen");

    // een stad voor ons eigen programma: dan is er geen Brewser of los spel nodig
    const Stad* echt = &g_steden[steden_index("echt")];
    klopt(echt->eigen && !strcmp(echt->eigen_daar, "1.2.0") && echt->eigen_mb == 1, "de stad zegt zelf dat het zonder Brewser kan");
    klopt(web_nodig(echt, false, &w, &uitleg) && w.n == 1 && w.pak[0].eigen && !w.spel.er && !w.brewser.er, "alleen die stad is nodig");
    klopt(net_haal_web(&w) && af() == NET_KLAAR, "opgehaald");
    ververs();
    echt = &g_steden[steden_index("echt")];
    web_eigen_map("echt", q);
    snprintf(sd, sizeof(sd), "%s/inhoud.bin", q);
    klopt(!strcmp(echt->eigen_hier, "1.2.0") && !strcmp(echt->hier, "1.2.0") && bestand_maat(sd) == 6, "en hij staat in zijn eigen map");
    klopt(!web_nodig(echt, false, &w, &uitleg) || w.n == 0, "daarna is er niets meer nodig");
    klopt(web_verwijder("echt", true) && bestand_maat(sd) < 0, "en weer weg te halen");
    steden_brewser(true); ververs();
    klopt(!g_steden[steden_index("echt")].eigen, "wie Brewser kiest krijgt Brewser");
    steden_brewser(false); ververs();

    // de tegel: Sphaira komt uit een zip
    klopt(!tegel_er(p) && g_overzicht.sphaira.er, "Sphaira staat in het overzicht en nog niet op de kaart");
    klopt(net_haal_tegel(&g_overzicht.sphaira) && af() == NET_KLAAR && tegel_er(p), "Sphaira opgehaald en uitgepakt");
    snprintf(q, sizeof(q), "%s/sphaira/sphaira.zip.deel", s_kaart);
    klopt(bestand_maat(q) < 0, "de zip is weer weg");
    snprintf(q, sizeof(q), "%s/sphaira/sphaira.nro", s_kaart);
    remove(q);
    Deel fout = g_overzicht.sphaira;
    fout.sha256[0] = fout.sha256[0] == '0' ? '1' : '0';
    klopt(net_haal_tegel(&fout) && af() == NET_MIS && !tegel_er(p), "met een verkeerd controlegetal komt hij er niet op");
    net_einde();
    return s_fout != 0;
}
