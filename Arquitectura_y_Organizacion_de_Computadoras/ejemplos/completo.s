# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32IM   |   Entorno: RARS (ecall)
# ==================================================================

    .data
    .align 2
g_contador:          # int contador
    .word 0
    .align 2
g_mensaje:          # char[7] mensaje
    .byte 82, 73, 83, 67, 45, 86, 0
str_0:
    .asciz "2 + 3 * 4 = "
str_1:
    .asciz "\n"
str_2:
    .asciz "(2 + 3) * 4 = "
str_3:
    .asciz "-17 / 5 = "
str_4:
    .asciz ", -17 % 5 = "
str_5:
    .asciz "0xF0 | 0x0F = "
str_6:
    .asciz ", 6 & 3 = "
str_7:
    .asciz ", 6 ^ 3 = "
str_8:
    .asciz "1 << 10 = "
str_9:
    .asciz ", -64 >> 2 = "
str_10:
    .asciz ", ~0 = "
str_11:
    .asciz "Suma de cuadrados pares: "
str_12:
    .asciz "contador = "
str_13:
    .asciz "mcd(84, 36) = "
str_14:
    .asciz "fibonacci(15) = "
str_15:
    .asciz "Primos < 30:"
str_16:
    .asciz " "
str_17:
    .asciz "mensaje = "
str_18:
    .asciz " (longitud "
str_19:
    .asciz ")\n"
str_20:
    .asciz "minusculas = "
str_21:
    .asciz "letra = "
str_22:
    .asciz ", codigo = "
str_23:
    .asciz "Condicion compuesta verdadera\n"

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


# ------------------------------------------------------------------
# int mcd(int a, int b)      [marco: 32 bytes]
# ------------------------------------------------------------------
mcd:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    sw a1, -16(s0)
L1_while:
    lw t0, -16(s0)
    li t1, 0
    beq t0, t1, L2_finwhile
    lw t0, -16(s0)
    sw t0, -20(s0)
    lw t0, -12(s0)
    lw t1, -16(s0)
    rem t0, t0, t1
    sw t0, -16(s0)
    lw t0, -20(s0)
    sw t0, -12(s0)
    j L1_while
L2_finwhile:
    lw t0, -12(s0)
    mv a0, t0
    j mcd_fin
mcd_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret

# ------------------------------------------------------------------
# int es_primo(int n)      [marco: 16 bytes]
# ------------------------------------------------------------------
es_primo:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    lw t0, -12(s0)
    li t1, 2
    bge t0, t1, L3_sino
    li t0, 0
    mv a0, t0
    j es_primo_fin
L3_sino:
    li t0, 2
    sw t0, -16(s0)
L4_for:
    lw t0, -16(s0)
    lw t1, -16(s0)
    mul t0, t0, t1
    lw t1, -12(s0)
    bgt t0, t1, L6_finfor
    lw t0, -12(s0)
    lw t1, -16(s0)
    rem t0, t0, t1
    li t1, 0
    bne t0, t1, L7_sino
    li t0, 0
    mv a0, t0
    j es_primo_fin
L7_sino:
L5_forpaso:
    lw t0, -16(s0)
    addi t1, t0, 1
    sw t1, -16(s0)
    j L4_for
L6_finfor:
    li t0, 1
    mv a0, t0
    j es_primo_fin
es_primo_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# int longitud(char[] s)      [marco: 16 bytes]
# ------------------------------------------------------------------
longitud:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    li t0, 0
    sw t0, -16(s0)
L8_while:
    lw t0, -16(s0)
    lw t1, -12(s0)
    add t0, t1, t0
    lb t0, 0(t0)
    li t1, 0
    beq t0, t1, L9_finwhile
    lw t0, -16(s0)
    addi t1, t0, 1
    sw t1, -16(s0)
    j L8_while
L9_finwhile:
    lw t0, -16(s0)
    mv a0, t0
    j longitud_fin
longitud_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# void mayusculas_a_minusculas(char[] s)      [marco: 16 bytes]
# ------------------------------------------------------------------
mayusculas_a_minusculas:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    li t0, 0
    sw t0, -16(s0)
L10_for:
    lw t0, -16(s0)
    lw t1, -12(s0)
    add t0, t1, t0
    lb t0, 0(t0)
    beqz t0, L12_finfor
    lw t0, -16(s0)
    lw t1, -12(s0)
    add t0, t1, t0
    lb t0, 0(t0)
    li t1, 65
    blt t0, t1, L13_sino
    lw t0, -16(s0)
    lw t1, -12(s0)
    add t0, t1, t0
    lb t0, 0(t0)
    li t1, 90
    bgt t0, t1, L13_sino
    lw t0, -16(s0)
    lw t1, -12(s0)
    add t0, t1, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 97
    addi t0, t0, -65
    lw t1, 0(sp)
    addi sp, sp, 4
    lb t2, 0(t1)
    add t0, t2, t0
    slli t0, t0, 24
    srai t0, t0, 24
    sb t0, 0(t1)
L13_sino:
L11_forpaso:
    lw t0, -16(s0)
    addi t1, t0, 1
    sw t1, -16(s0)
    j L10_for
L12_finfor:
mayusculas_a_minusculas_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# int main()      [marco: 64 bytes]
# ------------------------------------------------------------------
main:
    addi sp, sp, -64
    sw ra, 60(sp)
    sw s0, 56(sp)
    addi s0, sp, 64
    li t0, 0
    sw t0, -16(s0)
    li t0, 65
    slli t0, t0, 24
    srai t0, t0, 24
    sw t0, -52(s0)
    li t0, 2
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 3
    li t1, 4
    mul t0, t0, t1
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    add t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_0
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 4
    li t0, 2
    addi t0, t0, 3
    li t1, 4
    mul t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_2
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 4
    li t0, 17
    neg t0, t0
    li t1, 5
    div t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 17
    neg t0, t0
    li t1, 5
    rem t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_3
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 1
    ecall
    la a0, str_4
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 8
    li t0, 240
    ori t0, t0, 15
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 6
    andi t0, t0, 3
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 6
    xori t0, t0, 3
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_5
    li a7, 4
    ecall
    lw a0, 8(sp)
    li a7, 1
    ecall
    la a0, str_6
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 1
    ecall
    la a0, str_7
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 12
    li t0, 1
    slli t0, t0, 10
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 64
    neg t0, t0
    srai t0, t0, 2
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 0
    not t0, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_8
    li a7, 4
    ecall
    lw a0, 8(sp)
    li a7, 1
    ecall
    la a0, str_9
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 1
    ecall
    la a0, str_10
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 12
    li t0, 0
    sw t0, -12(s0)
L14_for:
    lw t0, -12(s0)
    li t1, 8
    bge t0, t1, L16_finfor
    lw t0, -12(s0)
    slli t0, t0, 2
    addi t1, s0, -48
    add t0, t1, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -12(s0)
    lw t1, -12(s0)
    mul t0, t0, t1
    lw t1, 0(sp)
    addi sp, sp, 4
    sw t0, 0(t1)
L15_forpaso:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    j L14_for
L16_finfor:
    li t0, 0
    sw t0, -12(s0)
L17_for:
    lw t0, -12(s0)
    li t1, 8
    bge t0, t1, L19_finfor
    lw t0, -12(s0)
    li t1, 2
    rem t0, t0, t1
    li t1, 1
    bne t0, t1, L20_sino
    j L18_forpaso
L20_sino:
    lw t0, -12(s0)
    slli t0, t0, 2
    addi t1, s0, -48
    add t0, t1, t0
    lw t0, 0(t0)
    mv t1, t0
    lw t0, -16(s0)
    add t0, t0, t1
    sw t0, -16(s0)
L18_forpaso:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    j L17_for
L19_finfor:
    la a0, str_11
    li a7, 4
    ecall
    lw a0, -16(s0)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    li t0, 0
    sw t0, -12(s0)
L21_do:
    la t0, g_contador
    lw t0, 0(t0)
    addi t1, t0, 1
    la t6, g_contador
    sw t1, 0(t6)
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    mv t0, t1
    li t1, 5
    bne t0, t1, L24_sino
    j L23_findo
L24_sino:
L22_docond:
    li t0, 1
    bnez t0, L21_do
L23_findo:
    la a0, str_12
    li a7, 4
    ecall
    la a0, g_contador
    lw a0, 0(a0)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    li a0, 84
    li a1, 36
    call mcd
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_13
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 4
    li a0, 15
    call fibonacci
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_14
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 4
    la a0, str_15
    li a7, 4
    ecall
    li t0, 0
    sw t0, -12(s0)
L25_for:
    lw t0, -12(s0)
    li t1, 30
    bge t0, t1, L27_finfor
    lw a0, -12(s0)
    call es_primo
    mv t0, a0
    beqz t0, L28_sino
    la a0, str_16
    li a7, 4
    ecall
    lw a0, -12(s0)
    li a7, 1
    ecall
L28_sino:
L26_forpaso:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    j L25_for
L27_finfor:
    li t0, 10
    mv a0, t0
    li a7, 11
    ecall
    la t0, g_mensaje
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, g_mensaje
    call longitud
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_17
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 4
    ecall
    la a0, str_18
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_19
    li a7, 4
    ecall
    addi sp, sp, 8
    la a0, g_mensaje
    call mayusculas_a_minusculas
    mv t0, a0
    la a0, str_20
    li a7, 4
    ecall
    la a0, g_mensaje
    li a7, 4
    ecall
    la a0, str_1
    li a7, 4
    ecall
    li t0, 2
    mv t1, t0
    lw t0, -52(s0)
    add t0, t0, t1
    slli t0, t0, 24
    srai t0, t0, 24
    sw t0, -52(s0)
    la a0, str_21
    li a7, 4
    ecall
    lw a0, -52(s0)
    li a7, 11
    ecall
    la a0, str_22
    li a7, 4
    ecall
    lw a0, -52(s0)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    la t0, g_contador
    lw t0, 0(t0)
    li t1, 3
    ble t0, t1, L29_sino
    lw t0, -16(s0)
    li t1, 1000
    bgt t0, t1, L30_ok
    li a0, 4
    call es_primo
    mv t0, a0
    bnez t0, L29_sino
L30_ok:
    la a0, str_23
    li a7, 4
    ecall
L29_sino:
    la t0, g_contador
    lw t0, 0(t0)
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 60(sp)
    lw s0, 56(sp)
    addi sp, sp, 64
    ret

# ------------------------------------------------------------------
# int fibonacci(int n)      [marco: 32 bytes]
# ------------------------------------------------------------------
fibonacci:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    li t0, 0
    sw t0, -16(s0)
    li t0, 1
    sw t0, -20(s0)
    li t0, 0
    sw t0, -24(s0)
L31_for:
    lw t0, -24(s0)
    lw t1, -12(s0)
    bge t0, t1, L33_finfor
    lw t0, -16(s0)
    lw t1, -20(s0)
    add t0, t0, t1
    sw t0, -28(s0)
    lw t0, -20(s0)
    sw t0, -16(s0)
    lw t0, -28(s0)
    sw t0, -20(s0)
L32_forpaso:
    lw t0, -24(s0)
    addi t1, t0, 1
    sw t1, -24(s0)
    j L31_for
L33_finfor:
    lw t0, -16(s0)
    mv a0, t0
    j fibonacci_fin
fibonacci_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret
