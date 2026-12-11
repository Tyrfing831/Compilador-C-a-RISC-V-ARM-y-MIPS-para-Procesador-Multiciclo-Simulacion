/* 87. Leer estructura desde archivo binario (`fread`) */
#include <stdio.h>
typedef struct { int id; double saldo; } Cuenta;
int main() {
    Cuenta c;
    FILE *f = fopen("cuenta.bin", "rb");
    if (f) {
        fread(&c, sizeof(Cuenta), 1, f);
        printf("ID: %d, Saldo: %.2f\n", c.id, c.saldo);
        fclose(f);
    }
    return 0;
}
