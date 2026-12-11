/* 83. Agregar contenido al final de un archivo (`"a"`) */
#include <stdio.h>
int main() {
    FILE *f = fopen("saludo.txt", "a");
    if (f) { fprintf(f, "Nueva linea agregada.\n"); fclose(f); }
    return 0;
}
