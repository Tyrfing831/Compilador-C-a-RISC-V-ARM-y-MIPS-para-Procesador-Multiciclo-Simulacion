/* 54. Apuntador a apuntador (doble puntero) */
#include <stdio.h>
int main() {
    int x = 7, *p = &x, **pp = &p;
    **pp = 99;
    printf("Nuevo valor de x: %d\n", x);
    return 0;
}
