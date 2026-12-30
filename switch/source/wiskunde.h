// Kleine rekenhulpen.
#pragma once
#include <math.h>

#define PI_F 3.14159265f

static inline float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

// Kleine uitslag van de stick telt niet (rondom, niet per as) en de rest loopt van 0 tot 1; vlak voor de rand is al vol.
static inline void stick_zone(float* x, float* y) {
    const float m = sqrtf(*x * *x + *y * *y), dood = 0.14f;
    const float s = m > dood ? clampf((m - dood) / (0.95f - dood), 0.0f, 1.0f) / m : 0.0f;
    *x *= s; *y *= s;
}
