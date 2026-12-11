/* 38. Suma de dos matrices 2x2 */
#include <stdio.h>
int main() {
    int A[2][2] = {{1, 2}, {3, 4}}, B[2][2] = {{5, 6}, {7, 8}};
    for (int i = 0; i < 2; i++) {
        for (int j = 0; j < 2; j++) printf("%d ", A[i][j] + B[i][j]);
        printf("\n");
    }
    return 0;
}
