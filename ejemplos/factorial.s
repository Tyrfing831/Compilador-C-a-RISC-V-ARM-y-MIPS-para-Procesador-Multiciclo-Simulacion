# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32IM   |   Entorno: RARS (ecall)
# ==================================================================

    .data
str_0:
    .asciz "! = "
str_1:
    .asciz "\n"
str_2:
    .asciz "Ambas versiones coinciden\n"

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


# ------------------------------------------------------------------
# int factorial(int n)      [marco: 16 bytes]
# ------------------------------------------------------------------
factorial:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    lw t0, -12(s0)
    li t1, 1
    bgt t0, t1, L1_sino
    li t0, 1
    mv a0, t0
    j factorial_fin
L1_sino:
    lw t0, -12(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -12(s0)
    addi t0, t0, -1
    mv a0, t0
    call factorial
    mv t0, a0
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    mul t0, t0, t1
    mv a0, t0
    j factorial_fin
factorial_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# int factorial_iterativo(int n)      [marco: 32 bytes]
# ------------------------------------------------------------------
factorial_iterativo:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s0, 24(sp)
    addi s0, sp, 32
    sw a0, -12(s0)
    li t0, 1
    sw t0, -16(s0)
    li t0, 2
    sw t0, -20(s0)
L2_for:
    lw t0, -20(s0)
    lw t1, -12(s0)
    bgt t0, t1, L4_finfor
    lw t0, -20(s0)
    mv t1, t0
    lw t0, -16(s0)
    mul t0, t0, t1
    sw t0, -16(s0)
L3_forpaso:
    lw t0, -20(s0)
    addi t1, t0, 1
    sw t1, -20(s0)
    j L2_for
L4_finfor:
    lw t0, -16(s0)
    mv a0, t0
    j factorial_iterativo_fin
factorial_iterativo_fin:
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
    li t0, 0
    sw t0, -12(s0)
L5_for:
    lw t0, -12(s0)
    li t1, 10
    bgt t0, t1, L7_finfor
    lw t0, -12(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw a0, -12(s0)
    call factorial
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    lw a0, 4(sp)
    li a7, 1
    ecall
    la a0, str_0
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_1
    li a7, 4
    ecall
    addi sp, sp, 8
L6_forpaso:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    j L5_for
L7_finfor:
    li a0, 7
    call factorial
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)
    li a0, 7
    call factorial_iterativo
    mv t0, a0
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    bne t0, t1, L8_sino
    la a0, str_2
    li a7, 4
    ecall
L8_sino:
    li t0, 0
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret
