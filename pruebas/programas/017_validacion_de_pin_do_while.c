/* 17. Validación de PIN (`do-while`) */
#include <stdio.h>
int main() {
    int pin;
    do {
        printf("Ingresa el PIN (1234): ");
        scanf("%d", &pin);
    } while (pin != 1234);
    printf("Acceso concedido.\n");
    return 0;
}
