#include <stdio.h>

/* Factorial recursivo e iterativo */

int factorial(int n) {
    if (n <= 1)
        return 1;
    return n * factorial(n - 1);
}

int factorial_iterativo(int n) {
    int r = 1;
    int i;
    for (i = 2; i <= n; i++)
        r *= i;
    return r;
}

int main() {
    int i;
    for (i = 0; i <= 10; i++) {
        printf("%d! = %d\n", i, factorial(i));
    }
    if (factorial(7) == factorial_iterativo(7))
        printf("Ambas versiones coinciden\n");
    return 0;
}
