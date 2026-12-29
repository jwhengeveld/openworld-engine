// SHA-256 (FIPS 180-4), in stukjes te voeren.
#pragma once
#include <stddef.h>
#include <stdint.h>

typedef struct { uint32_t h[8]; uint64_t lengte; uint8_t blok[64]; size_t n; } Sha256;
void sha256_begin(Sha256* s);
void sha256_voeg(Sha256* s, const void* data, size_t n);
void sha256_klaar(Sha256* s, char hex[65]);
