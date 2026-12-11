/* 56. Apuntador a función (callback simple) */
#include <stdio.h>
int sumar(int a, int b) { return a + b; }
int ejecutar(int (*op)(int, int), int x, int y) { return op(x, y); }
int main() {
    printf("Resultado: %d\n", ejecutar(sumar, 5, 3));
    return 0;
}
