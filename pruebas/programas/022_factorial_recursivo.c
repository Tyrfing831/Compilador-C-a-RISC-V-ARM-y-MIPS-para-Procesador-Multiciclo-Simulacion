/* 22. Factorial recursivo */
#include <stdio.h>
unsigned long long factorial(int n) {
    return (n <= 1) ? 1 : n * factorial(n - 1);
}
int main() {
    printf("5! = %llu\n", factorial(5));
    return 0;
}
