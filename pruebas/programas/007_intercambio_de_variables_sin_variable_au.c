/* 7. Intercambio de variables sin variable auxiliar (XOR) */
#include <stdio.h>
int main() {
    int a = 5, b = 9;
    a ^= b; b ^= a; a ^= b;
    printf("a = %d, b = %d\n", a, b);
    return 0;
}
