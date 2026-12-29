#include "aanbod.h"
#include <ctype.h>
#include <stdio.h>
#include <string.h>
#include "json.h"
#include "wereld.h"

// een stuk van eigenaar/naam@label: letters, cijfers, _ . -, en het begint niet met een punt of streep
static bool deel_goed(const char* s, size_t n) {
    if (!n || n > 100 || *s == '.' || *s == '-') return false;
    for (size_t i = 0; i < n; i++) if (!isalnum((unsigned char)s[i]) && !strchr("_.-", s[i])) return false;
    return true;
}
static bool eindigt(const char* s, size_t n, const char* einde) {
    const size_t m = strlen(einde);
    return n > m && !memcmp(s + n - m, einde, m);
}
static bool adres_basis(const char* p, char* uit, size_t maat) {
    size_t schema = 8;
#ifdef NET_PROEF
    if (!strncmp(p, "http://127.0.0.1:", 17)) schema = 7;
    else
#endif
    if (strncmp(p, "https://", 8)) return false;
    const char* host = p + schema;
    const size_t h = strcspn(host, "/");
    for (size_t i = 0; i < h; i++) if (!islower((unsigned char)host[i]) && !isdigit((unsigned char)host[i]) && !strchr(".-", host[i]) && !(schema == 7 && host[i] == ':')) return false;
    const bool mag = schema == 7 || (h == 25 && !memcmp(host, "raw.githubusercontent.com", 25)) || eindigt(host, h, ".github.io");
    if (!mag) return false;
    const char* pad = host + h;
    if (strstr(pad, "..") || strstr(pad, "//")) return false;
    for (const char* c = pad; *c; c++) if (!isalnum((unsigned char)*c) && !strchr("_.-/", *c)) return false;
    size_t n = strlen(p);
    if (eindigt(p, n, "/pack.json")) n -= 9;
    return (size_t)snprintf(uit, maat, "%.*s%sswitch/", (int)n, p, p[n - 1] == '/' ? "" : "/") < maat;
}
bool aanbod_basis(const char* p, char* uit, size_t maat) {
    uit[0] = '\0';
    if (strstr(p, "://")) {
        if (adres_basis(p, uit, maat)) return true;
        uit[0] = '\0';
        return false;
    }
    const char* naam = strchr(p, '/');
    if (!naam) return false;
    const size_t wie = (size_t)(naam++ - p), n = strcspn(naam, "@");
    const char* label = naam[n] ? naam + n + 1 : NULL;
    if (!deel_goed(p, wie) || !deel_goed(naam, n) || (label && (!deel_goed(label, strlen(label)) || strstr(label, "..")))) return false;
    if ((size_t)snprintf(uit, maat, "https://raw.githubusercontent.com/%.*s/%.*s/%s/switch/", (int)wie, p, (int)n, naam, label ? label : "HEAD") < maat) return true;
    uit[0] = '\0';
    return false;
}

// Tekst uit het aanbod, afgekapt op een heel teken. Opmaak (< of >) telt niet, net als in het spel.
static bool tekst(const char* waarde, char* uit, size_t maat) {
    char t[400];
    if (!json_tekst(waarde, t, sizeof(t)) || strpbrk(t, "<>")) { uit[0] = '\0'; return false; }
    size_t n = strlen(t);
    if (n >= maat) for (n = maat - 1; n && ((unsigned char)t[n] & 0xC0) == 0x80; n--) {}
    memcpy(uit, t, n);
    uit[n] = '\0';
    return true;
}
int aanbod_lees(const char* json, StadInfo* uit, int max) {
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != 1) return -1;
    const char* veld = json_veld(json, "pakketten");
    if (!veld || *veld != '[') return -1;
    int n = 0;
    for (const char* o = json_eerste(veld); o && n < max; o = json_volgende(o)) {
        char soort[8], pakket[200];
        StadInfo s;
        memset(&s, 0, sizeof(s));
        if (!json_tekst(json_veld(o, "soort"), soort, sizeof(soort)) || strcmp(soort, "stad")) continue;
        if (!json_tekst(json_veld(o, "id"), s.id, sizeof(s.id)) || !steden_id_goed(s.id)) continue;
        if (!tekst(json_veld(o, "naam"), s.naam, sizeof(s.naam)) || !s.naam[0]) continue;
        tekst(json_veld(o, "regio"), s.regio, sizeof(s.regio));
        bool dubbel = false;
        for (int i = 0; i < n; i++) if (!strcmp(uit[i].id, s.id)) dubbel = true;
        if (dubbel) continue;
        const bool mag = json_tekst(json_veld(o, "pakket"), pakket, sizeof(pakket)) && aanbod_basis(pakket, s.basis, sizeof(s.basis));
        s.sw = mag ? SW_ONBEKEND : SW_NEE;
        uit[n++] = s;
    }
    return n;
}
bool aanbod_lijstje(const char* json, StadInfo* s) {
    s->sw = SW_NEE;
    char id[32];
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != LIJSTJE_FORMAAT) return false;
    if (!json_tekst(json_veld(json, "id"), id, sizeof(id)) || strcmp(id, s->id)) return false;
    if (!json_tekst(json_veld(json, "versie"), s->versie, sizeof(s->versie)) || !versie_goed(s->versie)) return false;
    if (!json_tekst(json_veld(json, "sha256"), s->sha256, sizeof(s->sha256)) || !sha_goed(s->sha256)) return false;
    const long long n = json_getal(json_veld(json, "grootte"));
    if (n < WLD_KOP || n > WLD_MAX_BYTES) return false;
    s->grootte = (uint32_t)n;
    // de naam van het bestand staat vast: niets van buiten wordt een bestandsnaam
    snprintf(s->pad, sizeof(s->pad), "world.bin");
    s->sw = SW_JA;
    return true;
}
