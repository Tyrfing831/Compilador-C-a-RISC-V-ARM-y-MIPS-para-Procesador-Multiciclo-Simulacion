/* 34. Búsqueda lineal */
#include <stdio.h>
int main() {
    int a[] = {5, 12, 8, 21, 3}, buscar = 21, pos = -1;
    for (int i = 0; i < 5; i++) if (a[i] == buscar) { pos = i; break; }
    printf("Posicion: %d\n", pos);
    return 0;
}
