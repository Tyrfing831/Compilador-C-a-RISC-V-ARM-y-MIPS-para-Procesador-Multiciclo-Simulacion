/* 85. Copiar un archivo a otro */
#include <stdio.h>
int main() {
    FILE *orig = fopen("saludo.txt", "r"), *dest = fopen("copia.txt", "w");
    if (orig && dest) {
        int c;
        while ((c = fgetc(orig)) != EOF) fputc(c, dest);
        fclose(orig); fclose(dest);
    }
    return 0;
}
