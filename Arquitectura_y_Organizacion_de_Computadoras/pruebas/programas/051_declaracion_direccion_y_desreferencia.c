/* 51. Declaración, dirección (`&`) y desreferencia (`*`) */
#include <stdio.h>
int main() {
    int x = 42, *p = &x;
    printf("Valor: %d, Direccion: %p, Via puntero: %d\n", x, (void*)p, *p);
    return 0;
}
