#include "bestand.h"
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/statvfs.h>
#include <unistd.h>
#include "sha256.h"

#define PAD 330

long bestand_maat(const char* p) {
    struct stat st;
    return stat(p, &st) == 0 && S_ISREG(st.st_mode) ? (long)st.st_size : -1;
}
bool bestand_lees(const char* pad, char* uit, size_t maat) {
    uit[0] = '\0';
    FILE* f = fopen(pad, "rb");
    if (!f) return false;
    const size_t n = fread(uit, 1, maat, f);
    fclose(f);
    if (n >= maat) { uit[0] = '\0'; return false; }
    uit[n] = '\0';
    return true;
}
void map_voor(const char* pad) {
    char p[PAD];
    snprintf(p, sizeof(p), "%s", pad);
    for (char* c = strchr(p, '/'); c; c = strchr(c + 1, '/')) {
        if (c == p || c[-1] == ':') continue;
        *c = '\0';
        mkdir(p, 0777);
        *c = '/';
    }
}
bool bestand_wissel(const char* half, const char* doel) {
    char oud[PAD];
    snprintf(oud, sizeof(oud), "%.320s.oud", doel);
    remove(oud);
    const bool had = bestand_maat(doel) >= 0;
    if (had && rename(doel, oud)) { remove(half); return false; }
    if (rename(half, doel)) {
        if (had) rename(oud, doel);
        remove(half);
        return false;
    }
    if (had) remove(oud);
    return true;
}
void bestand_herstel(const char* doel) {
    char p[PAD];
    snprintf(p, sizeof(p), "%.320s.deel", doel);
    if (bestand_maat(p) >= 0) remove(p);
    snprintf(p, sizeof(p), "%.320s.oud", doel);
    if (bestand_maat(p) < 0) return;
    if (bestand_maat(doel) < 0) rename(p, doel); else remove(p);
}
bool bestand_schrijf(const char* pad, const char* tekst) {
    char half[PAD];
    snprintf(half, sizeof(half), "%.320s.deel", pad);
    map_voor(pad);
    FILE* f = fopen(half, "wb");
    if (!f) return false;
    bool ok = fputs(tekst, f) >= 0 && fflush(f) == 0;
    fsync(fileno(f));
    if (fclose(f)) ok = false;
    if (!ok) { remove(half); return false; }
    return bestand_wissel(half, pad);
}
bool bestand_sha256(const char* pad, char hex[65]) {
    FILE* f = fopen(pad, "rb");
    if (!f) return false;
    static unsigned char b[64 * 1024];
    Sha256 s;
    size_t n;
    sha256_begin(&s);
    while ((n = fread(b, 1, sizeof(b), f)) > 0) sha256_voeg(&s, b, n);
    const bool ok = !ferror(f);
    fclose(f);
    sha256_klaar(&s, hex);
    return ok;
}
long long ruimte_vrij(const char* map) {
    struct statvfs v;
    return statvfs(map, &v) ? -1 : (long long)v.f_bavail * (long long)v.f_frsize;
}
