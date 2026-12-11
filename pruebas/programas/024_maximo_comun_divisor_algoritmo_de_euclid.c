/* 24. Máximo Común Divisor (Algoritmo de Euclides) */
#include <stdio.h>
int mcd(int a, int b) {
    return (b == 0) ? a : mcd(b, a % b);
}
int main() {
    printf("MCD(48, 18) = %d\n", mcd(48, 18));
    return 0;
}
