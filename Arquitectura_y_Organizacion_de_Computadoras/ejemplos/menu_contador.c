#include <stdio.h>

int main() {
    int contador = 0;
    int opcion;

    do {
        printf("\n=== MENU DEL CONTADOR ===\n");
        printf("Valor actual: %d\n", contador);
        printf("1. Incrementar (+1)\n");
        printf("2. Decrementar (-1)\n");
        printf("3. Reiniciar a 0\n");
        printf("4. Salir\n");
        printf("Elige una opcion: ");

        // Validar que la entrada sea un numero entero
        if (scanf("%d", &opcion) != 1) {
            printf("Entrada invalida. Por favor ingresa un numero.\n");
            while (getchar() != '\n'); // Limpiar el buffer
            continue;
        }

        switch (opcion) {
            case 1:
                contador++;
                printf("Contador incrementado.\n");
                break;
            case 2:
                contador--;
                printf("Contador decrementado.\n");
                break;
            case 3:
                contador = 0;
                printf("Contador reiniciado.\n");
                break;
            case 4:
                printf("Saliendo del programa...\n");
                break;
            default:
                printf("Opcion no valida. Intenta de nuevo.\n");
        }
    } while (opcion != 4);

    return 0;
}
