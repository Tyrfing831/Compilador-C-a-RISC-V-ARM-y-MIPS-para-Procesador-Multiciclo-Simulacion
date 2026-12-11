/* 64. Cadena dinámica duplicada (`strdup` manual) */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main() {
    const char *orig = "Memoria dinamica";
    char *copia = malloc(strlen(orig) + 1);
    strcpy(copia, orig);
    printf("%s\n", copia);
    free(copia);
    return 0;
}
