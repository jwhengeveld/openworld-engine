// Geluid via audout van libnx (48 kHz stereo, vier buffers van een zestigste seconde, dan hapert het ook niet als een beeld eens langer duurt).
#include "geluid.h"
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <switch.h>
#include "wiskunde.h"

#define AUD_RATE 48000
#define AUD_FRAMES 800
#define AUD_N 4
#define AUD_BYTES (((AUD_FRAMES * 4) + 0xFFF) & ~0xFFF)

static bool s_aud_ok = false;
static AudioOutBuffer s_aud_buf[AUD_N];
static int16_t* s_aud_pcm[AUD_N];
static float s_eng_phase = 0.0f, s_chime_t = 0.0f, s_hit_t = 0.0f;
static float s_eng_freq = 70.0f;

void geluid_begin(void) {
    if (R_FAILED(audoutInitialize())) return;
    if (R_FAILED(audoutStartAudioOut())) { audoutExit(); return; }
    for (int i = 0; i < AUD_N; i++) {
        s_aud_pcm[i] = (int16_t*)aligned_alloc(0x1000, AUD_BYTES);
        if (!s_aud_pcm[i]) { audoutStopAudioOut(); audoutExit(); return; }
        memset(s_aud_pcm[i], 0, AUD_BYTES);
        s_aud_buf[i].next = NULL;
        s_aud_buf[i].buffer = s_aud_pcm[i];
        s_aud_buf[i].buffer_size = AUD_BYTES;
        s_aud_buf[i].data_size = AUD_FRAMES * 4;
        s_aud_buf[i].data_offset = 0;
        audoutAppendAudioOutBuffer(&s_aud_buf[i]);
    }
    s_aud_ok = true;
}

void geluid_stap(float speed_abs, bool boosting) {
    if (!s_aud_ok) return;
    AudioOutBuffer* rel = NULL;
    u32 count = 0;
    while (R_SUCCEEDED(audoutGetReleasedAudioOutBuffer(&rel, &count)) && count > 0 && rel) {
        int16_t* out = (int16_t*)rel->buffer;
        float target_f = 58.0f + clampf(speed_abs, 0.0f, 65.0f) * 2.8f + (boosting ? 35.0f : 0.0f);
        s_eng_freq += (target_f - s_eng_freq) * 0.25f;
        for (int i = 0; i < AUD_FRAMES; i++) {
            float dt = 1.0f / (float)AUD_RATE;
            s_eng_phase += s_eng_freq * dt * 2.0f * PI_F;
            if (s_eng_phase > 200.0f * PI_F) s_eng_phase -= 200.0f * PI_F;
            float s = (sinf(s_eng_phase) * 0.5f + sinf(s_eng_phase * 2.0f) * 0.22f) * (speed_abs > 1.0f ? 0.14f : 0.05f);
            if (s_chime_t > 0.0f) {
                s_chime_t -= dt;
                s += sinf((1200.0f - s_chime_t * 1400.0f) * s_chime_t * 2.0f * PI_F) * clampf(s_chime_t * 3.0f, 0.0f, 0.28f);
            }
            if (s_hit_t > 0.0f) {
                s_hit_t -= dt;
                s += ((float)((i * 7919) & 255) / 128.0f - 1.0f) * clampf(s_hit_t * 2.5f, 0.0f, 0.25f);
            }
            int16_t v = (int16_t)(clampf(s, -0.95f, 0.95f) * 32000.0f);
            out[i * 2] = v;
            out[i * 2 + 1] = v;
        }
        audoutAppendAudioOutBuffer(rel);
        rel = NULL;
    }
}

void geluid_einde(void) {
    if (!s_aud_ok) return;
    audoutStopAudioOut();
    audoutExit();
    for (int i = 0; i < AUD_N; i++) free(s_aud_pcm[i]);
    s_aud_ok = false;
}

void geluid_bel(float duur) { s_chime_t = duur; }
void geluid_klap(float duur) { s_hit_t = duur; }
