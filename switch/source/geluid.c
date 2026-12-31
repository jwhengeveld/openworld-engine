// Zie geluid.h.
#include "geluid.h"
#include "draad.h"
#include "wiskunde.h"
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>

#define HZ 48000.0f
static _Atomic float s_vaart, s_gas, s_slip, s_hard, s_bel; static atomic_int s_soort, s_stappen;   // soort: 1 rijdt, 2 groot, 4 water, 8 stil, 16 sirene, 32 op rails

void geluid_zet(const Klank* k) {
    atomic_store(&s_vaart, fabsf(k->vaart)); atomic_store(&s_gas, k->gas); atomic_store(&s_slip, k->slip); atomic_store(&s_bel, k->stil ? 0 : k->bel);
    atomic_store(&s_soort, k->rijdt | k->groot << 1 | k->water << 2 | k->stil << 3 | k->sirene << 4 | k->rail << 5);
}
void geluid_klap(float hard) { atomic_store(&s_hard, clampf(hard, 0, 1)); }
void geluid_stap(void) { atomic_fetch_add(&s_stappen, 1); }

static float ruis(void) { static uint32_t z = 22222; z ^= z << 13; z ^= z >> 17; z ^= z << 5; return (float)(int32_t)z / 2147483648.0f; }
void geluid_maak(int16_t* uit, int n) {
    static float toer = 14, fase, laag, laag2, wind, band, piep, klap, plof, tik, hard, sterk, rijdt, loei, beurt, toon;
    static float rail, dreun, las, stoot, zoem, bel, slag, galm, belf;
    static float vogel, vtoon, vfase, wacht = 2; static int gedaan;
    const float v = atomic_load(&s_vaart), gas = atomic_load(&s_gas), slip = atomic_load(&s_slip), belt = atomic_load(&s_bel);
    const int soort = atomic_load(&s_soort);
    // vijf versnellingen: het toerental loopt op en valt terug bij het schakelen
    static const float TOP[6] = { 0, 6, 12, 19, 28, 60 };
    int g = 0;
    while (g < 4 && v > TOP[g + 1]) g++;
    const float deel = clampf((v - TOP[g]) / (TOP[g + 1] - TOP[g]), 0, 1);
    const float doel = (soort & 2 ? 0.62f : 1) * (v < 0.5f ? 14 + gas * 18 : 24 + deel * 34 + gas * 5);
    const float h = atomic_exchange(&s_hard, 0);
    if (h > 0) { klap = 1; hard = h; }
    for (int i = 0; i < n; i++) {
        const float r = ruis(), t = 1 / HZ;
        const bool aan = !(soort & 8);
        toer += (doel - toer) * t * 7;
        sterk += ((aan ? 1.0f : 0.0f) - sterk) * t * 8;
        rijdt += (((soort & 5) == 1 ? 1.0f : 0.0f) - rijdt) * t * 10;
        fase += toer * t;
        if (fase >= 1) fase -= 1;
        // vier ontstekingen per ronde, niet precies even sterk: daardoor klinkt het als een motor en niet als een fluit
        const float p = fase * 2 * PI_F;
        float m = sinf(p) * 0.30f + sinf(p * 2 + 0.6f) * 0.42f + sinf(p * 4) * 0.30f + sinf(p * 6 + 1.1f) * 0.22f + sinf(p * 8) * 0.20f;
        // de hoge delen maken hem hoorbaar op de kleine luidsprekers van de Switch, die onder de 300 Hz bijna niets doen
        m += sinf(p * 12 + 0.4f) * 0.20f + sinf(p * 16 + 2) * 0.17f + sinf(p * 22 + 0.9f) * 0.12f + sinf(p * 30) * 0.08f;
        m += r * 0.12f * (0.4f + gas);
        laag += (m - laag) * (0.09f + 0.10f * gas);
        laag2 += (laag - laag2) * 0.35f;
        wind += (r - wind) * 0.03f; band += (r - band) * 0.18f;
        float s = laag2 * (0.16f + 0.16f * gas) * rijdt;
        s += (wind * 0.9f + band * 0.10f) * clampf(v / 38, 0, 1) * 0.42f * rijdt;
        piep += (720 + 60 * sinf(fase * 6)) * t; if (piep > 1) piep -= 1;
        s += (sinf(piep * 2 * PI_F) * 0.05f + band * 0.16f) * slip * rijdt;
        // op rails: een lage dreun, het zoemen van de motoren en om de achttien meter een tik van de wielen
        rail += ((soort & 40) == 32 ? 1.0f - rail : -rail) * t * 6;
        if (rail > 0.01f) {
            dreun += (r - dreun) * 0.012f;
            las += v / 18 * t; if (las > 1) { las -= 1; stoot = 1; }
            if (stoot > 0) stoot -= t * 9;
            const float klop = stoot > 0.72f || (stoot > 0.3f && stoot < 0.55f) ? 1.0f : 0.0f;
            zoem += (70 + v * 21) * t; if (zoem > 1) zoem -= 1;
            const float w = zoem * 2 * PI_F;
            s += rail * (dreun * 2.6f * clampf(v / 16, 0, 1) + wind * 0.30f * clampf(v / 30, 0, 1) + band * 0.10f * klop * clampf(v / 10, 0, 1) + (sinf(w) + 0.4f * sinf(w * 2) + 0.25f * sinf(w * 3)) * 0.035f * gas * clampf(v / 2, 0.2f, 1));
        }
        // de bel van een overweg: drie tikken per seconde die kort naklinken
        bel += (belt - bel) * t * 5;
        if (bel > 0.004f) {
            slag += 3 * t; if (slag > 1) { slag -= 1; galm = 1; }
            galm -= galm * t * 7;
            belf += t; if (belf > 1) belf -= 1;
            const float o = belf * 2 * PI_F;
            s += (sinf(o * 1046) + 0.5f * sinf(o * 2217) + 0.25f * sinf(o * 3349)) * galm * bel * 0.10f;
        }
        // twee tonen om de beurt, met wat boventonen zoals een hoorn
        loei += ((soort & 24) == 16 ? 1.0f - loei : -loei) * t * 12;
        if (loei > 0.01f) { beurt += t; if (beurt > 1.1f) beurt -= 1.1f; toon += (beurt < 0.55f ? 440 : 587) * t; if (toon > 1) toon -= 1; const float o = toon * 2 * PI_F; s += (sinf(o) + 0.5f * sinf(o * 2) + 0.35f * sinf(o * 3) + 0.2f * sinf(o * 5)) * 0.055f * loei; }
        if (klap > 0) { klap -= t * 3.2f; plof += (r - plof) * 0.09f; s += (plof * 1.3f + band * 0.25f) * klap * klap * (0.25f + 0.6f * hard); }
        if (tik <= 0 && gedaan != atomic_load(&s_stappen)) { gedaan = atomic_load(&s_stappen); tik = 1; }
        if (tik > 0) { tik -= t * 13; s += (band * 0.34f + wind * 0.8f) * tik * tik; }
        // af en toe een vogel, ver weg
        if ((wacht -= t) < 0) { wacht = 0.15f + fabsf(r) * 0.25f; if (ruis() > 0.8f) wacht += 3 + fabsf(ruis()) * 6; vogel = 1; vtoon = 2600 + ruis() * 700; }
        if (vogel > 0) { vogel -= t * 11; vfase += (vtoon + 900 * vogel) * t; if (vfase > 1) vfase -= 1; s += sinf(vfase * 2 * PI_F) * vogel * (1 - vogel) * 0.045f * (1 - rijdt * 0.6f); }
        const float q = clampf(s * sterk, -0.9f, 0.9f);
        uit[i * 2] = uit[i * 2 + 1] = (int16_t)(q * 30000);
    }
}

#ifdef __SWITCH__
#include <switch.h>
#define STUK 800   // een zestigste tel
#define STUKKEN 4
static AudioOutBuffer s_b[STUKKEN]; static void* s_g[STUKKEN];
static Draad* s_draad; static atomic_bool s_stop; static bool s_aan;
static void speel(void* a) {
    (void)a;
    while (!atomic_load(&s_stop)) {
        AudioOutBuffer* b = NULL; u32 n = 0;
        if (R_FAILED(audoutWaitPlayFinish(&b, &n, 100000000ULL)) || !n || !b) continue;
        geluid_maak(b->buffer, STUK);
        audoutAppendAudioOutBuffer(b);
    }
}
void geluid_begin(void) {
    if (s_aan || R_FAILED(audoutInitialize())) return;
    s_aan = true;
    if (R_FAILED(audoutStartAudioOut())) { geluid_einde(); return; }
    for (int i = 0; i < STUKKEN; i++) {
        if (!(s_g[i] = aligned_alloc(0x1000, 0x1000))) { geluid_einde(); return; }
        memset(s_g[i], 0, 0x1000);
        s_b[i] = (AudioOutBuffer){ .buffer = s_g[i], .buffer_size = 0x1000, .data_size = STUK * 4 };
        audoutAppendAudioOutBuffer(&s_b[i]);
    }
    atomic_store(&s_stop, false);
    s_draad = draad_start(speel, NULL, 2, true);
}
void geluid_einde(void) {
    if (!s_aan) return;
    atomic_store(&s_stop, true);
    draad_wacht(s_draad); s_draad = NULL;
    audoutStopAudioOut(); audoutExit();
    for (int i = 0; i < STUKKEN; i++) { free(s_g[i]); s_g[i] = NULL; }
    s_aan = false;
}
#else
void geluid_begin(void) {}
void geluid_einde(void) {}
#endif
