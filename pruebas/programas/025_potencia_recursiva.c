/* 25. Potencia recursiva */
#include <stdio.h>
double potencia(double base, int exp) {
    if (exp == 0) return 1;
    return base * potencia(base, exp - 1);
}
int main() {
    printf("2^5 = %.0f\n", potencia(2, 5));
    return 0;
}
