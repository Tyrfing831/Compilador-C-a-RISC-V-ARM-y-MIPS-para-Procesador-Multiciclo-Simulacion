/* 93. Argumentos de línea de comandos (`argc`, `argv`) */
#include <stdio.h>
int main(int argc, char *argv[]) {
    printf("Argumentos recibidos: %d\n", argc);
    for (int i = 0; i < argc; i++) printf("argv[%d]: %s\n", i, argv[i]);
    return 0;
}
