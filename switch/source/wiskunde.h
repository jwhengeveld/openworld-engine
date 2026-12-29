// Kleine rekenhulpen die het spel en het tekenen delen.
#pragma once
#include <math.h>

#define PI_F 3.14159265f

static inline float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

// kortste draai van hoek a naar hoek b, tussen -pi en pi
static inline float ang_diff(float a, float b) {
    float d = fmodf(b - a + PI_F, 2.0f * PI_F);
    if (d < 0.0f) d += 2.0f * PI_F;
    return d - PI_F;
}
