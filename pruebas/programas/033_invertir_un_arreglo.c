/* 33. Invertir un arreglo */
#include <stdio.h>
int main() {
    int a[] = {1, 2, 3, 4, 5}, n = 5;
    for (int i = 0; i < n / 2; i++) {
        int tmp = a[i]; a[i] = a[n - 1 - i]; a[n - 1 - i] = tmp;
    }
    for (int i = 0; i < n; i++) printf("%d ", a[i]);
    printf("\n");
    return 0;
}
