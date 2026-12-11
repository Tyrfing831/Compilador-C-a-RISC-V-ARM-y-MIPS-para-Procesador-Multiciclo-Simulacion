/* 68. Pila (Stack) dinámica básica */
#include <stdio.h>
#include <stdlib.h>
int main() {
    int cap = 3, tope = -1, *pila = malloc(cap * sizeof(int));
    pila[++tope] = 10; pila[++tope] = 20;
    printf("Pop: %d\n", pila[tope--]);
    free(pila);
    return 0;
}
