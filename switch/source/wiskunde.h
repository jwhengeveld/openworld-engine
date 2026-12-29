// Kleine rekenhulpen die het spel en het tekenen delen.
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
// Rustig rond het midden en bij volle uitslag even sterk; bij hoge snelheid (m/s) nog wat rustiger.
static inline float stuurcurve(float x, float v) {
    const float k = 0.45f + clampf(fabsf(v) / 45.0f, 0.0f, 1.0f) * 0.25f;
    return (1.0f - k) * x + k * x * x * x;
}

// kortste draai van hoek a naar hoek b, tussen -pi en pi
static inline float ang_diff(float a, float b) {
    float d = fmodf(b - a + PI_F, 2.0f * PI_F);
    if (d < 0.0f) d += 2.0f * PI_F;
    return d - PI_F;
}
