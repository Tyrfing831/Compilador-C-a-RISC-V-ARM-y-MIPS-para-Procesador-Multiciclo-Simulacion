/* 35. Búsqueda binaria */
#include <stdio.h>
int main() {
    int a[] = {2, 5, 8, 12, 16, 23, 38}, izq = 0, der = 6, obj = 16, pos = -1;
    while (izq <= der) {
        int mid = izq + (der - izq) / 2;
        if (a[mid] == obj) { pos = mid; break; }
        else if (a[mid] < obj) izq = mid + 1;
        else der = mid - 1;
    }
    printf("Encontrado en indice: %d\n", pos);
    return 0;
}
