# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32IM   |   Entorno: RARS (ecall)
# ==================================================================

    .data
    .align 2
g_datos:          # int[10] datos
    .word 29, -3, 15, 8, 42, 0, 17, -11, 4, 23
str_0:
    .asciz "["
str_1:
    .asciz ", "
str_2:
    .asciz "]\n"
str_3:
    .asciz "Original: "
str_4:
    .asciz "Ordenado: "
str_5:
    .asciz "Posicion de 17: "
str_6:
    .asciz "\n"
str_7:
    .asciz "Posicion de 5: "

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


# ------------------------------------------------------------------
# void imprimir(int[] a, int n)      [marco: 32 bytes]
# ------------------------------------------------------------------
imprimir:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    sw a1, -16(s0)
    la a0, str_0
    li a7, 4
    ecall
    li t0, 0
    sw t0, -20(s0)
L1_for:
    lw t0, -20(s0)
    lw t1, -16(s0)
    bge t0, t1, L3_finfor
    lw t0, -20(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw a0, 0(sp)
    li a7, 1
    ecall
    addi sp, sp, 4
    lw t0, -20(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -16(s0)
    addi t0, t0, -1
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    bge t0, t1, L4_sino
    la a0, str_1
    li a7, 4
    ecall
L4_sino:
L2_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L1_for
L3_finfor:
    la a0, str_2
    li a7, 4
    ecall
imprimir_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret

# ------------------------------------------------------------------
# void burbuja(int[] a, int n)      [marco: 32 bytes]
# ------------------------------------------------------------------
burbuja:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    sw a1, -16(s0)
    li t0, 0
    sw t0, -20(s0)
L5_for:
    lw t0, -20(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -16(s0)
    addi t0, t0, -1
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    bge t0, t1, L7_finfor
    li t0, 0
    sw t0, -32(s0)
    li t0, 0
    sw t0, -24(s0)
L8_for:
    lw t0, -24(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -16(s0)
    addi t0, t0, -1
    lw t1, -20(s0)
    sub t0, t0, t1
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    bge t0, t1, L10_finfor
    lw t0, -24(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -24(s0)
    addi t0, t0, 1
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    ble t0, t1, L11_sino
    lw t0, -24(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    sw t0, -28(s0)
    lw t0, -24(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -24(s0)
    addi t0, t0, 1
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    lw t1, 0(sp)
    addi sp, sp, 4
    sw t0, 0(t1)
    lw t0, -24(s0)
    addi t0, t0, 1
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -28(s0)
    lw t1, 0(sp)
    addi sp, sp, 4
    sw t0, 0(t1)
    li t0, 1
    sw t0, -32(s0)
L11_sino:
L9_forpaso:
    lw t0, -24(s0)
    addi t1, t0, 1
    sw t1, -24(s0)
    j L8_for
L10_finfor:
    lw t0, -32(s0)
    bnez t0, L12_sino
    j L7_finfor
L12_sino:
L6_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L5_for
L7_finfor:
burbuja_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret

# ------------------------------------------------------------------
# int busqueda_binaria(int[] a, int n, int x)      [marco: 32 bytes]
# ------------------------------------------------------------------
busqueda_binaria:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    sw a1, -16(s0)
    sw a2, -20(s0)
    li t0, 0
    sw t0, -24(s0)
    lw t0, -16(s0)
    addi t0, t0, -1
    sw t0, -28(s0)
L13_while:
    lw t0, -24(s0)
    lw t1, -28(s0)
    bgt t0, t1, L14_finwhile
    lw t0, -24(s0)
    lw t1, -28(s0)
    add t0, t0, t1
    li t1, 2
    div t0, t0, t1
    sw t0, -32(s0)
    lw t0, -32(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    lw t1, -20(s0)
    bne t0, t1, L15_sino
    lw t0, -32(s0)
    mv a0, t0
    j busqueda_binaria_fin
    j L16_finsi
L15_sino:
    lw t0, -32(s0)
    slli t0, t0, 2
    lw t1, -12(s0)
    add t0, t1, t0
    lw t0, 0(t0)
    lw t1, -20(s0)
    bge t0, t1, L17_sino
    lw t0, -32(s0)
    addi t0, t0, 1
    sw t0, -24(s0)
    j L18_finsi
L17_sino:
    lw t0, -32(s0)
    addi t0, t0, -1
    sw t0, -28(s0)
L18_finsi:
L16_finsi:
    j L13_while
L14_finwhile:
    li t0, 1
    neg t0, t0
    mv a0, t0
    j busqueda_binaria_fin
busqueda_binaria_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret

# ------------------------------------------------------------------
# int main()      [marco: 16 bytes]
# ------------------------------------------------------------------
main:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    la a0, str_3
    li a7, 4
    ecall
    la a0, g_datos
    li a1, 10
    call imprimir
    mv t0, a0
    la a0, g_datos
    li a1, 10
    call burbuja
    mv t0, a0
    la a0, str_4
    li a7, 4
    ecall
    la a0, g_datos
    li a1, 10
    call imprimir
    mv t0, a0
    la a0, g_datos
    li a1, 10
    li a2, 17
    call busqueda_binaria
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_5
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_6
    li a7, 4
    ecall
    addi sp, sp, 4
    la a0, g_datos
    li a1, 10
    li a2, 5
    call busqueda_binaria
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_7
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_6
    li a7, 4
    ecall
    addi sp, sp, 4
    li t0, 0
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret
