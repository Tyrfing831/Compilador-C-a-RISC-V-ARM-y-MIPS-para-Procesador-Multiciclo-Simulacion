/* 67. Liberación segura (evitar dangling pointers) */
#include <stdio.h>
#include <stdlib.h>
void liberarSeguro(int **p) { free(*p); *p = NULL; }
int main() {
    int *ptr = malloc(sizeof(int));
    *ptr = 100;
    liberarSeguro(&ptr);
    printf("Es NULL? %s\n", ptr == NULL ? "Si" : "No");
    return 0;
}
