/* 29. Torres de Hanoi */
#include <stdio.h>
void hanoi(int n, char orig, char dest, char aux) {
    if (n == 1) { printf("Mover disco 1 de %c a %c\n", orig, dest); return; }
    hanoi(n - 1, orig, aux, dest);
    printf("Mover disco %d de %c a %c\n", n, orig, dest);
    hanoi(n - 1, aux, dest, orig);
}
int main() {
    hanoi(3, 'A', 'C', 'B');
    return 0;
}
