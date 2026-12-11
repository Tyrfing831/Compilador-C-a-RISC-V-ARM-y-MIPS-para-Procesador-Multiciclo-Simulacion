/* 74. Apuntador a `struct` (operador `->`) */
#include <stdio.h>
struct Rect { int ancho, alto; };
int main() {
    struct Rect r = {5, 10}, *p = &r;
    printf("Area: %d\n", p->ancho * p->alto);
    return 0;
}
