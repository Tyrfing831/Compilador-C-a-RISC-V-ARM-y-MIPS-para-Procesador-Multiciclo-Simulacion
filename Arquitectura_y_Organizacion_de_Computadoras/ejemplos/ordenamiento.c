#include <stdio.h>

/* Ordenamiento burbuja y búsqueda binaria sobre un arreglo */

int datos[10] = {29, -3, 15, 8, 42, 0, 17, -11, 4, 23};

void imprimir(int a[], int n) {
    int i;
    printf("[");
    for (i = 0; i < n; i++) {
        printf("%d", a[i]);
        if (i < n - 1)
            printf(", ");
    }
    printf("]\n");
}

void burbuja(int a[], int n) {
    int i, j, tmp;
    int cambio;
    for (i = 0; i < n - 1; i++) {
        cambio = 0;
        for (j = 0; j < n - 1 - i; j++) {
            if (a[j] > a[j + 1]) {
                tmp = a[j];
                a[j] = a[j + 1];
                a[j + 1] = tmp;
                cambio = 1;
            }
        }
        if (!cambio)
            break;
    }
}

int busqueda_binaria(int a[], int n, int x) {
    int izq = 0, der = n - 1;
    while (izq <= der) {
        int medio = (izq + der) / 2;
        if (a[medio] == x)
            return medio;
        else if (a[medio] < x)
            izq = medio + 1;
        else
            der = medio - 1;
    }
    return -1;
}

int main() {
    printf("Original: ");
    imprimir(datos, 10);
    burbuja(datos, 10);
    printf("Ordenado: ");
    imprimir(datos, 10);
    printf("Posicion de 17: %d\n", busqueda_binaria(datos, 10, 17));
    printf("Posicion de 5: %d\n", busqueda_binaria(datos, 10, 5));
    return 0;
}
