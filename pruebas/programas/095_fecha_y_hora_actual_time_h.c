/* 95. Fecha y hora actual (`time.h`) */
#include <stdio.h>
#include <time.h>
int main() {
    time_t t = time(NULL);
    printf("Fecha y hora: %s", ctime(&t));
    return 0;
}
