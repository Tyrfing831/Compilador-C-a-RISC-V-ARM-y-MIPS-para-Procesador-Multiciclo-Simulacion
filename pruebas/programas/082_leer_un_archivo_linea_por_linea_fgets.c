/* 82. Leer un archivo línea por línea (`fgets`) */
#include <stdio.h>
int main() {
    FILE *f = fopen("saludo.txt", "r");
    char linea[100];
    if (f) {
        while (fgets(linea, sizeof(linea), f)) printf("%s", linea);
        fclose(f);
    }
    return 0;
}
