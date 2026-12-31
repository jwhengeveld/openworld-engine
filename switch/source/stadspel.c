// Zie stadspel.h.
#include "stadspel.h"
#include "draad.h"
#include "geluid.h"
#include "gl3.h"
#include "grond.h"
#include "leven.h"
#include "speler.h"
#include "tekenen.h"
#include "vakken.h"
#include "verkeer.h"
#include "wegen.h"
#include "wiskunde.h"
#include <stdio.h>
#include <string.h>

#define WIT RGB(0xffffff)
#define DONKER ((Kleur){ 0.03f, 0.06f, 0.12f, 0.78f })
#define GEEL RGB(0xffc83d)

enum { LAAD, SPEEL, PAUZE, MIS };
static int s_stand, s_regel, s_laadt; static float s_tijd, s_start[4], s_klaar, s_uitleg;
static bool s_vakken;
static float s_schaal, s_gem, s_wacht, s_plafond;    // hoe groot de stad getekend wordt, en hoe lang een beeld gemiddeld duurt
static VSpeler s_v;

static const char* s_fout;
static int s_beelden; static float s_som, s_hoogst;    // voor het verslag

bool stadspel_speelt(void) { return s_stand == SPEEL || s_stand == PAUZE; }
const char* stadspel_fout(void) { return s_fout; }
static void verslag(const char* wat) { fprintf(stderr, "%s\n", wat); }
// Elke tien tellen een regel: hoe snel, en of het rekenen of het tekenen de tijd kost.
static void meet(float echt, double werk) {
    static float tijd, som_werk; static int n;
    tijd += echt; som_werk += (float)werk; n++;
    if (tijd < 10) return;
    fprintf(stderr, "%.0f per tel, rekenen %.1f ms, %d keer, %d driehoeken, stad op %.0f%%, grof %.2f, bij %.0f %.0f\n", (float)n / tijd, som_werk / (float)n, g_telling.keer,
            g_telling.drie, s_schaal * 100, g_grof, g_ik.x, g_ik.z);
    tijd = som_werk = 0; n = 0;
}
bool stadspel_begin(const char* map) {
    Pak p;
    s_fout = NULL; s_beelden = 0; s_som = s_hoogst = 0;
    pak_bundel(map);
    s_stand = LAAD; s_laadt = 0; s_tijd = s_klaar = 0; s_vakken = false; s_regel = 0; s_uitleg = 14;
    s_schaal = 0.8f; s_plafond = 1; s_gem = 1 / 30.0f; s_wacht = 1; g_grof = 1.3f;
    const bool goed = schilder_begin(map, &p) && wegen_lees(&p);
    if (goed) pak_f32s(&p, s_start, 4);
    if (p.b) pak_dicht(&p);
    verslag(goed ? "basis goed" : "basis.bin niet te lezen");
    if (!goed || !leven_begin(map) || !grond_begin(map) || !vakken_begin(map)) { verslag("leven, grond of vast niet te lezen"); s_stand = MIS; return false; }
    verslag("begin goed");
    s_vakken = true;
    grond_plek(s_start[2], s_start[3]); vakken_plek(s_start[2], s_start[3], 0, 0);
    return true;
}
void stadspel_einde(void) {
    if (stadspel_speelt()) {
        geluid_einde();
        verkeer_einde();
        fprintf(stderr, "%d beelden, gemiddeld %.1f ms, hoogste %.0f ms, stad op %.0f%%, grof %.2f\n", s_beelden, s_beelden ? s_som / (float)s_beelden * 1000 : 0, s_hoogst * 1000, s_schaal * 100, g_grof);
    }
    if (s_vakken) vakken_einde();
    grond_einde(); leven_einde(); wegen_einde(); schilder_einde();
    pak_bundel("");
    s_vakken = false; s_stand = MIS;
    glBindVertexArray(0);
}
static void laadscherm(float deel) {
    tekenen_leeg(RGB(0x071D47));
    ui_tekst(96, 300, 6, WIT, g_stad.naam);
    ui_rect(96, 392, 1088, 6, (Kleur){ 1, 1, 1, 0.18f });
    ui_rect(96, 392, 1088 * deel, 6, GEEL);
    tekenen_klaar();
}
static void begin_spel(void) {
    speler_begin(s_start[2], s_start[3], 0, 1);
    static const float ROOD[3] = { 0.32f, 0.015f, 0.015f };
    const int a = wagen_nr("mini21");
    speler_auto(a < 0 ? 0 : a, ROOD);
    speler_op_weg();
    verkeer_begin();
    geluid_begin();
    s_stand = SPEEL; s_tijd = 13;
    verslag("spelen");
}
static void laden(void) {
    // eerst de shaders, dan de tegels rond het begin; daarna nog even de platen, anders begin je in een grijze stad
    if (s_laadt == 0) { const float d = schilder_klaarzetten(); laadscherm(d * 0.6f); if (d >= 1) { s_laadt = 1; verslag("shaders goed"); } return; }
    vakken_plek(s_start[2], s_start[3], 0, 0);
    static int meest;
    const int nog = vakken_kaart(6u << 20);
    if (s_laadt == 1) { s_laadt = 2; meest = nog > 0 ? nog : 1; }
    if (nog > meest) meest = nog;
    if (nog == 0 && grond_er(s_start[2], s_start[3])) s_klaar += 1;
    laadscherm(0.6f + 0.4f * (1 - (float)nog / (float)meest));
    if (s_klaar > 3) begin_spel();
}
// Zo groot mogelijk tekenen en toch vloeiend blijven: wordt het te zwaar, dan eerst minder beeldpunten en klein spul eerder weg.
static void kwaliteit(float dt) {
    s_gem += (dt - s_gem) * 0.06f;
    if ((s_wacht -= dt) > 0) return;
    if (s_gem > 0.0365f && s_schaal > 0.5f) { s_plafond = s_schaal; s_schaal -= 0.08f; g_grof = fminf(2.4f, g_grof + 0.18f); s_wacht = 1.2f; }
    else if (s_gem < 0.0195f && s_schaal < 1) {
        // niet meteen terug naar wat net te zwaar was
        const float doel = s_schaal + 0.08f;
        if (doel < s_plafond - 0.01f || s_plafond >= 1) { s_schaal = fminf(1, doel); g_grof = fmaxf(1, g_grof - 0.18f); }
        else s_plafond = fminf(1, s_plafond + 0.02f);
        s_wacht = 2.5f;
    }
}
static void klank(void) {
    static int s_pas;
    const Klank k = { g_ik.v, g_ik.gas, g_ik.slip, g_ik.stand == S_AUTO, g_ik.soort >= 0 && g_wagen[g_ik.soort].groot, g_ik.water, s_stand != SPEEL };
    geluid_zet(&k);
    if (g_ik.klap > 0) { geluid_klap(g_ik.klap / 14); g_ik.klap = 0; }
    // twee voetstappen in elke ronde van de beweging
    const int pas = (int)floorf(g_ik.fase * 2);
    if (pas != s_pas && g_ik.stand == S_LOPEN && g_ik.v > 0.3f && g_ik.lucht < 0.1f) geluid_stap();
    s_pas = pas;
}
static void tekst_midden(float y, int maat, Kleur k, const char* t) { ui_tekst(640 - ui_breedte(maat, t) / 2, y, maat, k, t); }
static void regel(float y, const char* t) {
    const float b = ui_breedte(3, t) + 48;
    ui_rect(640 - b / 2, y, b, 48, DONKER);
    tekst_midden(y + 14, 3, WIT, t);
}
static void meters(void) {
    if (g_ik.stand == S_AUTO) {
        char t[24];
        snprintf(t, sizeof(t), "%d", (int)(fabsf(g_ik.v) * 3.6f + 0.5f));
        ui_rect(1072, 624, 176, 64, DONKER);
        ui_tekst(1164 - ui_breedte(6, t), 636, 6, WIT, t);
        ui_tekst(1176, 656, 2, (Kleur){ 1, 1, 1, 0.75f }, "km/u");
    }
    if (g_ik.water && g_ik.stand == S_AUTO) regel(620, "Je ligt in het water. B zet je terug op de weg");
    else if (s_uitleg > 0) regel(32, g_ik.stand == S_AUTO ? "ZR gas   ZL rem   B handrem   Y uitstappen   + menu" : "B rennen   A springen   Y instappen   + menu");
    else if (speler_instap()) regel(620, "Y instappen");
}
static const char* MENU[] = { "Verder", "Terug op de weg", "Andere auto", "Stoppen" };
#define REGELS 4
static SpelVraag pauze(const Invoer* k) {
    static float s_oud;
    if ((k->nieuw & K_NEER) || (k->y < -0.5f && s_oud >= -0.5f)) s_regel = (s_regel + 1) % REGELS;
    if ((k->nieuw & K_OP) || (k->y > 0.5f && s_oud <= 0.5f)) s_regel = (s_regel + REGELS - 1) % REGELS;
    s_oud = k->y;
    if (k->nieuw & (K_B | K_PLUS)) { s_stand = SPEEL; return SPEL_DOOR; }
    if (!(k->nieuw & K_A)) return SPEL_DOOR;
    if (s_regel == 3) return SPEL_STOP;
    if (s_regel == 1) speler_op_weg();
    if (s_regel == 2) {
        int s = g_ik.soort;
        do s = (s + 1) % g_wagens; while (!strcmp(g_wagen[s].soort, "fiets"));
        const float K[3] = { 0.03f, 0.10f, 0.24f };
        if (g_ik.stand != S_AUTO) speler_op_weg();
        speler_auto(s, K);
        return SPEL_DOOR;
    }
    s_stand = SPEEL;
    return SPEL_DOOR;
}
static void menu(void) {
    ui_rect(0, 0, 1280, 720, (Kleur){ 0.02f, 0.05f, 0.12f, 0.62f });
    ui_tekst(96, 150, 6, WIT, g_stad.naam);
    for (int i = 0; i < REGELS; i++) {
        const float y = 270 + 72 * (float)i;
        if (i == s_regel) ui_rect(96, y, 440, 58, WIT);
        ui_tekst(120, y + 19, 3, i == s_regel ? RGB(0x071D47) : WIT, MENU[i]);
    }
    char t[96];
    snprintf(t, sizeof(t), "%.0f beelden per tel, stad op %.0f%%", 1 / fmaxf(0.001f, s_gem), s_schaal * 100);   // om door te geven als het hapert
    ui_tekst(96, 620, 2, (Kleur){ 1, 1, 1, 0.6f }, t);
}
static void verkeer_teken(void) {
    const Drukte* d = verkeer();
    for (int i = 0; i < d->na; i++) {
        const VAuto* a = &d->a[i];
        const WagenSoort* t = &g_wagen[a->soort];
        const WagenStand w = { a->x, a->y, a->z, a->h, a->op, 0, { a->kleur[0], a->kleur[1], a->kleur[2] }, a->weg, (float)(a->id % 997) * 0.998f + 0.001f,
            clampf(a->stuur, -0.7f, 0.7f) + (a->staat ? -10 : a->rem ? 10 : 0), (float)a->licht };
        if (!schilder_te_zien(a->x, a->y + 1, a->z, t->L)) continue;
        leven_wagen(a->soort, &w, false);
        const float dx = a->x - g_ik.x, dz = a->z - g_ik.z, v = sqrtf(dx * dx + dz * dz);
        if (v < 95) leven_schaduw(a->x, a->y, a->z, a->h, tanf(a->op), t->L / 2 - 0.06f, t->half + 0.02f, 0.82f * (1 - v / 130));
        if (v < 22 && !a->staat && a->wie >= 0) {
            const float c = cosf(a->h), s = -sinf(a->h);
            const MensStand m = { a->x + c * t->oog[0] - s * t->oog[2], a->y + t->oog[1], a->z + s * t->oog[0] + c * t->oog[2], a->h, 1, a->op, 0, 0, NULL, NULL };
            leven_bestuurder(a->wie, a->soort, &m);
        }
    }
    for (int i = 0; i < d->nf; i++) {
        const VFiets* f = &d->f[i];
        const WagenStand w = { f->x, f->y, f->z, f->h, 0, f->helt, { f->kleur[0], f->kleur[1], f->kleur[2] }, f->weg, 0.3f + 0.01f * (float)i, -f->helt * 1.6f, 0 };
        leven_wagen(f->soort, &w, false);
        const MensStand m = { f->x, f->y, f->z, f->h, 1, 0, f->helt, 0, KLEREN[i % 12], KLEREN[12 + i % 6] };
        leven_mens(f->wie, H_FIETS, f->weg / leven_pas(f->wie, H_FIETS), &m);
        leven_schaduw(f->x, f->y, f->z, f->h, 0, 0.82f, 0.13f, 0.5f);
    }
    for (int i = 0; i < d->nm; i++) {
        const VMens* q = &d->m[i];
        const MensStand m = { q->x, q->y, q->z, q->h, q->maat, 0, 0, 0, q->jas >= 0 ? KLEREN[q->jas] : NULL, q->broek >= 0 ? KLEREN[q->broek] : NULL };
        leven_mens(q->wie, q->v < 0.2f ? H_STA : q->v > 2.3f ? H_REN : H_LOOP, q->fase, &m);
        const float dx = q->x - g_ik.x, dz = q->z - g_ik.z;
        if (dx * dx + dz * dz < 1600) leven_schaduw(q->x, q->y, q->z, q->h, 0, 0.2f, 0.21f, 0.5f);
    }
}
SpelVraag stadspel_beeld(const Invoer in[MAX_SPELERS], float echt) {
    const float dt = clampf(echt, 0.001f, 0.1f);
    const double begin = draad_ms();
    const Invoer* k = &in[0];
    for (int i = 0; i < MAX_SPELERS; i++) if (in[i].vast || in[i].nieuw) { k = &in[i]; break; }   // wie iets doet, speelt
    if (s_stand == MIS) return SPEL_STOP;
    if (s_stand == LAAD) { laden(); return SPEL_DOOR; }
    if (s_stand == PAUZE) { if (pauze(k) == SPEL_STOP) return SPEL_STOP; }
    else if (k->nieuw & K_PLUS) { s_stand = PAUZE; s_regel = 0; }
    else {
        s_tijd += dt; s_uitleg -= dt;
        const bool rijdt = g_ik.stand == S_AUTO;
        const uint32_t gas = k->los ? K_A : K_ZR, rem = k->los ? K_B : K_ZL;
        Sturing s = { .stuur = k->x, .gas = (k->vast & gas ? 1.0f : 0) - (k->vast & rem ? 1.0f : 0), .lx = k->x, .ly = k->y, .kx = k->kx, .ky = k->ky,
            .rem_hand = k->vast & (k->los ? K_SR : K_B), .ren = k->vast & (K_B | K_LS), .spring = k->nieuw & K_A, .stap = k->nieuw & K_Y,
            .wissel_oog = k->nieuw & K_RS, .achter = rijdt && (k->vast & K_L) };
        if (rijdt && g_ik.water && (k->nieuw & K_B)) speler_op_weg();
        // in gelijke stapjes van ongeveer een zestigste, dan rijdt hij bij 30 beelden net zo als bij 60. Nooit een heel klein stapje: dat telt als botsen
        const int stapjes = (int)ceilf(dt * 60 - 0.25f) > 1 ? (int)ceilf(dt * 60 - 0.25f) : 1;
        for (int i = 0; i < stapjes; i++) { speler_stap(&s, dt / (float)stapjes); s.stap = s.spring = s.wissel_oog = false; }
        kwaliteit(dt);
        s_beelden++; s_som += echt;
        if (echt > s_hoogst && s_beelden > 30) s_hoogst = echt;
    }
    klank();
    speler_vraag(&s_v);
    if (s_stand == SPEEL) verkeer_stap(dt, &s_v);
    vakken_plek(g_ik.x, g_ik.z, g_ik.vx, g_ik.vz);
    vakken_kaart(1u << 20);

    Kijk kijk = { .tijd = s_tijd };
    int b, h, onder;
    speler_kijk(&kijk, s_stand == PAUZE ? 0.0001f : dt);
    tekenen_maten(&b, &h, &onder);
    schilder_beeld(&kijk, b, h, onder, s_schaal);
    leven_leeg(&kijk);
    vakken_teken();
    verkeer_teken();
    speler_teken();
    schilder_af();
    tekenen_erover();
    if (s_stand == PAUZE) menu(); else meters();
    tekenen_klaar();
    if (s_stand == SPEEL) meet(echt, draad_ms() - begin);
    return SPEL_DOOR;
}
