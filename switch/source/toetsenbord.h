// Het toetsenbord van de Switch zelf: laat iemand een woord of adres typen.
#pragma once
#include <stdbool.h>
#include <stddef.h>

bool toetsenbord(const char* kop, const char* uitleg, const char* grijs, const char* begin, char* uit, size_t n);   // false: niets gekozen
