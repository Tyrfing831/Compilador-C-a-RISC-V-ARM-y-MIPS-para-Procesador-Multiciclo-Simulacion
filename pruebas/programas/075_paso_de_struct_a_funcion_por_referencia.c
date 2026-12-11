/* 75. Paso de `struct` a función por referencia */
#include <stdio.h>
typedef struct { int x; } Dato;
void duplicar(Dato *d) { d->x *= 2; }
int main() {
    Dato d = {15};
    duplicar(&d);
    printf("x = %d\n", d.x);
    return 0;
}
