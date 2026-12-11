/* 23. Fibonacci recursivo */
#include <stdio.h>
int fib(int n) {
    return (n <= 1) ? n : fib(n - 1) + fib(n - 2);
}
int main() {
    printf("Fib(8) = %d\n", fib(8));
    return 0;
}
