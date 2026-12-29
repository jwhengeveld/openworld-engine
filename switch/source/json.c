#include "json.h"
#include <stdlib.h>
#include <string.h>

#define DIEP 16

static const char* wit(const char* p) { while (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r') p++; return p; }
static int hex(char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1; }

static const char* na_tekst(const char* p) {
    for (p++; *p != '"'; p++) {
        if ((unsigned char)*p < 0x20) return NULL;  // ook het einde van de tekst
        if (*p != '\\') continue;
        p++;
        if (*p == 'u') {
            for (int i = 1; i <= 4; i++) if (hex(p[i]) < 0) return NULL;
            p += 4;
        } else if (!*p || !strchr("\"\\/bfnrt", *p)) return NULL;
    }
    return p + 1;
}
// eerste plek na de waarde op p, of NULL als die niet klopt
static const char* na(const char* p, int diep) {
    if (diep > DIEP) return NULL;
    if (*p == '"') return na_tekst(p);
    if (*p == '{' || *p == '[') {
        const char open = *p, dicht = open == '{' ? '}' : ']';
        p = wit(p + 1);
        if (*p == dicht) return p + 1;
        for (;;) {
            if (open == '{') {
                if (*p != '"' || !(p = na_tekst(p))) return NULL;
                p = wit(p);
                if (*p++ != ':') return NULL;
                p = wit(p);
            }
            if (!(p = na(p, diep + 1))) return NULL;
            p = wit(p);
            if (*p == dicht) return p + 1;
            if (*p++ != ',') return NULL;
            p = wit(p);
        }
    }
    static const char* const vast[] = {"true", "false", "null"};
    for (int i = 0; i < 3; i++) if (!strncmp(p, vast[i], strlen(vast[i]))) return p + strlen(vast[i]);
    const char* b = p;
    if (*p == '-') p++;
    if (*p < '0' || *p > '9') return NULL;
    while (*p && strchr("0123456789.eE+-", *p)) p++;
    return p > b ? p : NULL;
}

bool json_goed(const char* t) {
    const char* p = na(wit(t), 0);
    return p && !*wit(p);
}
const char* json_veld(const char* o, const char* naam) {
    if (!o || *(o = wit(o)) != '{') return NULL;
    const size_t n = strlen(naam);
    const char* p = wit(o + 1);
    while (*p == '"') {
        const char* e = na_tekst(p);
        if (!e) return NULL;
        const bool raak = (size_t)(e - p) == n + 2 && !memcmp(p + 1, naam, n);
        p = wit(wit(e) + 1);
        if (raak) return p;
        if (!(p = na(p, 0))) return NULL;
        p = wit(p);
        if (*p != ',') return NULL;
        p = wit(p + 1);
    }
    return NULL;
}
const char* json_eerste(const char* l) {
    if (!l || *(l = wit(l)) != '[') return NULL;
    l = wit(l + 1);
    return *l == ']' ? NULL : l;
}
const char* json_volgende(const char* w) {
    const char* p = w ? na(w, 0) : NULL;
    if (!p || *(p = wit(p)) != ',') return NULL;
    return wit(p + 1);
}
static unsigned cijfers4(const char* p) { return (unsigned)(hex(p[0]) << 12 | hex(p[1]) << 8 | hex(p[2]) << 4 | hex(p[3])); }
bool json_tekst(const char* w, char* uit, size_t maat) {
    uit[0] = '\0';
    if (!w || *w != '"') return false;
    size_t n = 0;
    for (const char* p = w + 1; *p != '"'; p++) {
        char b[4];
        size_t k = 1;
        b[0] = *p;
        if (*p == '\\') {
            p++;
            if (*p == 'u') {
                unsigned c = cijfers4(p + 1);
                p += 4;
                if (c >= 0xD800 && c < 0xDC00 && p[1] == '\\' && p[2] == 'u') {
                    unsigned l = cijfers4(p + 3);
                    if (l >= 0xDC00 && l < 0xE000) { c = 0x10000 + ((c - 0xD800) << 10) + (l - 0xDC00); p += 6; }
                }
                if (c < 0x20 || (c >= 0xD800 && c < 0xE000)) c = ' ';
                if (c < 0x80) b[0] = (char)c;
                else if (c < 0x800) { b[0] = (char)(0xC0 | c >> 6); b[1] = (char)(0x80 | (c & 63)); k = 2; }
                else if (c < 0x10000) { b[0] = (char)(0xE0 | c >> 12); b[1] = (char)(0x80 | (c >> 6 & 63)); b[2] = (char)(0x80 | (c & 63)); k = 3; }
                else { b[0] = (char)(0xF0 | c >> 18); b[1] = (char)(0x80 | (c >> 12 & 63)); b[2] = (char)(0x80 | (c >> 6 & 63)); b[3] = (char)(0x80 | (c & 63)); k = 4; }
            } else b[0] = strchr("bfnrt", *p) ? ' ' : *p;
        }
        if (n + k >= maat) { uit[0] = '\0'; return false; }
        memcpy(uit + n, b, k);
        n += k;
    }
    uit[n] = '\0';
    return true;
}
long long json_getal(const char* w) {
    if (!w || *w < '0' || *w > '9') return -1;
    long long v = 0;
    for (; *w >= '0' && *w <= '9'; w++) if ((v = v * 10 + (*w - '0')) > (1LL << 53)) return -1;
    return *w == '.' || *w == 'e' || *w == 'E' ? -1 : v;
}
double json_komma(const char* w, double anders) {
    if (!w || (*w != '-' && (*w < '0' || *w > '9'))) return anders;
    const double v = strtod(w, NULL);
    return v >= -1e6 && v <= 1e6 ? v : anders;
}
bool json_waar(const char* w) { return w && !strncmp(w, "true", 4); }
