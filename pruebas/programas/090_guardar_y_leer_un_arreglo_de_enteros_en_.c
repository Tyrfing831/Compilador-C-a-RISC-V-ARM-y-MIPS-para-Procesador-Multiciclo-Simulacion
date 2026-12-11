/* 90. Guardar y leer un arreglo de enteros en archivo */
#include <stdio.h>
int main() {
    int out[3] = {10, 20, 30}, in[3];
    FILE *f = fopen("nums.bin", "wb");
    fwrite(out, sizeof(int), 3, f); fclose(f);
    f = fopen("nums.bin", "rb");
    fread(in, sizeof(int), 3, f); fclose(f);
    printf("%d %d %d\n", in[0], in[1], in[2]);
    return 0;
}
