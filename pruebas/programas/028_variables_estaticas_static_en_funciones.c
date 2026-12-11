/* 28. Variables estáticas (`static`) en funciones */
#include <stdio.h>
void contador() {
    static int c = 0;
    printf("Llamada #%d\n", ++c);
}
int main() {
    contador(); contador(); contador();
    return 0;
}
