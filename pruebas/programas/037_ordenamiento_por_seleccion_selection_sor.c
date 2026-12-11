/* 37. Ordenamiento por selección (Selection Sort) */
#include <stdio.h>
int main() {
    int a[] = {29, 10, 14, 37, 13}, n = 5;
    for (int i = 0; i < n - 1; i++) {
        int min = i;
        for (int j = i + 1; j < n; j++) if (a[j] < a[min]) min = j;
        int t = a[min]; a[min] = a[i]; a[i] = t;
    }
    for (int i = 0; i < n; i++) printf("%d ", a[i]);
    printf("\n");
    return 0;
}
