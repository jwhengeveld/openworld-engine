#include "steden.h"
#include <ctype.h>
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <unistd.h>
#include "bestand.h"
#include "json.h"
#include "overzicht.h"
#include "wereld.h"

#define PAD 320

Stad g_steden[MAX_STEDEN];
int g_n_steden = 0;
static StadInfo s_lijst[MAX_STEDEN];
static int s_n_lijst = 0;
static StadInfo s_aanbod[MAX_STEDEN];
static int s_n_aanbod = 0;
static char s_sd[128], s_rom[128];

bool steden_id_goed(const char* id) {
    const size_t n = strlen(id);
    if (n < 1 || n > 31) return false;
    for (const char* p = id; *p; p++) if (!isalnum((unsigned char)*p) && *p != '-' && *p != '_') return false;
    return true;
}
bool pad_goed(const char* p) {
    if (!*p || *p == '/' || strstr(p, "..") || strstr(p, "//")) return false;
    for (; *p; p++) if (!isalnum((unsigned char)*p) && !strchr("-_./", *p)) return false;
    return true;
}
bool sha_goed(const char* s) {
    return strlen(s) == 64 && strspn(s, "0123456789abcdef") == 64;
}
bool versie_goed(const char* v) { return *v >= '0' && *v <= '9' && strlen(v) < 16 && strspn(v, "0123456789.") == strlen(v); }
int versie_vergelijk(const char* a, const char* b) {
    for (int i = 0; i < 4; i++) {
        const long x = strtol(a, (char**)&a, 10), y = strtol(b, (char**)&b, 10);
        if (x != y) return x < y ? -1 : 1;
        if (*a == '.') a++;
        if (*b == '.') b++;
    }
    return 0;
}

static bool lees_info(const char* o, StadInfo* s) {
    memset(s, 0, sizeof(*s));
    if (!json_tekst(json_veld(o, "id"), s->id, sizeof(s->id)) || !steden_id_goed(s->id)) return false;
    if (!json_tekst(json_veld(o, "naam"), s->naam, sizeof(s->naam)) || !s->naam[0]) return false;
    json_tekst(json_veld(o, "regio"), s->regio, sizeof(s->regio));
    json_tekst(json_veld(o, "versie"), s->versie, sizeof(s->versie));
    json_tekst(json_veld(o, "sha256"), s->sha256, sizeof(s->sha256));
    json_tekst(json_veld(o, "pad"), s->pad, sizeof(s->pad));
    const long long n = json_getal(json_veld(o, "grootte"));
    s->grootte = n > 0 && n <= WLD_MAX_BYTES ? (uint32_t)n : 0;
    s->proef = json_waar(json_veld(o, "proef"));
    s->uit_pakket = json_waar(json_veld(o, "pakket"));
    return true;
}
int steden_lijst(const char* json) {
    if (!json_goed(json) || json_getal(json_veld(json, "formaat")) != LIJST_FORMAAT) return -1;
    const char* veld = json_veld(json, "steden");
    if (!veld || *veld != '[') return -1;
    int n = 0;
    for (const char* o = json_eerste(veld); o && n < MAX_STEDEN; o = json_volgende(o)) {
        StadInfo s;
        if (!lees_info(o, &s) || s.proef || !s.grootte || !s.versie[0] || !sha_goed(s.sha256) || !pad_goed(s.pad)) continue;
        json_tekst(json_veld(o, "vraagt"), s.vraagt, sizeof(s.vraagt));
        if (!overzicht_past(s.vraagt)) continue;  // eerst een nieuwer programma
        bool dubbel = false;
        for (int i = 0; i < n; i++) if (!strcasecmp(s_lijst[i].id, s.id)) dubbel = true;
        if (!dubbel) s_lijst[n++] = s;
    }
    s_n_lijst = n;
    return n;
}

int steden_index(const char* id) {
    for (int i = 0; i < g_n_steden; i++) if (!strcmp(g_steden[i].id, id)) return i;
    return -1;
}
static void stad_map(const char* basis, const char* id, char* uit, size_t maat) { snprintf(uit, maat, "%s/cities/%s", basis, id); }
void steden_pad(const Stad* s, char* uit, size_t maat) {
    snprintf(uit, maat, "%s/cities/%s/world.bin", s->plek == PLEK_SD ? s_sd : s_rom, s->id);
}
static void lees_hier(const char* basis, const char* id, long maat, StadInfo* s) {
    char p[PAD], tekst[1024];
    snprintf(p, sizeof(p), "%s/cities/%.31s/stad.json", basis, id);
    memset(s, 0, sizeof(*s));
    FILE* f = fopen(p, "rb");
    if (f) {
        tekst[fread(tekst, 1, sizeof(tekst) - 1, f)] = '\0';
        fclose(f);
        // hoort het briefje niet bij dit bestand, dan heeft iemand zelf een world.bin neergezet
        if (json_goed(tekst) && lees_info(tekst, s) && !strcmp(s->id, id) && s->grootte == (uint32_t)maat) return;
    }
    memset(s, 0, sizeof(*s));
    snprintf(s->id, sizeof(s->id), "%.31s", id);
    snprintf(s->naam, sizeof(s->naam), "%.31s", id);
    for (char* c = s->naam; *c; c++) if (*c == '-' || *c == '_') *c = ' ';
    s->naam[0] = (char)toupper((unsigned char)s->naam[0]);
    s->grootte = (uint32_t)maat;
}
static void zoek_in(const char* basis, Plek plek, bool proef) {
    char p[PAD];
    snprintf(p, sizeof(p), "%s/cities", basis);
    DIR* d = opendir(p);
    if (!d) return;
    for (struct dirent* e; (e = readdir(d)) != NULL;) {
        if (!steden_id_goed(e->d_name)) continue;
        snprintf(p, sizeof(p), "%s/cities/%.31s/world.bin", basis, e->d_name);
        const long maat = bestand_maat(p);
        if (maat < WLD_KOP || maat > WLD_MAX_BYTES) continue;
        StadInfo h;
        lees_hier(basis, e->d_name, maat, &h);
        if (h.proef != proef) continue;
        const int i = steden_index(e->d_name);
        if (i >= 0) {
            Stad* s = &g_steden[i];
            if (s->plek == plek) continue;
            s->ook_rom = true;
            // de SD-kaart gaat voor, behalve als zeker is dat het programma een nieuwere versie heeft
            if (s->hier.versie[0] && h.versie[0] && versie_vergelijk(h.versie, s->hier.versie) > 0) { s->plek = plek; s->hier = h; }
            continue;
        }
        if (g_n_steden >= MAX_STEDEN) break;
        Stad* s = &g_steden[g_n_steden++];
        memset(s, 0, sizeof(*s));
        snprintf(s->id, sizeof(s->id), "%.31s", e->d_name);
        s->plek = plek;
        s->hier = h;
    }
    closedir(d);
}
void steden_aanbod(const StadInfo* lijst, int n) {
    s_n_aanbod = n < 0 ? 0 : n > MAX_STEDEN ? MAX_STEDEN : n;
    memcpy(s_aanbod, lijst, (size_t)s_n_aanbod * sizeof(StadInfo));
}
// De plek in g_steden, met een nieuwe regel als die er nog niet was; -1 als de lijst vol is.
static int regel_voor(const char* id) {
    int k = steden_index(id);
    if (k >= 0 || g_n_steden >= MAX_STEDEN) return k;
    memset(&g_steden[k = g_n_steden++], 0, sizeof(Stad));
    snprintf(g_steden[k].id, sizeof(g_steden[k].id), "%.31s", id);
    return k;
}
// Eerst wat al op het toestel staat, daarna op naam: zo blijft de eigen stad bovenaan een lange lijst.
static int op_naam(const void* a, const void* b) {
    const Stad *p = a, *q = b;
    const int d = (p->plek == PLEK_GEEN) - (q->plek == PLEK_GEEN);
    return d ? d : strcasecmp(p->naam, q->naam);
}
void steden_zoek(void) {
    g_n_steden = 0;
    zoek_in(s_sd, PLEK_SD, false);
    zoek_in(s_rom, PLEK_ROM, false);
    if (!g_n_steden) { zoek_in(s_sd, PLEK_SD, true); zoek_in(s_rom, PLEK_ROM, true); }
    for (int i = 0; i < s_n_lijst; i++) {
        const int k = regel_voor(s_lijst[i].id);
        if (k < 0) continue;
        g_steden[k].in_lijst = true;
        g_steden[k].daar = s_lijst[i];
    }
    for (int i = 0; i < s_n_aanbod; i++) {
        const StadInfo* a = &s_aanbod[i];
        const int k = regel_voor(a->id);
        if (k < 0) continue;
        Stad* s = &g_steden[k];
        snprintf(s->web, sizeof(s->web), "%s", a->basis);
        snprintf(s->web_versie, sizeof(s->web_versie), "%s", a->versie);
        // het pakket gaat voor, tenzij de gewone lijst een hogere versie heeft
        if (a->sw == SW_JA && (!s->in_lijst || versie_vergelijk(a->versie, s->daar.versie) >= 0)) {
            s->in_lijst = true;
            s->daar = *a;
        } else if (!s->in_lijst) s->daar = *a;
    }
    for (int i = 0; i < g_n_steden; i++) {
        Stad* s = &g_steden[i];
        const StadInfo* n = s->in_lijst || s->plek == PLEK_GEEN ? &s->daar : &s->hier;
        snprintf(s->naam, sizeof(s->naam), "%s", n->naam);
        snprintf(s->regio, sizeof(s->regio), "%s", n->regio);
    }
    qsort(g_steden, (size_t)g_n_steden, sizeof(Stad), op_naam);
}
Stand steden_stand(const Stad* s) {
    if (s->plek == PLEK_GEEN) return s->in_lijst ? STAND_OP_TE_HALEN : STAND_NIET_TE_HALEN;
    if (!s->in_lijst || !s->hier.versie[0]) return STAND_OP_TOESTEL;
    const int v = versie_vergelijk(s->daar.versie, s->hier.versie);
    // uit een pakket, en het pakket is nu niet te zien: dan niet terug naar de kaart van de gewone bron
    if (s->hier.uit_pakket && !s->daar.basis[0]) return v > 0 ? STAND_NIEUWERE : STAND_OP_TOESTEL;
    return v > 0 || (v == 0 && strcmp(s->daar.sha256, s->hier.sha256)) ? STAND_NIEUWERE : STAND_OP_TOESTEL;
}

// ---- bestanden op de SD-kaart ----
static void in_map(const char* id, const char* naam, char* uit) { snprintf(uit, PAD, "%s/cities/%.31s/%s", s_sd, id, naam); }

void steden_begin(const char* sd, const char* rom) {
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    snprintf(s_rom, sizeof(s_rom), "%s", rom);
    s_n_lijst = s_n_aanbod = 0;
    char p[PAD], bin[PAD];
    snprintf(p, sizeof(p), "%s/cities", s_sd);
    DIR* d = opendir(p);
    if (d) {
        for (struct dirent* e; (e = readdir(d)) != NULL;) {
            if (!steden_id_goed(e->d_name)) continue;
            in_map(e->d_name, "world.bin", bin);
            bestand_herstel(bin);
        }
        closedir(d);
    }
    steden_zoek();
}
bool steden_klaar_voor(const StadInfo* s, char* half, size_t maat) {
    char p[PAD];
    if (!steden_id_goed(s->id)) return false;
    snprintf(p, sizeof(p), "%s/cities/%s/", s_sd, s->id);
    map_voor(p);
    in_map(s->id, "world.bin.deel", p);
    snprintf(half, maat, "%s", p);
    return true;
}
static void schrijf_tekst(FILE* f, const char* naam, const char* t) {
    fprintf(f, "  \"%s\": \"", naam);
    for (; *t; t++) { if (*t == '"' || *t == '\\') fputc('\\', f); fputc(*t, f); }
    fputs("\",\n", f);
}
bool steden_zet(const StadInfo* s) {
    char half[PAD], bin[PAD], info[PAD];
    in_map(s->id, "world.bin.deel", half);
    in_map(s->id, "world.bin", bin);
    in_map(s->id, "stad.json", info);
    Wereld w = {0};
    if (!wereld_lees(&w, half)) { remove(half); return false; }
    wereld_vrij(&w);
    remove(info);
    if (!bestand_wissel(half, bin)) return false;
    FILE* f = fopen(info, "wb");
    if (f) {
        fputs("{\n", f);
        schrijf_tekst(f, "id", s->id);
        schrijf_tekst(f, "naam", s->naam);
        schrijf_tekst(f, "regio", s->regio);
        schrijf_tekst(f, "versie", s->versie);
        schrijf_tekst(f, "sha256", s->sha256);
        if (s->basis[0]) fputs("  \"pakket\": true,\n", f);
        fprintf(f, "  \"grootte\": %u\n}\n", (unsigned)s->grootte);
        if (fclose(f)) remove(info);
    }
    return true;
}
bool steden_verwijder(const char* id) {
    static const char* const namen[] = {"stad.json", "world.bin.deel", "world.bin.oud", "world.bin"};
    char p[PAD];
    if (!steden_id_goed(id)) return false;
    for (int i = 0; i < 4; i++) { in_map(id, namen[i], p); remove(p); }
    const bool weg = bestand_maat(p) < 0;
    stad_map(s_sd, id, p, sizeof(p));
    rmdir(p);  // blijft staan als iemand er zelf iets in heeft gezet
    return weg;
}
