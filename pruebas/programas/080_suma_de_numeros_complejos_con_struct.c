/* 80. Suma de números complejos con `struct` */
#include <stdio.h>
typedef struct { float r, i; } Complejo;
Complejo sumarC(Complejo a, Complejo b) { return (Complejo){a.r + b.r, a.i + b.i}; }
int main() {
    Complejo c = sumarC((Complejo){2, 3}, (Complejo){1, -4});
    printf("%.1f + %.1fi\n", c.r, c.i);
    return 0;
}
