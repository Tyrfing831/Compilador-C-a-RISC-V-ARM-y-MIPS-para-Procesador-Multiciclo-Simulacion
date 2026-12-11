/* 59. Retornar múltiples valores con apuntadores */
#include <stdio.h>
void dividir(int a, int b, int *coc, int *res) {
    *coc = a / b; *res = a % b;
}
int main() {
    int c, r;
    dividir(17, 5, &c, &r);
    printf("Cociente: %d, Residuo: %d\n", c, r);
    return 0;
}
