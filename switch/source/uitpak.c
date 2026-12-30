#include "uitpak.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

#define BLOK 65536
static uint32_t l4(const uint8_t* p) { return (uint32_t)p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }
static uint32_t l2(const uint8_t* p) { return (uint32_t)p[0] | (uint32_t)p[1] << 8; }

typedef struct { uint32_t soort, crc, in, uit, plek; } Deeltje;
// de inhoudsopgave staat achterin de zip
static bool zoek(FILE* f, const char* naam, Deeltje* d) {
    uint8_t staart[1024 + 22], k[46];
    char n[256];
    if (fseek(f, 0, SEEK_END)) return false;
    const long maat = ftell(f), lees = maat < (long)sizeof(staart) ? maat : (long)sizeof(staart);
    if (lees < 22 || fseek(f, maat - lees, SEEK_SET) || fread(staart, 1, (size_t)lees, f) != (size_t)lees) return false;
    long e = lees - 22;
    while (e >= 0 && l4(staart + e) != 0x06054b50) e--;
    if (e < 0 || fseek(f, (long)l4(staart + e + 16), SEEK_SET)) return false;
    for (uint32_t i = 0; i < l2(staart + e + 10); i++) {
        if (fread(k, 1, 46, f) != 46 || l4(k) != 0x02014b50) return false;
        const uint32_t ln = l2(k + 28), rest = l2(k + 30) + l2(k + 32);
        const bool past = ln < sizeof(n);
        if (past ? fread(n, 1, ln, f) != ln : fseek(f, (long)ln, SEEK_CUR)) return false;
        n[past ? ln : 0] = '\0';
        if (!strcmp(n, naam)) { *d = (Deeltje){l2(k + 10), l4(k + 16), l4(k + 20), l4(k + 24), l4(k + 42)}; return !(l2(k + 8) & 1); }
        if (fseek(f, (long)rest, SEEK_CUR)) return false;
    }
    return false;
}
static bool schrijf(FILE* f, FILE* u, const Deeltje* d, uint8_t* in, uint8_t* uit) {
    uint8_t k[30];
    if (fseek(f, (long)d->plek, SEEK_SET) || fread(k, 1, 30, f) != 30 || l4(k) != 0x04034b50 || fseek(f, (long)(l2(k + 26) + l2(k + 28)), SEEK_CUR)) return false;
    z_stream z = {0};
    if (inflateInit2(&z, -MAX_WBITS) != Z_OK) return false;
    uint32_t over = d->in, crc = 0, n = 0;
    int r = Z_OK;
    while (r == Z_OK) {
        if (!z.avail_in && over) {
            const size_t w = over < BLOK ? over : BLOK;
            if (fread(in, 1, w, f) != w) break;
            over -= (uint32_t)w;
            z.next_in = in;
            z.avail_in = (uInt)w;
        }
        z.next_out = uit;
        z.avail_out = BLOK;
        r = inflate(&z, Z_NO_FLUSH);
        const uint32_t w = BLOK - z.avail_out;
        if ((r != Z_OK && r != Z_STREAM_END) || w > d->uit - n || fwrite(uit, 1, w, u) != w) { r = Z_DATA_ERROR; break; }
        crc = (uint32_t)crc32(crc, uit, w);
        n += w;
    }
    inflateEnd(&z);
    return r == Z_STREAM_END && n == d->uit && crc == d->crc;
}
bool uitpak_een(const char* zip, const char* naam, const char* doel, uint32_t max) {
    FILE* f = fopen(zip, "rb");
    if (!f) return false;
    Deeltje d;
    uint8_t* m = malloc(2 * BLOK);
    bool ok = m && zoek(f, naam, &d) && d.soort == 8 && d.uit <= max;
    FILE* u = ok ? fopen(doel, "wb") : NULL;
    ok = u && schrijf(f, u, &d, m, m + BLOK);
    if (u && fclose(u)) ok = false;
    if (u && !ok) remove(doel);
    fclose(f);
    free(m);
    return ok;
}
