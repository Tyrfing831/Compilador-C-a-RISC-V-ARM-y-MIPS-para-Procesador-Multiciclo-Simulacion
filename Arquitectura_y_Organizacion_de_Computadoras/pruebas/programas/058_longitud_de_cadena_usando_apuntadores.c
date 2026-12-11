/* 58. Longitud de cadena usando apuntadores */
#include <stdio.h>
int miStrlen(const char *s) {
    const char *inicio = s;
    while (*s) s++;
    return s - inicio;
}
int main() {
    printf("Longitud: %d\n", miStrlen("Apuntadores"));
    return 0;
}
