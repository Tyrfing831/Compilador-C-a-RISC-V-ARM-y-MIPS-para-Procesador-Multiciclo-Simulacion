/* 92. Compilación condicional (`#ifdef`) */
#include <stdio.h>
#define MODO_DEBUG
int main() {
#ifdef MODO_DEBUG
    printf("[DEBUG] Modo depuracion activo.\n");
#endif
    printf("Programa ejecutado.\n");
    return 0;
}
