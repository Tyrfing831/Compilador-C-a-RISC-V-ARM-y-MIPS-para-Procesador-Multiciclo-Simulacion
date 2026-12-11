/* 88. Obtener tamaño de un archivo (`fseek` y `ftell`) */
#include <stdio.h>
int main() {
    FILE *f = fopen("saludo.txt", "rb");
    if (f) {
        fseek(f, 0, SEEK_END);
        printf("Tamano: %ld bytes\n", ftell(f));
        fclose(f);
    }
    return 0;
}
