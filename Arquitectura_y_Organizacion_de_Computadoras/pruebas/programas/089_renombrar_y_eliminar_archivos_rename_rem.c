/* 89. Renombrar y eliminar archivos (`rename`, `remove`) */
#include <stdio.h>
int main() {
    if (rename("copia.txt", "temp.txt") == 0) printf("Renombrado.\n");
    if (remove("temp.txt") == 0) printf("Eliminado.\n");
    return 0;
}
