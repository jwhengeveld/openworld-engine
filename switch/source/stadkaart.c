#include "stadkaart.h"
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <string.h>
#include "tekenen.h"

static pthread_t s_draad;
static bool s_loopt = false, s_getekend = false, s_goed = false;
static atomic_bool s_af;
static char s_pad[320], s_sha[65], s_id[32];
static Wereld s_w;
static Route s_route[SG_BANEN_LIJST];

static void* werk(void* u) {
    (void)u;
    s_goed = wereld_lees(&s_w, s_pad);
    int b[SG_BANEN_LIJST];
    const int n = s_goed ? banen_van(s_id, b) : 0;
    if (n) vnet_bouw(&s_w);
    for (int i = 0; i < SG_BANEN_LIJST; i++) if (i >= n || !vnet_route(&g_sg.banen[b[i]], &s_route[i])) s_route[i].n = 0;
    atomic_store(&s_af, true);
    return NULL;
}
void stadkaart_wacht(void) { if (s_loopt) { pthread_join(s_draad, NULL); s_loopt = false; } }
void stadkaart_vergeet(void) { stadkaart_wacht(); s_pad[0] = '\0'; }
SkStand stadkaart(const Stad* s) {
    if (!s || s->plek == PLEK_GEEN) return SK_LEEG;
    if (s_loopt) {
        if (!atomic_load(&s_af)) return SK_BEZIG;
        stadkaart_wacht();
    }
    char pad[320];
    steden_pad(s, pad, sizeof(pad));
    if (strcmp(pad, s_pad) || strcmp(s->hier.sha256, s_sha)) {
        snprintf(s_pad, sizeof(s_pad), "%s", pad);
        snprintf(s_sha, sizeof(s_sha), "%s", s->hier.sha256);
        snprintf(s_id, sizeof(s_id), "%s", s->id);
        s_getekend = false;
        s_goed = false;
        atomic_store(&s_af, false);
        pthread_attr_t a;
        pthread_attr_init(&a);
        pthread_attr_setstacksize(&a, 256 * 1024);
        s_loopt = pthread_create(&s_draad, &a, werk, NULL) == 0;
        pthread_attr_destroy(&a);
        if (s_loopt) return SK_BEZIG;
        werk(NULL);
    }
    if (!s_goed) return SK_STUK;
    if (!s_getekend) { kaart_maak(KAART_MENU, &s_w); s_getekend = true; }
    return SK_KLAAR;
}
const Route* stadkaart_baan(int i) { return &s_route[i]; }
