/* 69. Lista enlazada simple (inserción y recorrido) */
#include <stdio.h>
#include <stdlib.h>
typedef struct Nodo { int dato; struct Nodo *sig; } Nodo;
int main() {
    Nodo *n1 = malloc(sizeof(Nodo)), *n2 = malloc(sizeof(Nodo));
    n1->dato = 10; n1->sig = n2;
    n2->dato = 20; n2->sig = NULL;
    for (Nodo *act = n1; act; act = act->sig) printf("%d -> ", act->dato);
    printf("NULL\n");
    free(n2); free(n1);
    return 0;
}
