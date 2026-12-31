// Zie toetsenbord.h.
#include "toetsenbord.h"
#include <stdio.h>
#ifdef __SWITCH__
#include <switch.h>
bool toetsenbord(const char* kop, const char* uitleg, const char* grijs, const char* begin, char* uit, size_t n) {
    SwkbdConfig k;
    uit[0] = 0;
    if (R_FAILED(swkbdCreate(&k, 0))) return false;
    swkbdConfigMakePresetDefault(&k);
    swkbdConfigSetHeaderText(&k, kop);
    if (uitleg) swkbdConfigSetSubText(&k, uitleg);
    if (grijs) swkbdConfigSetGuideText(&k, grijs);
    if (begin) swkbdConfigSetInitialText(&k, begin);
    swkbdConfigSetStringLenMax(&k, n > 181 ? 180 : (u32)n / 2);
    const Result r = swkbdShow(&k, uit, n);
    swkbdClose(&k);
    return R_SUCCEEDED(r);
}
#else
#include <stdlib.h>
// op een computer, voor de proef: het woord staat in de omgeving
bool toetsenbord(const char* kop, const char* uitleg, const char* grijs, const char* begin, char* uit, size_t n) {
    (void)kop; (void)uitleg; (void)grijs; (void)begin;
    const char* t = getenv("TOETS");
    snprintf(uit, n, "%s", t ? t : "");
    return t != NULL;
}
#endif
