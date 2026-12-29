// Laat de computer elke baan van elke stad rijden en telt wie er vastloopt. Met 'meten' erachter gaat het om de tijd:
// dan worden de zwaarste beelden gezocht en komt er per deel uit wat het kost.
// Gebruik: rijden <map met romfs> [meten]
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../source/geluid.h"
#include "../source/hud.h"
#include "../source/kwaliteit.h"
#include "../source/spel.h"
#include "../source/tekenen.h"

extern bool g_verf;
extern long g_opdrachten, g_punten, g_bytes, g_te_veel;
void geluid_stap(float s, bool t) { (void)s; (void)t; }
void geluid_bel(float d) { (void)d; }
void geluid_klap(float d) { (void)d; }
static int s_fout = 0;
static void klopt(bool ok, const char* wat) { printf("%s %s\n", ok ? "goed" : "FOUT", wat); s_fout += !ok; }
static const Invoer NIETS[MAX_SPELERS];

static void laad(const char* rom, const char* stad) {
    char p[400];
    snprintf(p, sizeof(p), "%s/cities/%s/world.bin", rom, stad);
    if (!wereld_lees(&g_wereld, p)) { printf("FOUT %s is er niet\n", p); exit(1); }
    vnet_bouw(&g_wereld);
}
static void proef(const char* rom, const char* stad) {
    char t[200];
    laad(rom, stad);
    srand(1);
    printf("     %s: %d kruispunten en bochten in het net\n", stad, vnet_knopen());
    int b[SG_BANEN_LIJST];
    const int n = banen_van(stad, b);
    for (int i = 0; i < g_sg.n_banen; i++) {
        bool mee = !strcmp(g_sg.banen[i].stad, "*");
        for (int j = 0; j < n; j++) mee |= b[j] == i;
        if (!mee) continue;
        SpelDef d = g_sg.spellen[0];
        d.ronden = 2;
        if (!spel_begin(&d, i, 1)) { snprintf(t, sizeof(t), "%s: %s is te rijden", stad, g_sg.banen[i].naam); klopt(false, t); continue; }
        // hoeveel van de route ligt echt op straat, en raakt hij gebouwen?
        int naast = 0, muur = 0;
        for (int k = 0; k < g_route.n; k++) { naast += weg_afstand(g_route.p[k].x, g_route.p[k].z) > 1.0f; muur += gebouw_ruimte(g_route.p[k].x, g_route.p[k].z, 2.0f) < 1.6f; }
        g_zelf = true;
        int vast = 0, gras = 0, tel = 0, stap = 0;
        bool klaar = false;
        for (; stap < 60 * 500 && !klaar; stap++) {
            float voor[MAX_KARTS];
            for (int k = 0; k < g_n_karts; k++) voor[k] = g_karts[k].vast_t;
            step_game(NIETS);
            for (int k = 0; k < g_n_karts; k++) { vast += voor[k] > 1.48f && g_karts[k].vast_t <= 0.0f; gras += g_karts[k].op_gras; tel++; }
            klaar = true;
            for (int k = 0; k < g_n_karts; k++) klaar &= g_karts[k].klaar;
        }
        int binnen = 0;
        float eerste = 1e9f, laatste = 0;
        for (int k = 0; k < g_n_karts; k++) if (g_karts[k].klaar) { binnen++; eerste = fminf(eerste, g_karts[k].eind_t); laatste = fmaxf(laatste, g_karts[k].eind_t); }
        const bool goed = klaar && vast <= 2 && naast <= g_route.n / 50 && muur == 0;
        snprintf(t, sizeof(t), "%s, %s: %d m, eerste na %.0f s (%.0f km/u), %d van %d binnen (laatste na %.0f s), %d keer vast, %.1f%% naast de weg, route %d naast en %d te krap", stad, g_sg.banen[i].naam,
                 (int)g_route.lengte, (double)eerste, (double)(g_route.lengte * 2 / eerste * 3.6f), binnen, g_n_karts, (double)laatste, vast, 100.0 * gras / (tel ? tel : 1), naast, muur);
        klopt(goed, t);
    }
    // vrij rijden en politie: een minuut lang, met een speler die ook over straat rijdt
    for (int s = 0; s < g_sg.n_spellen; s++) {
        if (g_sg.spellen[s].soort == MODE_KART) continue;
        spel_begin(&g_sg.spellen[s], -1, 1);
        g_zelf = true;
        const float x0 = g_karts[1].x, z0 = g_karts[1].z;
        float weg = 0, dicht = 1e9f, ver = 0;
        int vast = 0, gras = 0, tel = 0;
        for (int k = 0; k < 60 * 60 && !g_afgelopen; k++) {
            float voor[MAX_KARTS];
            for (int i = 0; i < g_n_karts; i++) voor[i] = g_karts[i].vast_t;
            step_game(NIETS);
            for (int i = 1; i < g_n_karts; i++) {
                vast += voor[i] > 1.48f && g_karts[i].vast_t <= 0.0f; gras += g_karts[i].op_gras; tel++;
                weg += fabsf(g_karts[i].v) * STAP / (float)(g_n_karts - 1);
                dicht = fminf(dicht, hypotf(g_karts[i].x - g_karts[0].x, g_karts[i].z - g_karts[0].z));
            }
            ver = fmaxf(ver, hypotf(g_karts[1].x - x0, g_karts[1].z - z0));
        }
        snprintf(t, sizeof(t), "%s, %s: gemiddeld %.0f m gereden in %.0f s, %d keer vast, %.1f%% naast de weg, dichtste %.0f m", stad, g_sg.spellen[s].naam, (double)weg, (double)g_time, vast, 100.0 * gras / tel, (double)dicht);
        klopt(weg > g_time * 4 && vast <= 4 && ver > 60 && (g_sg.spellen[s].soort != MODE_POLICE || dicht < 30), t);
    }
    g_zelf = false;
}

// ---- bijstellen: een nagespeeld toestel dat bij veel zicht te traag is ----
static float s_last;  // hoe zwaar het toneel nu is
static float kost(void) { const float z = kwaliteit_zicht() / 520.0f, p = kwaliteit_schaal(); return s_last * (0.25f + 0.55f * z * z + 0.20f * p * p); }
static float draai(float seconden, int* wissels, float* onder) {
    int n = 0, traag = 0, trap = kwaliteit_trap();
    double som = 0;
    for (float t = 0; t < seconden * 1000.0f; n++) {
        const float c = kost(), ms = c > 16.7f ? c : 16.7f;  // met drie buffers loopt het gemiddelde mee met de kosten
        kwaliteit_deel(DEEL_TEKENEN, c * 0.7f);
        kwaliteit_beeld(ms);
        if (kwaliteit_wil_wachten()) kwaliteit_gewacht(c);
        *wissels += kwaliteit_trap() != trap; trap = kwaliteit_trap();
        traag += ms > 25.0f; som += ms; t += ms;
    }
    *onder = (float)traag / (float)n;
    return (float)(1000.0 * n / som);
}
static void proef_kwaliteit(void) {
    int w = 0;
    float onder;
    char t[200];
    kwaliteit_begin(1);
    s_last = 10; float fps = draai(20, &w, &onder);
    klopt(w == 0 && kwaliteit_trap() == 0, "licht toneel: alles blijft aan");
    s_last = 30; fps = draai(20, &w, &onder);
    snprintf(t, sizeof(t), "zwaar toneel (30 ms op volle sterkte): %.1f beelden per seconde, %.1f%% onder de 40, trap %d", (double)fps, (double)(onder * 100), kwaliteit_trap());
    klopt(fps > 48 && onder < 0.06f, t);
    w = 0; fps = draai(120, &w, &onder);
    snprintf(t, sizeof(t), "en het blijft staan: %d wissels in twee minuten, %.2f%% onder de 40", w, (double)(onder * 100));
    klopt(w <= 6 && onder < 0.01f, t);
    s_last = 9; w = 0; draai(60, &w, &onder);
    klopt(kwaliteit_trap() == 0, "wordt het weer licht, dan komt alles terug");
}

// ---- meten ----
static int vergelijk(const void* a, const void* b) { const float x = *(const float*)a, y = *(const float*)b; return (x > y) - (x < y); }
static void meet(const char* rom, const char* stad, int spelers) {
    laad(rom, stad);
    tekenen_wereld(&g_wereld);
    kaart_maak(KAART_SPEL, &g_wereld);
    int b[SG_BANEN_LIJST];
    const int n = banen_van(stad, b);
    for (int trap = 0; trap < 2; trap++) {
        static float ws[40000], ts[40000];
        int m = 0;
        long od = 0, pu = 0, by = 0, od_m = 0, pu_m = 0;
        kwaliteit_begin(trap ? 4 : 1);  // vol zicht, en zoals vier spelers beginnen
        for (int i = 0; i < n; i++) {
            spel_begin(&g_sg.spellen[0], b[i], spelers);
            tekenen_route();
            g_zelf = true;
            for (int k = 0; k < 60 * 60 && m < 40000; k++) {
                const double t0 = tijd_ms();
                spel_tijd(STAP * 1.0001f, NIETS);
                const double t1 = tijd_ms();
                g_opdrachten = g_punten = g_bytes = 0;
                tekenen_spel(); hud_teken(true); tekenen_klaar();
                const double t2 = tijd_ms();
                ws[m] = (float)(t1 - t0); ts[m] = (float)(t2 - t1); m++;
                od += g_opdrachten; pu += g_punten; by += g_bytes;
                if (g_opdrachten > od_m) od_m = g_opdrachten;
                if (g_punten > pu_m) pu_m = g_punten;
            }
        }
        qsort(ws, (size_t)m, sizeof(float), vergelijk); qsort(ts, (size_t)m, sizeof(float), vergelijk);
        printf("%s, %d speler(s), zicht %.0f m, %d beelden: wereld %.4f ms (99%%: %.4f), tekenen %.4f ms (99%%: %.4f), opdrachten %ld (meest %ld), driehoeken %ldk (meest %ldk), %ld kB per beeld\n",
               stad, spelers, (double)kwaliteit_zicht(), m, (double)ws[m / 2], (double)ws[m * 99 / 100], (double)ts[m / 2], (double)ts[m * 99 / 100], od / m, od_m, pu / m / 3000, pu_m / 3000, by / m / 1024);
    }
}
static void meet_laden(const char* rom, const char* stad) {
    const double t0 = tijd_ms();
    laad(rom, stad);
    const double t1 = tijd_ms();
    int b[SG_BANEN_LIJST];
    banen_van(stad, b);
    spel_begin(&g_sg.spellen[0], b[0], 1);
    const double t2 = tijd_ms();
    tekenen_wereld(&g_wereld);
    const double t3 = tijd_ms();
    const int doel = vnet_dichtst(400, 400);
    vnet_wijs(doel);
    printf("%s laden: lezen en net %.1f ms, route %.1f ms, omzetten %.1f ms; één zoektocht van de politie %.2f ms\n", stad, t1 - t0, t2 - t1, t3 - t2, tijd_ms() - t3);
}

int main(int argc, char** argv) {
    if (argc < 2) return 2;
    setvbuf(stdout, NULL, _IOLBF, 0);
    g_verf = false;
    spelgegevens_begin("/bestaat/niet", argv[1]);
    if (!tekenen_begin()) return 2;
    if (argc > 2) {
        meet_laden(argv[1], "nieuwegein");
        for (int s = 1; s <= 4; s += s) { meet(argv[1], "nieuwegein", s); meet(argv[1], "ijsselstein", s); }
        return 0;
    }
    proef(argv[1], "nieuwegein");
    proef(argv[1], "ijsselstein");
    proef_kwaliteit();
    wereld_vrij(&g_wereld);
    return s_fout != 0;
}
