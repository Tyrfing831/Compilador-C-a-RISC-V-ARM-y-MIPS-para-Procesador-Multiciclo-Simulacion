/* 94. Números aleatorios (lanzamiento de dado) */
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
int main() {
    srand(time(NULL));
    printf("Dado: %d\n", (rand() % 6) + 1);
    return 0;
}
