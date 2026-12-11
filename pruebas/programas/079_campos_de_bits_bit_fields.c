/* 79. Campos de bits (Bit fields) */
#include <stdio.h>
struct Flags { unsigned int activo : 1; unsigned int error : 1; };
int main() {
    struct Flags f = {1, 0};
    printf("Activo: %u, Error: %u\n", f.activo, f.error);
    return 0;
}
