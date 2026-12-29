// Zonder NET_PROEF, zoals op het toestel: een bron zonder https mag niet, ook niet op deze computer.
#include <stdio.h>
#include <string.h>
#include "../source/net.h"

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    FILE* f = fopen(argv[2], "wb");
    if (!f) return 2;
    fprintf(f, "%s/\n", argv[1]);
    fclose(f);
    const bool goed = !net_begin(argv[2]) && !strcmp(net_bron(), NET_BRON) && !strncmp(NET_BRON, "https://", 8);
    printf("%s alleen https in de echte versie\n", goed ? "goed" : "FOUT");
    net_einde();
    return !goed;
}
