#include "hud.h"
#include <stdio.h>
#include "kwaliteit.h"
#include "spel.h"
#include "tekenen.h"
#include "wiskunde.h"

bool g_grote_kaart = false, g_meetscherm = false;
static const char* const SPUL[7] = {"Geen spullen", "Turbo", "Banaan", "Groen schild", "Rood schild", "Ster", "Bliksem"};

const char* hud_tijd(float s) {
    static char t[4][16];
    static int n = 0;
    n = (n + 1) % 4;
    const int d = (int)(s * 10.0f);
    snprintf(t[n], sizeof(t[n]), "%d:%02d.%d", d / 600 % 100, d / 10 % 60, d % 10);
    return t[n];
}
void hud_uitslag(char* uit, int maat) {
    const Kart* k = &g_karts[0];
    if (g_mode == MODE_POLICE) { snprintf(uit, (size_t)maat, "Gepakt na %s", hud_tijd(g_time)); return; }
    if (g_players == 1 && g_n_karts == 1) { snprintf(uit, (size_t)maat, "Klaar in %s, snelste ronde %s", hud_tijd(k->eind_t), hud_tijd(k->beste_t)); return; }
    if (g_players == 1) { snprintf(uit, (size_t)maat, "Je bent %de van %d", k->rank, g_n_karts); return; }
    int n = 0;
    for (int r = 1; r <= g_n_karts; r++) for (int i = 0; i < g_players; i++)
        if (g_karts[i].rank == r && n < maat) n += snprintf(uit + n, (size_t)(maat - n), "%sSpeler %d: %de", n ? ", " : "", i + 1, r);
}
// Kaart met de baan en de karts erop. Zonder ronddraaien: het noorden is boven.
static void kaartje(float x, float y, float b, float h, float mx, float mz, float schaal, float stip) {
    #define PX(v) (x + b * 0.5f + ((v) - mx) * schaal)
    #define PY(v) (y + h * 0.5f + ((v) - mz) * schaal)
    #define ERIN(a, c) ((a) > x + 4 && (a) < x + b - 4 && (c) > y + 4 && (c) < y + h - 4)
    ui_kaart(KAART_SPEL, x, y, b, h, mx, mz, schaal);
    const Kleur geel = RGB(0xF4B91D);
    if (g_mode == MODE_KART) for (int i = 0; i < g_route.n; i += 3) {
        const P2 p = g_route.p[i], q = g_route.p[(i + 3) % g_route.n];
        if (ERIN(PX(p.x), PY(p.z)) && ERIN(PX(q.x), PY(q.z))) ui_lijn(PX(p.x), PY(p.z), PX(q.x), PY(q.z), stip * 0.5f, geel);
    }
    for (int i = g_n_karts - 1; i >= 0; i--) {
        const Kart* k = &g_karts[i];
        const float px = clampf(PX(k->tx), x + 6, x + b - 6), py = clampf(PY(k->tz), y + 6, y + h - 6);
        if (!k->is_human) { ui_rect(px - stip * 0.5f, py - stip * 0.5f, stip, stip, kart_kleur(i)); continue; }
        // de spelers zijn pijltjes in de rijrichting
        const float fx = sinf(k->th) * stip * 1.3f, fz = cosf(k->th) * stip * 1.3f;
        ui_rond(px, py, stip * 1.1f, RGB(0xFFFFFF));
        ui_driehoek(px + fx, py + fz, px - fx * 0.7f - fz * 0.8f, py - fz * 0.7f + fx * 0.8f, px - fx * 0.7f + fz * 0.8f, py - fz * 0.7f - fx * 0.8f, kart_kleur(i));
    }
    #undef PX
    #undef PY
    #undef ERIN
}
void hud_teken(bool klein) {
    const Kleur wit = RGB(0xFFFFFF), geel = RGB(0xF4B91D);
    Kleur vlak = RGB(0x071D47);
    vlak.a = 0.82f;
    char t[64];
    if (g_players >= 2) {
        ui_rect(0, SCREEN_H * 0.5f - 2.0f, SCREEN_W, 4.0f, wit);
        if (g_players >= 3) ui_rect(SCREEN_W * 0.5f - 2.0f, 0, 4.0f, SCREEN_H, wit);
    }
    for (int i = 0; i < g_players; i++) {
        float v[4];
        beeld_vak(i, v);
        const Kart* k = &g_karts[i];
        const float x = v[0] + 16.0f, y = v[1] + 16.0f, r = x + 264.0f;
        ui_rect(x, y, 276, 62, vlak);
        ui_rect(x, y, 6, 62, kart_kleur(i));
        if (g_mode == MODE_KART && g_n_karts > 1) snprintf(t, sizeof(t), "%de van %d", k->rank, g_n_karts);
        else if (g_mode == MODE_KART) snprintf(t, sizeof(t), "%s", hud_tijd(k->klaar ? k->eind_t : g_time));
        else snprintf(t, sizeof(t), "Speler %d", i + 1);
        ui_tekst(x + 18, y + 12, 2, wit, t);
        snprintf(t, sizeof(t), "%d km/u", (int)(fabsf(k->v) * 3.6f));
        ui_tekst(r - ui_breedte(2, t), y + 12, 2, wit, t);
        if (g_mode == MODE_KART) {
            if (g_spel.spullen) ui_tekst(x + 18, y + 37, 2, geel, SPUL[k->item]);
            else if (k->beste_t > 0.0f) { snprintf(t, sizeof(t), "Beste %s", hud_tijd(k->beste_t)); ui_tekst(x + 18, y + 37, 2, geel, t); }
            snprintf(t, sizeof(t), "Ronde %d/%d", k->lap, g_spel.ronden);
            ui_tekst(r - ui_breedte(2, t), y + 37, 2, geel, t);
        } else ui_tekst(x + 18, y + 37, 2, geel, g_mode == MODE_POLICE ? hud_tijd(g_time) : g_spel.naam);
        const float mx = v[0] + v[2] * 0.5f, my = v[1] + v[3] * 0.32f;
        const int maat = g_players > 1 ? 7 : 11;
        if (g_mode == MODE_KART && g_aftel > -1.0f) {
            if (g_aftel > 0.0f) snprintf(t, sizeof(t), "%d", (int)ceilf(g_aftel)); else snprintf(t, sizeof(t), "Rijden!");
            ui_tekst(mx - ui_breedte(maat, t) * 0.5f, my, maat, geel, t);
        } else if (k->klaar) {
            snprintf(t, sizeof(t), g_n_karts > 1 ? "%de" : "Klaar", k->rank);
            ui_tekst(mx - ui_breedte(maat, t) * 0.5f, my, maat, geel, t);
        }
    }
    if (g_grote_kaart) {
        ui_rect(300, 60, 680, 590, vlak);
        kaartje(300, 60, 680, 590, g_karts[0].tx, g_karts[0].tz, 0.42f, 9.0f);
    } else if (g_players == 1 && klein) {
        ui_rect(SCREEN_W - 196, SCREEN_H - 196, 180, 180, vlak);
        kaartje(SCREEN_W - 196, SCREEN_H - 196, 180, 180, g_karts[0].tx, g_karts[0].tz, 0.22f, 7.0f);
    } else if (g_players == 3) {
        ui_rect(SCREEN_W * 0.5f + 2, SCREEN_H * 0.5f + 2, SCREEN_W * 0.5f, SCREEN_H * 0.5f, RGB(0x071D47));
        float x0 = 1e9f, x1 = -1e9f, z0 = 1e9f, z1 = -1e9f;
        for (int i = 0; i < 3; i++) { x0 = fminf(x0, g_karts[i].tx); x1 = fmaxf(x1, g_karts[i].tx); z0 = fminf(z0, g_karts[i].tz); z1 = fmaxf(z1, g_karts[i].tz); }
        const float s = clampf(fminf(560.0f / (x1 - x0 + 1.0f), 280.0f / (z1 - z0 + 1.0f)), 0.12f, 0.4f);
        kaartje(SCREEN_W * 0.5f + 2, SCREEN_H * 0.5f + 2, SCREEN_W * 0.5f - 2, SCREEN_H * 0.5f - 2, (x0 + x1) * 0.5f, (z0 + z1) * 0.5f, s, 9.0f);
    }
    if (g_flash > 0.01f) ui_rect(0, 0, SCREEN_W, SCREEN_H, (Kleur){1.0f, 0.96f, 0.5f, g_flash * 0.65f});
}
void hud_meting(void) {
    const Meetstand m = meting();
    static const char* const NAAM[DEEL_AANTAL] = {"Knoppen", "Wereld", "Tekenen", "Wisselen"};
    const Kleur wit = RGB(0xFFFFFF), geel = RGB(0xF4B91D);
    Kleur vlak = RGB(0x000000);
    vlak.a = 0.78f;
    const float x = SCREEN_W - 416, y = 16;
    char t[80];
    int opdrachten, punten;
    tekenen_telling(&opdrachten, &punten);
    ui_rect(x, y, 400, 216, vlak);
    snprintf(t, sizeof(t), "%.1f beelden per seconde", (double)m.fps);
    ui_tekst(x + 12, y + 10, 2, m.fps < 40.0f ? geel : wit, t);
    snprintf(t, sizeof(t), "Traagste 1%%: %.1f. Onder 40: %.1f%%", (double)m.laagste, (double)(m.onder40 * 100.0f));
    ui_tekst(x + 12, y + 34, 2, m.laagste < 40.0f ? geel : wit, t);
    for (int d = 0; d < DEEL_AANTAL; d++) {
        snprintf(t, sizeof(t), "%s %.2f ms, meest %.1f", NAAM[d], (double)m.deel[d], (double)m.meest[d]);
        ui_tekst(x + 12, y + 62 + d * 22, 2, wit, t);
    }
    snprintf(t, sizeof(t), "Trap %d, zicht %d m, scherp %d%%", kwaliteit_trap(), (int)kwaliteit_zicht(), (int)(kwaliteit_schaal() * 100.0f));
    ui_tekst(x + 12, y + 156, 2, wit, t);
    snprintf(t, sizeof(t), "%d opdrachten, %dk punten", opdrachten, punten / 1000);
    ui_tekst(x + 12, y + 180, 2, wit, t);
}
