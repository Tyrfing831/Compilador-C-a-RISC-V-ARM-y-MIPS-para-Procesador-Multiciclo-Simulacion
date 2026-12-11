# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32IM   |   Entorno: RARS (ecall)
# ==================================================================

    .data
str_0:
    .asciz "division entre cero\n"
str_1:
    .asciz "operador desconocido: "
str_2:
    .asciz "\n"
str_3:
    .asciz "Dias del anio: "
str_4:
    .asciz "17 "
str_5:
    .asciz " 5 = "
str_6:
    .asciz "3 "
str_7:
    .asciz "2 "
str_8:
    .asciz "1 "
str_9:
    .asciz "despegue\n"
str_10:
    .asciz "["
str_11:
    .asciz " uno]"
str_12:
    .asciz " dos]"
str_13:
    .asciz " "

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


# ------------------------------------------------------------------
# int dias_del_mes(int mes)      [marco: 16 bytes]
# ------------------------------------------------------------------
dias_del_mes:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    lw t0, -12(s0)
    li t1, 2
    beq t0, t1, L2_case
    li t1, 4
    beq t0, t1, L3_case
    li t1, 6
    beq t0, t1, L4_case
    li t1, 9
    beq t0, t1, L5_case
    li t1, 11
    beq t0, t1, L6_case
    j L7_default
L2_case:
    li t0, 28
    mv a0, t0
    j dias_del_mes_fin
L3_case:
L4_case:
L5_case:
L6_case:
    li t0, 30
    mv a0, t0
    j dias_del_mes_fin
L7_default:
    li t0, 31
    mv a0, t0
    j dias_del_mes_fin
L1_finswitch:
dias_del_mes_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# int calcular(char op, int a, int b)      [marco: 32 bytes]
# ------------------------------------------------------------------
calcular:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    sw a1, -16(s0)
    sw a2, -20(s0)
    lw t0, -12(s0)
    li t1, 43
    beq t0, t1, L9_case
    li t1, 45
    beq t0, t1, L10_case
    li t1, 42
    beq t0, t1, L11_case
    li t1, 47
    beq t0, t1, L12_case
    j L13_default
L9_case:
    lw t0, -16(s0)
    lw t1, -20(s0)
    add t0, t0, t1
    sw t0, -24(s0)
    j L8_finswitch
L10_case:
    lw t0, -16(s0)
    lw t1, -20(s0)
    sub t0, t0, t1
    sw t0, -24(s0)
    j L8_finswitch
L11_case:
    lw t0, -16(s0)
    lw t1, -20(s0)
    mul t0, t0, t1
    sw t0, -24(s0)
    j L8_finswitch
L12_case:
    lw t0, -20(s0)
    li t1, 0
    bne t0, t1, L14_sino
    la a0, str_0
    li a7, 4
    ecall
    li t0, 0
    mv a0, t0
    j calcular_fin
L14_sino:
    lw t0, -16(s0)
    lw t1, -20(s0)
    div t0, t0, t1
    sw t0, -24(s0)
    j L8_finswitch
L13_default:
    la a0, str_1
    li a7, 4
    ecall
    lw a0, -12(s0)
    li a7, 11
    ecall
    la a0, str_2
    li a7, 4
    ecall
    li t0, 0
    sw t0, -24(s0)
L8_finswitch:
    lw t0, -24(s0)
    mv a0, t0
    j calcular_fin
calcular_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret

# ------------------------------------------------------------------
# int main()      [marco: 32 bytes]
# ------------------------------------------------------------------
main:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    li t0, 0
    sw t0, -16(s0)
    li t0, 43
    sb t0, -28(s0)
    li t0, 45
    sb t0, -27(s0)
    li t0, 42
    sb t0, -26(s0)
    li t0, 47
    sb t0, -25(s0)
    li t0, 63
    sb t0, -24(s0)
    li t0, 1
    sw t0, -12(s0)
L15_for:
    lw t0, -12(s0)
    li t1, 12
    bgt t0, t1, L17_finfor
    lw a0, -12(s0)
    call dias_del_mes
    mv t0, a0
    mv t1, t0
    lw t0, -16(s0)
    add t0, t0, t1
    sw t0, -16(s0)
L16_forpaso:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    j L15_for
L17_finfor:
    la a0, str_3
    li a7, 4
    ecall
    lw a0, -16(s0)
    li a7, 1
    ecall
    la a0, str_2
    li a7, 4
    ecall
    li t0, 0
    sw t0, -20(s0)
L18_for:
    lw t0, -20(s0)
    li t1, 5
    bge t0, t1, L20_finfor
    lw t0, -20(s0)
    addi t1, s0, -28
    add t0, t1, t0
    lb t0, 0(t0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -20(s0)
    addi t1, s0, -28
    add t0, t1, t0
    lb t0, 0(t0)
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 17
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 5
    mv a2, t0
    lw a1, 0(sp)
    addi sp, sp, 4
    lw a0, 0(sp)
    addi sp, sp, 4
    call calcular
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_4
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 11
    ecall
    la a0, str_5
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_2
    li a7, 4
    ecall
    addi sp, sp, 8
L19_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L18_for
L20_finfor:
    li t0, 0
    sw t0, -20(s0)
L21_for:
    lw t0, -20(s0)
    li t1, 4
    bge t0, t1, L23_finfor
    lw t0, -20(s0)
    li t1, 3
    beq t0, t1, L25_case
    li t1, 2
    beq t0, t1, L26_case
    li t1, 1
    beq t0, t1, L27_case
    j L28_default
L25_case:
    la a0, str_6
    li a7, 4
    ecall
L26_case:
    la a0, str_7
    li a7, 4
    ecall
L27_case:
    la a0, str_8
    li a7, 4
    ecall
L28_default:
    la a0, str_9
    li a7, 4
    ecall
L24_finswitch:
L22_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L21_for
L23_finfor:
    li t0, 0
    sw t0, -20(s0)
L29_for:
    lw t0, -20(s0)
    li t1, 6
    bge t0, t1, L31_finfor
    lw t0, -20(s0)
    li t1, 3
    rem t0, t0, t1
    beqz t0, L33_case
    li t1, 1
    beq t0, t1, L34_case
    j L35_default
L33_case:
    j L30_forpaso
L34_case:
    la a0, str_10
    li a7, 4
    ecall
    lw a0, -20(s0)
    li a7, 1
    ecall
    la a0, str_11
    li a7, 4
    ecall
    j L32_finswitch
L35_default:
    la a0, str_10
    li a7, 4
    ecall
    lw a0, -20(s0)
    li a7, 1
    ecall
    la a0, str_12
    li a7, 4
    ecall
L32_finswitch:
    la a0, str_13
    li a7, 4
    ecall
L30_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L29_for
L31_finfor:
    li t0, 10
    mv a0, t0
    li a7, 11
    ecall
    li t0, 0
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 28(sp)
    lw s0, 24(sp)
    addi sp, sp, 32
    ret
