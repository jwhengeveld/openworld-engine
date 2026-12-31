// Zie draad.h.
#include "draad.h"
#include <stdlib.h>
#include <time.h>
double draad_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (double)t.tv_sec * 1000 + (double)t.tv_nsec * 1e-6; }
#ifdef __SWITCH__
#include <switch.h>
struct Draad { Thread t; };
Draad* draad_start(void (*f)(void*), void* arg, int kern, bool haast) {
    Draad* d = calloc(1, sizeof(Draad));
    if (!d) return NULL;
    if (R_FAILED(threadCreate(&d->t, f, arg, NULL, 0x40000, haast ? 0x2A : 0x2D, kern)) && R_FAILED(threadCreate(&d->t, f, arg, NULL, 0x40000, haast ? 0x2A : 0x2D, -2))) { free(d); return NULL; }
    if (R_FAILED(threadStart(&d->t))) { threadClose(&d->t); free(d); return NULL; }
    return d;
}
void draad_wacht(Draad* d) { if (d) { threadWaitForExit(&d->t); threadClose(&d->t); free(d); } }
void draad_slaap(int ms) { svcSleepThread((s64)ms * 1000000); }
#else
#include <pthread.h>
#include <unistd.h>
struct Draad { pthread_t t; void (*f)(void*); void* arg; };
static void* loop(void* p) { Draad* d = p; d->f(d->arg); return NULL; }
Draad* draad_start(void (*f)(void*), void* arg, int kern, bool haast) {
    (void)kern; (void)haast;
    Draad* d = calloc(1, sizeof(Draad));
    if (!d) return NULL;
    d->f = f; d->arg = arg;
    if (pthread_create(&d->t, NULL, loop, d)) { free(d); return NULL; }
    return d;
}
void draad_wacht(Draad* d) { if (d) { pthread_join(d->t, NULL); free(d); } }
void draad_slaap(int ms) { usleep((useconds_t)ms * 1000); }
#endif
