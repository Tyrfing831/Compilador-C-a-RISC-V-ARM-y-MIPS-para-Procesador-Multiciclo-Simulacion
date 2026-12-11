/* 30. Conversor decimal a binario recursivo */
#include <stdio.h>
void aBinario(int n) {
    if (n > 1) aBinario(n / 2);
    printf("%d", n % 2);
}
int main() {
    aBinario(25); printf("\n");
    return 0;
}
