#include "starter.h"
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "bestand.h"
#include "steden.h"

#define PAD 320
static void in_map(const char* sd, const char* naam, char* uit) { snprintf(uit, PAD, "%.200s/programma/%s", sd, naam); }

static uint32_t u32(const unsigned char* p) { return p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }
static uint64_t u64(const unsigned char* p) { return u32(p) | (uint64_t)u32(p + 4) << 32; }

// Opbouw: NroStart (16 bytes), NroHeader met 'NRO0' en de grootte van de code op 0x18; daarachter 'ASET' met plek en
// grootte van het icoon, de NACP en de romfs. De versie staat op 0x3060 in de NACP.
bool nro_versie(const char* pad, char uit[16]) {
    uit[0] = '\0';
    const long maat = bestand_maat(pad);
    if (maat < 0x100 || maat > (long)NRO_MAX_BYTES) return false;
    FILE* f = fopen(pad, "rb");
    if (!f) return false;
    unsigned char k[0x20], a[0x38];
    bool ok = fread(k, 1, sizeof(k), f) == sizeof(k) && !memcmp(k + 0x10, "NRO0", 4);
    const uint64_t code = ok ? u32(k + 0x18) : 0;
    ok = ok && code >= 0x80 && code + sizeof(a) <= (uint64_t)maat && !fseek(f, (long)code, SEEK_SET) &&
         fread(a, 1, sizeof(a), f) == sizeof(a) && !memcmp(a, "ASET", 4);
    if (ok) {
        // elk deel moet binnen het bestand liggen, anders is het afgekapt
        const uint64_t rest = (uint64_t)maat - code;
        for (int i = 0; i < 3; i++) {
            const uint64_t o = u64(a + 8 + i * 16), n = u64(a + 16 + i * 16);
            if (o > rest || n > rest - o) ok = false;
        }
        const uint64_t nacp = u64(a + 0x18);
        ok = ok && u64(a + 0x20) >= 0x3070 && !fseek(f, (long)(code + nacp + 0x3060), SEEK_SET) && fread(uit, 1, 15, f) == 15;
    }
    fclose(f);
    uit[ok ? 15 : 0] = '\0';
    return ok && versie_goed(uit);
}

long long nro_romfs(const char* pad) {
    char v[16];
    if (!nro_versie(pad, v)) return -1;  // kijkt ook na dat elk deel binnen het bestand ligt
    FILE* f = fopen(pad, "rb");
    if (!f) return -1;
    unsigned char k[0x20], a[0x38];
    long long uit = -1;
    if (fread(k, 1, sizeof(k), f) == sizeof(k) && !fseek(f, (long)u32(k + 0x18), SEEK_SET) && fread(a, 1, sizeof(a), f) == sizeof(a) && u64(a + 0x30))
        uit = (long long)(u32(k + 0x18) + u64(a + 0x28));
    fclose(f);
    return uit;
}

static void lees_proef(const char* sd, char versie[16], int* keer) {
    char p[PAD], t[64];
    in_map(sd, "proef.txt", p);
    versie[0] = '\0';
    *keer = 0;
    if (bestand_lees(p, t, sizeof(t)) && sscanf(t, "%15s %d", versie, keer) != 2) { versie[0] = '\0'; *keer = 0; }
}
static void schrijf_proef(const char* sd, const char* versie, int keer) {
    char p[PAD], t[64];
    in_map(sd, "proef.txt", p);
    snprintf(t, sizeof(t), "%s %d\n", versie, keer);
    bestand_schrijf(p, t);
}
bool starter_slecht(const char* sd, const char* versie) {
    char p[PAD], t[512], zoek[24];
    in_map(sd, "slecht.txt", p);
    if (!bestand_lees(p, t, sizeof(t) - 1)) return false;
    snprintf(zoek, sizeof(zoek), "%s\n", versie);
    for (const char* r = t; r && *r; r = strchr(r, '\n') ? strchr(r, '\n') + 1 : NULL) if (!strncmp(r, zoek, strlen(zoek))) return true;
    return false;
}
static void maak_slecht(const char* sd, const char* versie) {
    char p[PAD], t[512] = "", n[540];
    in_map(sd, "slecht.txt", p);
    if (!bestand_lees(p, t, sizeof(t)) || strlen(t) > 400) t[0] = '\0';
    snprintf(n, sizeof(n), "%s%s\n", t, versie);
    bestand_schrijf(p, n);
}

bool starter_klaar_voor(const char* sd, char* half, size_t maat) {
    char p[PAD];
    in_map(sd, "nieuw.nro.deel", p);
    map_voor(p);
    snprintf(half, maat, "%s", p);
    return true;
}
bool starter_zet_klaar(const char* sd, const char* versie, const char* sha256) {
    char half[PAD], nieuw[PAD], som[PAD], v[16], t[80];
    in_map(sd, "nieuw.nro.deel", half);
    in_map(sd, "nieuw.nro", nieuw);
    in_map(sd, "nieuw.txt", som);
    if (!nro_versie(half, v) || versie_vergelijk(v, versie)) { remove(half); return false; }
    remove(nieuw);
    snprintf(t, sizeof(t), "%s\n", sha256);
    // eerst het controlegetal, dan pas het bestand: zonder getal telt nieuw.nro niet
    if (!bestand_schrijf(som, t) || rename(half, nieuw)) { remove(half); return false; }
    return true;
}
void starter_wacht(const char* sd, char uit[16]) {
    char p[PAD];
    in_map(sd, "nieuw.nro", p);
    if (!nro_versie(p, uit)) uit[0] = '\0';
}

bool starter_kies(const char* sd, const char* eigen, char* uit, size_t maat) {
    char half[PAD], nieuw[PAD], som[PAD], spel[PAD], vorige[PAD], proef[PAD], v[16], t[80], hex[65];
    int keer;
    in_map(sd, "nieuw.nro.deel", half);
    in_map(sd, "nieuw.nro", nieuw);
    in_map(sd, "nieuw.txt", som);
    in_map(sd, "spel.nro", spel);
    in_map(sd, "vorige.nro", vorige);
    in_map(sd, "proef.txt", proef);
    remove(half);

    // de versie op proef kwam niet tot een beeld: terug naar de vorige
    lees_proef(sd, v, &keer);
    char in_spel[16];
    if (v[0] && nro_versie(spel, in_spel) && !strcmp(in_spel, v) && keer >= PROEF_KEER) {
        maak_slecht(sd, v);
        remove(spel);
        remove(proef);
    }

    // een nieuwe versie in gebruik nemen; valt halverwege de stroom uit, dan gaat het hier de volgende keer verder
    if (bestand_maat(nieuw) >= 0) {
        const bool heel = nro_versie(nieuw, v) && bestand_lees(som, t, sizeof(t)) && bestand_sha256(nieuw, hex) && !strncmp(t, hex, 64);
        if (heel && versie_vergelijk(v, eigen) > 0 && !starter_slecht(sd, v)) {
            if (bestand_maat(spel) >= 0) { remove(vorige); rename(spel, vorige); }
            schrijf_proef(sd, v, 0);
            rename(nieuw, spel);
        } else remove(nieuw);
        remove(som);
    }
    if (bestand_maat(spel) < 0 && bestand_maat(vorige) >= 0) rename(vorige, spel);

    if (!nro_versie(spel, v) || versie_vergelijk(v, eigen) <= 0) {
        // het geïnstalleerde programma is zelf de nieuwste
        remove(spel);
        remove(vorige);
        remove(proef);
        return false;
    }
    char op_proef[16];
    lees_proef(sd, op_proef, &keer);
    if (op_proef[0] && !strcmp(op_proef, v)) schrijf_proef(sd, v, keer + 1);
    else remove(proef);
    snprintf(uit, maat, "%s", spel);
    return true;
}
void starter_goed(const char* sd) {
    char p[PAD];
    in_map(sd, "proef.txt", p);
    remove(p);
}
