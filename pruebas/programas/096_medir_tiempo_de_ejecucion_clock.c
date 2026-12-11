/* 96. Medir tiempo de ejecución (`clock`) */
#include <stdio.h>
#include <time.h>
int main() {
    clock_t ini = clock();
    volatile long s = 0;
    for (long i = 0; i < 10000000; i++) s += i;
    double seg = (double)(clock() - ini) / CLOCKS_PER_SEC;
    printf("Tiempo: %.4f s\n", seg);
    return 0;
}
