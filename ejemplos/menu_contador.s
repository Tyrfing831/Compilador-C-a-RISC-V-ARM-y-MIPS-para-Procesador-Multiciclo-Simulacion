# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32IM   |   Entorno: RARS (ecall)
# ==================================================================

    .data
    .align 2
__entrada_pos:                    # siguiente byte por leer en __entrada_buf
    .word 0
__entrada_buf:                    # búfer de una línea de entrada (ecall ReadString)
    .space 256
str_0:
    .asciz "\n=== MENU DEL CONTADOR ===\n"
str_1:
    .asciz "Valor actual: "
str_2:
    .asciz "\n"
str_3:
    .asciz "1. Incrementar (+1)\n"
str_4:
    .asciz "2. Decrementar (-1)\n"
str_5:
    .asciz "3. Reiniciar a 0\n"
str_6:
    .asciz "4. Salir\n"
str_7:
    .asciz "Elige una opcion: "
str_8:
    .asciz "Entrada invalida. Por favor ingresa un numero.\n"
str_9:
    .asciz "Contador incrementado.\n"
str_10:
    .asciz "Contador decrementado.\n"
str_11:
    .asciz "Contador reiniciado.\n"
str_12:
    .asciz "Saliendo del programa...\n"
str_13:
    .asciz "Opcion no valida. Intenta de nuevo.\n"

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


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
L1_do:
    la a0, str_0
    li a7, 4
    ecall
    la a0, str_1
    li a7, 4
    ecall
    lw a0, -12(s0)
    li a7, 1
    ecall
    la a0, str_2
    li a7, 4
    ecall
    la a0, str_3
    li a7, 4
    ecall
    la a0, str_4
    li a7, 4
    ecall
    la a0, str_5
    li a7, 4
    ecall
    la a0, str_6
    li a7, 4
    ecall
    la a0, str_7
    li a7, 4
    ecall
    addi t0, s0, -16
    addi sp, sp, -4
    sw t0, 0(sp)
    call __scanf_int
    blez a1, L6_scanffalla
    lw t1, 0(sp)
    sw a0, 0(t1)
    li t0, 1
    j L5_finscanf
L6_scanffalla:
    mv t0, a1
L5_finscanf:
    addi sp, sp, 4
    li t1, 1
    beq t0, t1, L4_sino
    la a0, str_8
    li a7, 4
    ecall
L7_while:
    call __getc
    mv t0, a0
    li t1, 10
    beq t0, t1, L8_finwhile
    j L7_while
L8_finwhile:
    j L2_docond
L4_sino:
    lw t0, -16(s0)
    li t1, 1
    beq t0, t1, L10_case
    li t1, 2
    beq t0, t1, L11_case
    li t1, 3
    beq t0, t1, L12_case
    li t1, 4
    beq t0, t1, L13_case
    j L14_default
L10_case:
    lw t0, -12(s0)
    addi t1, t0, 1
    sw t1, -12(s0)
    la a0, str_9
    li a7, 4
    ecall
    j L9_finswitch
L11_case:
    lw t0, -12(s0)
    addi t1, t0, -1
    sw t1, -12(s0)
    la a0, str_10
    li a7, 4
    ecall
    j L9_finswitch
L12_case:
    li t0, 0
    sw t0, -12(s0)
    la a0, str_11
    li a7, 4
    ecall
    j L9_finswitch
L13_case:
    la a0, str_12
    li a7, 4
    ecall
    j L9_finswitch
L14_default:
    la a0, str_13
    li a7, 4
    ecall
L9_finswitch:
L2_docond:
    lw t0, -16(s0)
    li t1, 4
    bne t0, t1, L1_do
L3_findo:
    li t0, 0
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 12(sp)
    lw s0, 8(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# __getc: a0 = siguiente byte de la entrada, o -1 si se acabó.
# Si el búfer está vacío, lee una línea nueva con ReadString (incluye el '\n').
# ------------------------------------------------------------------
__getc:
    la t3, __entrada_pos
    lw t4, 0(t3)                  # posición actual
    la t5, __entrada_buf
    add t6, t5, t4
    lbu a0, 0(t6)
    bnez a0, __getc_ok
    mv a0, t5                     # búfer agotado: leer otra línea
    li a1, 256
    li a7, 8                      # ecall ReadString
    ecall
    li t4, 0
    lbu a0, 0(t5)
    bnez a0, __getc_ok
    li a0, -1                     # fin de la entrada (EOF)
    ret
__getc_ok:
    addi t4, t4, 1
    sw t4, 0(t3)
    ret

# ------------------------------------------------------------------
# __ungetc: devuelve a la entrada el último byte leído
# ------------------------------------------------------------------
__ungetc:
    la t3, __entrada_pos
    lw t4, 0(t3)
    addi t4, t4, -1
    sw t4, 0(t3)
    ret

# ------------------------------------------------------------------
# __es_espacio: t3 = 1 si a0 es ' ', '\t', '\n' o '\r'; si no, t3 = 0
# ------------------------------------------------------------------
__es_espacio:
    li t3, 1
    li t4, 32
    beq a0, t4, __es_espacio_fin
    li t4, 10
    beq a0, t4, __es_espacio_fin
    li t4, 9
    beq a0, t4, __es_espacio_fin
    li t4, 13
    beq a0, t4, __es_espacio_fin
    li t3, 0
__es_espacio_fin:
    ret

# ------------------------------------------------------------------
# __scanf_int: lee un entero decimal como %d.
# Devuelve a0 = valor y a1 = 1 (leído), 0 (no es número) o -1 (fin de la entrada).
# ------------------------------------------------------------------
__scanf_int:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    sw s3, 0(sp)
__scanf_int_esp:
    call __getc                   # saltar espacios y saltos de línea
    bltz a0, __scanf_int_eof
    call __es_espacio
    bnez t3, __scanf_int_esp
    li s1, 0                      # valor acumulado
    li s2, 0                      # 1 si es negativo
    li s3, 0                      # dígitos leídos
    li t3, 45                     # '-'
    bne a0, t3, __scanf_int_mas
    li s2, 1
    call __getc
    j __scanf_int_dig
__scanf_int_mas:
    li t3, 43                     # '+'
    bne a0, t3, __scanf_int_dig
    call __getc
__scanf_int_dig:
    li t3, 48                     # '0'
    blt a0, t3, __scanf_int_fin
    li t3, 57                     # '9'
    bgt a0, t3, __scanf_int_fin
    slli t4, s1, 3
    slli t5, s1, 1
    add s1, t4, t5                # valor * 10 (sin usar mul)
    addi a0, a0, -48
    add s1, s1, a0
    addi s3, s3, 1
    call __getc
    j __scanf_int_dig
__scanf_int_fin:
    bltz a0, __scanf_int_res
    call __ungetc                 # el byte que no es dígito queda en la entrada
__scanf_int_res:
    li a1, 0
    beqz s3, __scanf_int_salir    # sin dígitos: no hubo conversión
    li a1, 1
    mv a0, s1
    beqz s2, __scanf_int_salir
    neg a0, a0
__scanf_int_salir:
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    lw s3, 0(sp)
    addi sp, sp, 16
    ret
__scanf_int_eof:
    li a1, -1
    j __scanf_int_salir
