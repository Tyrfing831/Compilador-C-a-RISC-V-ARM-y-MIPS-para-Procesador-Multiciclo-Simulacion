/* 60. Apuntadores a constantes vs apuntadores constantes */
#include <stdio.h>
int main() {
    int a = 5, b = 10;
    const int *p1 = &a; // No se puede modificar *p1
    p1 = &b;            // Si se puede cambiar a donde apunta
    int *const p2 = &a; // No se puede cambiar p2
    *p2 = 20;           // Si se puede modificar *p2
    printf("a = %d, *p1 = %d\n", a, *p1);
    return 0;
}
