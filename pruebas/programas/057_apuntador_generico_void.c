/* 57. Apuntador genérico (`void *`) */
#include <stdio.h>
int main() {
    int x = 10; float f = 3.14;
    void *ptr = &x;
    printf("int: %d\n", *(int*)ptr);
    ptr = &f;
    printf("float: %.2f\n", *(float*)ptr);
    return 0;
}
