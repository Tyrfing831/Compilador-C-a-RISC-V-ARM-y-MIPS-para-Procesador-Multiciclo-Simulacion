/* 16. Suma de los primeros N números (`while`) */
#include <stdio.h>
int main() {
    int n = 10, i = 1, suma = 0;
    while (i <= n) {
        suma += i;
        i++;
    }
    printf("Suma: %d\n", suma);
    return 0;
}
