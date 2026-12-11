/* 86. Escribir estructura en archivo binario (`fwrite`) */
#include <stdio.h>
typedef struct { int id; double saldo; } Cuenta;
int main() {
    Cuenta c = {101, 540.75};
    FILE *f = fopen("cuenta.bin", "wb");
    if (f) { fwrite(&c, sizeof(Cuenta), 1, f); fclose(f); }
    return 0;
}
