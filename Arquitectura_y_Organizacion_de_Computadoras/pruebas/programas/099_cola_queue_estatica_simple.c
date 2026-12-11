/* 99. Cola (Queue) estática simple */
#include <stdio.h>
int main() {
    int cola[5], frente = 0, fin = 0;
    cola[fin++] = 100; cola[fin++] = 200;
    printf("Desencolado: %d\n", cola[frente++]);
    printf("Siguiente: %d\n", cola[frente]);
    return 0;
}
