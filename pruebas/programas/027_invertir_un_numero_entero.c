/* 27. Invertir un número entero */
#include <stdio.h>
int invertir(int n) {
    int inv = 0;
    while (n != 0) { inv = inv * 10 + n % 10; n /= 10; }
    return inv;
}
int main() {
    printf("Invertido: %d\n", invertir(12345));
    return 0;
}
