// De vijf kartbanen: punten in meters, x naar het oosten en z naar het zuiden vanaf het midden van de stad.
#pragma once
#include <stdint.h>

#define NG_TRACK_COUNT 5
#define NG_MAX_TRACK_PTS 12
typedef struct { float x, z; } BaanPunt;
typedef struct { const char* name; uint8_t theme; uint8_t count; BaanPunt pts[NG_MAX_TRACK_PTS]; } NGTrackDef;
static const NGTrackDef NG_TRACKS[NG_TRACK_COUNT] = {
  {"Cityplaza GP", 0, 10, {{-38.0f, -174.0f}, {65.0f, -135.0f}, {105.0f, -20.0f}, {145.0f, 110.0f}, {45.0f, 225.0f}, {-145.0f, 235.0f}, {-320.0f, 165.0f}, {-365.0f, -10.0f}, {-290.0f, -165.0f}, {-145.0f, -195.0f}}},
  {"Vreeswijk Sluis Cup", 1, 8, {{40.0f, 100.0f}, {85.0f, 340.0f}, {150.0f, 580.0f}, {110.0f, 760.0f}, {-40.0f, 740.0f}, {-110.0f, 520.0f}, {-75.0f, 280.0f}, {-25.0f, 120.0f}}},
  {"Park Oudegein Rally", 2, 7, {{120.0f, 320.0f}, {185.0f, 560.0f}, {60.0f, 720.0f}, {-180.0f, 660.0f}, {-290.0f, 460.0f}, {-240.0f, 260.0f}, {-60.0f, 220.0f}}},
  {"Galecop Neon", 3, 7, {{-420.0f, -280.0f}, {-340.0f, -560.0f}, {-140.0f, -720.0f}, {140.0f, -680.0f}, {190.0f, -440.0f}, {40.0f, -310.0f}, {-200.0f, -260.0f}}},
  {"Lekdijk Run", 4, 6, {{310.0f, 40.0f}, {490.0f, -80.0f}, {590.0f, -290.0f}, {490.0f, -480.0f}, {310.0f, -420.0f}, {260.0f, -190.0f}}},
};
