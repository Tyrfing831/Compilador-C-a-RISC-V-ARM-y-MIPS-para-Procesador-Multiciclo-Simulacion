/* 66. Arreglo dinámico de estructuras */
#include <stdio.h>
#include <stdlib.h>
typedef struct { int id; float precio; } Item;
int main() {
    Item *lista = malloc(2 * sizeof(Item));
    lista[0] = (Item){1, 19.5}; lista[1] = (Item){2, 45.0};
    printf("Item 2: $%.2f\n", lista[1].precio);
    free(lista);
    return 0;
}
