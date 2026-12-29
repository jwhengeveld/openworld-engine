// Een klein JSON-lezertje voor de stedenlijst: het loopt door de tekst en geeft waarden aan wie erom vraagt.
#pragma once
#include <stdbool.h>
#include <stddef.h>

// Alle functies krijgen een plek in een door json_goed() nagekeken tekst.
bool json_goed(const char* tekst);
// De waarde bij een naam in een object, of NULL.
const char* json_veld(const char* object, const char* naam);
// Het eerste onderdeel van een lijst, en het volgende na een onderdeel. NULL als er niets meer is.
const char* json_eerste(const char* lijst);
const char* json_volgende(const char* waarde);
// Tekst als UTF-8. false als het geen tekst is of niet past; dan is uit leeg.
bool json_tekst(const char* waarde, char* uit, size_t maat);
// Een geheel getal van 0 tot en met 2^53, anders -1.
long long json_getal(const char* waarde);
// Een getal met een komma erin, tussen min en plus een miljoen; anders krijg je de waarde in anders.
double json_komma(const char* waarde, double anders);
bool json_waar(const char* waarde);
