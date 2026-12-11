/* 84. Contar caracteres y líneas en un archivo */
#include <stdio.h>
int main() {
    FILE *f = fopen("saludo.txt", "r");
    int c, chars = 0, lineas = 0;
    if (!f) return 1;
    while ((c = fgetc(f)) != EOF) { chars++; if (c == '\n') lineas++; }
    fclose(f);
    printf("Chars: %d, Lineas: %d\n", chars, lineas);
    return 0;
}
