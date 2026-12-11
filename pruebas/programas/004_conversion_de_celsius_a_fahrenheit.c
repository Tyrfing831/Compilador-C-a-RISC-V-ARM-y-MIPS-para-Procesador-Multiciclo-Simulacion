/* 4. Conversión de Celsius a Fahrenheit */
#include <stdio.h>
int main() {
    float c;
    printf("Grados Celsius: ");
    scanf("%f", &c);
    printf("Fahrenheit: %.2f\n", (c * 9.0 / 5.0) + 32.0);
    return 0;
}
