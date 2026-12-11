/* 81. Crear y escribir un archivo de texto (`fprintf`) */
#include <stdio.h>
int main() {
    FILE *f = fopen("saludo.txt", "w");
    if (f) { fprintf(f, "Hola archivo!\n"); fclose(f); }
    return 0;
}
