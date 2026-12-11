/* 40. Multiplicación de matrices 2x2 */
#include <stdio.h>
int main() {
    int A[2][2] = {{1, 2}, {3, 4}}, B[2][2] = {{2, 0}, {1, 2}}, C[2][2] = {0};
    for (int i = 0; i < 2; i++)
        for (int j = 0; j < 2; j++)
            for (int k = 0; k < 2; k++) C[i][j] += A[i][k] * B[k][j];
    for (int i = 0; i < 2; i++) printf("%d %d\n", C[i][0], C[i][1]);
    return 0;
}
