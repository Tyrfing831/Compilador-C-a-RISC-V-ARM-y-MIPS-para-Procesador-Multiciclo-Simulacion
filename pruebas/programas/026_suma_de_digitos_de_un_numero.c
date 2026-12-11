/* 26. Suma de dígitos de un número */
#include <stdio.h>
int sumaDigitos(int n) {
    return (n == 0) ? 0 : (n % 10) + sumaDigitos(n / 10);
}
int main() {
    printf("Suma de digitos de 1234: %d\n", sumaDigitos(1234));
    return 0;
}
