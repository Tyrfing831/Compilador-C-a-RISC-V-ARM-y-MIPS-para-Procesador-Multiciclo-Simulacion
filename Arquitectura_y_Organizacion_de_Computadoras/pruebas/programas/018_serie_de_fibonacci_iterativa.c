/* 18. Serie de Fibonacci (iterativa) */
#include <stdio.h>
int main() {
    int a = 0, b = 1, sig;
    for (int i = 0; i < 10; i++) {
        printf("%d ", a);
        sig = a + b; a = b; b = sig;
    }
    printf("\n");
    return 0;
}
