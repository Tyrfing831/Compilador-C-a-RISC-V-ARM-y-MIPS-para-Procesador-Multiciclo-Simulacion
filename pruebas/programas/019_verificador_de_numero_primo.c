/* 19. Verificador de número primo */
#include <stdio.h>
int main() {
    int n = 29, esPrimo = 1;
    if (n <= 1) esPrimo = 0;
    for (int i = 2; i * i <= n; i++)
        if (n % i == 0) { esPrimo = 0; break; }
    printf("%d %s primo\n", n, esPrimo ? "es" : "no es");
    return 0;
}
