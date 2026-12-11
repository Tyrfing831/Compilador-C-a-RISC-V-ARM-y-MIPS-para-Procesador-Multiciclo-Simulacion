# ==================================================================
#  Código generado por el compilador C -> RISC-V
#  ISA destino: RV32I   |   Entorno: RARS (ecall)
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
    addi sp, sp, -32              # reservar marco
    sw ra, 28(sp)                 # guardar dirección de retorno
    sw s0, 24(sp)                 # guardar s0 del llamador
    addi s0, sp, 32               # s0 = inicio del marco
    sw a0, -12(s0)                # parámetro a
    sw a1, -16(s0)                # parámetro b
    # l.11: while
L1_while:
    lw t0, -16(s0)                # b
    li t1, 0
    beq t0, t1, L2_finwhile
    # l.12: inicializar t
    lw t0, -16(s0)                # b
    sw t0, -20(s0)                # t = t0
    # l.13
    lw t0, -12(s0)                # a
    lw t1, -16(s0)                # b
    mv a0, t0
    mv a1, t1
    call __divmodsi4              # % por software (RV32I sin extensión M)
    mv t0, a1
    sw t0, -16(s0)                # b = t0
    # l.14
    lw t0, -20(s0)                # t
    sw t0, -12(s0)                # a = t0
    j L1_while
L2_finwhile:
    # l.16: return
    lw t0, -12(s0)                # a
    mv a0, t0                     # valor de retorno
    j mcd_fin
mcd_fin:
    lw ra, 28(sp)                 # restaurar dirección de retorno
    lw s0, 24(sp)                 # restaurar s0
    addi sp, sp, 32               # liberar marco
    ret

# ------------------------------------------------------------------
# int es_primo(int n)      [marco: 16 bytes]
# ------------------------------------------------------------------
es_primo:
    addi sp, sp, -16              # reservar marco
    sw ra, 12(sp)                 # guardar dirección de retorno
    sw s0, 8(sp)                  # guardar s0 del llamador
    addi s0, sp, 16               # s0 = inicio del marco
    sw a0, -12(s0)                # parámetro n
    # l.21: if
    lw t0, -12(s0)                # n
    li t1, 2
    bge t0, t1, L3_sino
    # l.21: return
    li t0, 0
    mv a0, t0                     # valor de retorno
    j es_primo_fin
L3_sino:
    # l.22: for
    li t0, 2
    sw t0, -16(s0)                # d = t0
L4_for:
    lw t0, -16(s0)                # d
    lw t1, -16(s0)                # d
    mv a0, t0
    mv a1, t1
    call __mulsi3                 # * por software (RV32I sin extensión M)
    mv t0, a0
    lw t1, -12(s0)                # n
    bgt t0, t1, L6_finfor
    # l.23: if
    lw t0, -12(s0)                # n
    lw t1, -16(s0)                # d
    mv a0, t0
    mv a1, t1
    call __divmodsi4              # % por software (RV32I sin extensión M)
    mv t0, a1
    li t1, 0
    bne t0, t1, L7_sino
    # l.23: return
    li t0, 0
    mv a0, t0                     # valor de retorno
    j es_primo_fin
L7_sino:
L5_forpaso:
    lw t0, -16(s0)                # d
    addi t1, t0, 1
    sw t1, -16(s0)                # d = t1
    j L4_for
L6_finfor:
    # l.24: return
    li t0, 1
    mv a0, t0                     # valor de retorno
    j es_primo_fin
es_primo_fin:
    lw ra, 12(sp)                 # restaurar dirección de retorno
    lw s0, 8(sp)                  # restaurar s0
    addi sp, sp, 16               # liberar marco
    ret

# ------------------------------------------------------------------
# int longitud(char[] s)      [marco: 16 bytes]
# ------------------------------------------------------------------
longitud:
    addi sp, sp, -16              # reservar marco
    sw ra, 12(sp)                 # guardar dirección de retorno
    sw s0, 8(sp)                  # guardar s0 del llamador
    addi s0, sp, 16               # s0 = inicio del marco
    sw a0, -12(s0)                # parámetro s
    # l.28: inicializar n
    li t0, 0
    sw t0, -16(s0)                # n = t0
    # l.29: while
L8_while:
    lw t0, -16(s0)                # n
    lw t1, -12(s0)                # &s[0]
    add t0, t1, t0                # &s[i]
    lb t0, 0(t0)                  # s[...]
    li t1, 0
    beq t0, t1, L9_finwhile
    # l.30
    lw t0, -16(s0)                # n
    addi t1, t0, 1
    sw t1, -16(s0)                # n = t1
    j L8_while
L9_finwhile:
    # l.31: return
    lw t0, -16(s0)                # n
    mv a0, t0                     # valor de retorno
    j longitud_fin
longitud_fin:
    lw ra, 12(sp)                 # restaurar dirección de retorno
    lw s0, 8(sp)                  # restaurar s0
    addi sp, sp, 16               # liberar marco
    ret

# ------------------------------------------------------------------
# void mayusculas_a_minusculas(char[] s)      [marco: 16 bytes]
# ------------------------------------------------------------------
mayusculas_a_minusculas:
    addi sp, sp, -16              # reservar marco
    sw ra, 12(sp)                 # guardar dirección de retorno
    sw s0, 8(sp)                  # guardar s0 del llamador
    addi s0, sp, 16               # s0 = inicio del marco
    sw a0, -12(s0)                # parámetro s
    # l.36: for
    li t0, 0
    sw t0, -16(s0)                # i = t0
L10_for:
    lw t0, -16(s0)                # i
    lw t1, -12(s0)                # &s[0]
    add t0, t1, t0                # &s[i]
    lb t0, 0(t0)                  # s[...]
    beqz t0, L12_finfor
    # l.37: if
    lw t0, -16(s0)                # i
    lw t1, -12(s0)                # &s[0]
    add t0, t1, t0                # &s[i]
    lb t0, 0(t0)                  # s[...]
    li t1, 65
    blt t0, t1, L13_sino
    lw t0, -16(s0)                # i
    lw t1, -12(s0)                # &s[0]
    add t0, t1, t0                # &s[i]
    lb t0, 0(t0)                  # s[...]
    li t1, 90
    bgt t0, t1, L13_sino
    # l.38
    lw t0, -16(s0)                # i
    lw t1, -12(s0)                # &s[0]
    add t0, t1, t0                # &s[i]
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 97
    addi t0, t0, -65
    lw t1, 0(sp)                  # pop t1
    addi sp, sp, 4
    lb t2, 0(t1)
    add t0, t2, t0
    slli t0, t0, 24               # convertir a char
    srai t0, t0, 24
    sb t0, 0(t1)                  # s[...] = t0
L13_sino:
L11_forpaso:
    lw t0, -16(s0)                # i
    addi t1, t0, 1
    sw t1, -16(s0)                # i = t1
    j L10_for
L12_finfor:
mayusculas_a_minusculas_fin:
    lw ra, 12(sp)                 # restaurar dirección de retorno
    lw s0, 8(sp)                  # restaurar s0
    addi sp, sp, 16               # liberar marco
    ret

# ------------------------------------------------------------------
# int main()      [marco: 64 bytes]
# ------------------------------------------------------------------
main:
    addi sp, sp, -64              # reservar marco
    sw ra, 60(sp)                 # guardar dirección de retorno
    sw s0, 56(sp)                 # guardar s0 del llamador
    addi s0, sp, 64               # s0 = inicio del marco
    # l.42: inicializar suma
    li t0, 0
    sw t0, -16(s0)                # suma = t0
    # l.44: inicializar letra
    li t0, 65
    slli t0, t0, 24               # convertir a char
    srai t0, t0, 24
    sw t0, -52(s0)                # letra = t0
    # l.47
    # evaluar los argumentos de printf antes de imprimir
    li t0, 2
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 3
    li t1, 4
    mv a0, t0
    mv a1, t1
    call __mulsi3                 # * por software (RV32I sin extensión M)
    mv t0, a0
    mv t1, t0
    lw t0, 0(sp)                  # pop t0
    addi sp, sp, 4
    add t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_0
    li a7, 4                      # ecall: imprimir '2 + 3 * 4 = '
    ecall
    lw a0, 0(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 4                # descartar argumentos de printf
    # l.48
    # evaluar los argumentos de printf antes de imprimir
    li t0, 2
    addi t0, t0, 3
    li t1, 4
    mv a0, t0
    mv a1, t1
    call __mulsi3                 # * por software (RV32I sin extensión M)
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_2
    li a7, 4                      # ecall: imprimir '(2 + 3) * 4 = '
    ecall
    lw a0, 0(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 4                # descartar argumentos de printf
    # l.49
    # evaluar los argumentos de printf antes de imprimir
    li t0, 17
    neg t0, t0
    li t1, 5
    mv a0, t0
    mv a1, t1
    call __divmodsi4              # / por software (RV32I sin extensión M)
    mv t0, a0
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 17
    neg t0, t0
    li t1, 5
    mv a0, t0
    mv a1, t1
    call __divmodsi4              # % por software (RV32I sin extensión M)
    mv t0, a1
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_3
    li a7, 4                      # ecall: imprimir '-17 / 5 = '
    ecall
    lw a0, 4(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_4
    li a7, 4                      # ecall: imprimir ', -17 % 5 = '
    ecall
    lw a0, 0(sp)                  # argumento 2 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 8                # descartar argumentos de printf
    # l.52
    # evaluar los argumentos de printf antes de imprimir
    li t0, 240
    ori t0, t0, 15
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 6
    andi t0, t0, 3
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 6
    xori t0, t0, 3
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_5
    li a7, 4                      # ecall: imprimir '0xF0 | 0x0F = '
    ecall
    lw a0, 8(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_6
    li a7, 4                      # ecall: imprimir ', 6 & 3 = '
    ecall
    lw a0, 4(sp)                  # argumento 2 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_7
    li a7, 4                      # ecall: imprimir ', 6 ^ 3 = '
    ecall
    lw a0, 0(sp)                  # argumento 3 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 12               # descartar argumentos de printf
    # l.53
    # evaluar los argumentos de printf antes de imprimir
    li t0, 1
    slli t0, t0, 10
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 64
    neg t0, t0
    srai t0, t0, 2
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    li t0, 0
    not t0, t0
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_8
    li a7, 4                      # ecall: imprimir '1 << 10 = '
    ecall
    lw a0, 8(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_9
    li a7, 4                      # ecall: imprimir ', -64 >> 2 = '
    ecall
    lw a0, 4(sp)                  # argumento 2 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_10
    li a7, 4                      # ecall: imprimir ', ~0 = '
    ecall
    lw a0, 0(sp)                  # argumento 3 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 12               # descartar argumentos de printf
    # l.56: for
    li t0, 0
    sw t0, -12(s0)                # i = t0
L14_for:
    lw t0, -12(s0)                # i
    li t1, 8
    bge t0, t1, L16_finfor
    # l.57
    lw t0, -12(s0)                # i
    slli t0, t0, 2                # índice * 4
    addi t1, s0, -48              # &cuadrados[0]
    add t0, t1, t0                # &cuadrados[i]
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    lw t0, -12(s0)                # i
    lw t1, -12(s0)                # i
    mv a0, t0
    mv a1, t1
    call __mulsi3                 # * por software (RV32I sin extensión M)
    mv t0, a0
    lw t1, 0(sp)                  # pop t1
    addi sp, sp, 4
    sw t0, 0(t1)                  # cuadrados[...] = t0
L15_forpaso:
    lw t0, -12(s0)                # i
    addi t1, t0, 1
    sw t1, -12(s0)                # i = t1
    j L14_for
L16_finfor:
    # l.58: for
    li t0, 0
    sw t0, -12(s0)                # i = t0
L17_for:
    lw t0, -12(s0)                # i
    li t1, 8
    bge t0, t1, L19_finfor
    # l.59: if
    lw t0, -12(s0)                # i
    li t1, 2
    mv a0, t0
    mv a1, t1
    call __divmodsi4              # % por software (RV32I sin extensión M)
    mv t0, a1
    li t1, 1
    bne t0, t1, L20_sino
    j L18_forpaso                 # continue
L20_sino:
    # l.60
    lw t0, -12(s0)                # i
    slli t0, t0, 2                # índice * 4
    addi t1, s0, -48              # &cuadrados[0]
    add t0, t1, t0                # &cuadrados[i]
    lw t0, 0(t0)                  # cuadrados[...]
    mv t1, t0
    lw t0, -16(s0)                # suma
    add t0, t0, t1
    sw t0, -16(s0)                # suma = t0
L18_forpaso:
    lw t0, -12(s0)                # i
    addi t1, t0, 1
    sw t1, -12(s0)                # i = t1
    j L17_for
L19_finfor:
    # l.62
    la a0, str_11
    li a7, 4                      # ecall: imprimir 'Suma de cuadrados pares: '
    ecall
    lw a0, -16(s0)                # suma
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    # l.65
    li t0, 0
    sw t0, -12(s0)                # i = t0
    # l.66: do-while
L21_do:
    # l.67
    la t0, g_contador
    lw t0, 0(t0)                  # contador
    addi t1, t0, 1
    la t6, g_contador
    sw t1, 0(t6)                  # contador = t1
    # l.68: if
    lw t0, -12(s0)                # i
    addi t1, t0, 1
    sw t1, -12(s0)                # i = t1
    mv t0, t1
    li t1, 5
    bne t0, t1, L24_sino
    j L23_findo                   # break
L24_sino:
L22_docond:
    li t0, 1
    bnez t0, L21_do
L23_findo:
    # l.70
    la a0, str_12
    li a7, 4                      # ecall: imprimir 'contador = '
    ecall
    la a0, g_contador
    lw a0, 0(a0)                  # contador
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    # l.73
    # evaluar los argumentos de printf antes de imprimir
    li a0, 84
    li a1, 36
    call mcd
    mv t0, a0                     # resultado de la llamada
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_13
    li a7, 4                      # ecall: imprimir 'mcd(84, 36) = '
    ecall
    lw a0, 0(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 4                # descartar argumentos de printf
    # l.74
    # evaluar los argumentos de printf antes de imprimir
    li a0, 15
    call fibonacci
    mv t0, a0                     # resultado de la llamada
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_14
    li a7, 4                      # ecall: imprimir 'fibonacci(15) = '
    ecall
    lw a0, 0(sp)                  # argumento 1 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    addi sp, sp, 4                # descartar argumentos de printf
    # l.75
    la a0, str_15
    li a7, 4                      # ecall: imprimir 'Primos < 30:'
    ecall
    # l.76: for
    li t0, 0
    sw t0, -12(s0)                # i = t0
L25_for:
    lw t0, -12(s0)                # i
    li t1, 30
    bge t0, t1, L27_finfor
    # l.77: if
    lw a0, -12(s0)                # i
    call es_primo
    mv t0, a0                     # resultado de la llamada
    beqz t0, L28_sino
    # l.77
    la a0, str_16
    li a7, 4                      # ecall: imprimir ' '
    ecall
    lw a0, -12(s0)                # i
    li a7, 1                      # ecall: imprimir %d
    ecall
L28_sino:
L26_forpaso:
    lw t0, -12(s0)                # i
    addi t1, t0, 1
    sw t1, -12(s0)                # i = t1
    j L25_for
L27_finfor:
    # l.78
    li t0, 10
    mv a0, t0
    li a7, 11                     # ecall: imprimir carácter
    ecall
    # l.81
    # evaluar los argumentos de printf antes de imprimir
    la t0, g_mensaje              # &mensaje[0]
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, g_mensaje              # &mensaje[0]
    call longitud
    mv t0, a0                     # resultado de la llamada
    addi sp, sp, -4
    sw t0, 0(sp)                  # push t0
    la a0, str_17
    li a7, 4                      # ecall: imprimir 'mensaje = '
    ecall
    lw a0, 4(sp)                  # argumento 1 de printf
    li a7, 4                      # ecall: imprimir %s
    ecall
    la a0, str_18
    li a7, 4                      # ecall: imprimir ' (longitud '
    ecall
    lw a0, 0(sp)                  # argumento 2 de printf
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_19
    li a7, 4                      # ecall: imprimir ')\n'
    ecall
    addi sp, sp, 8                # descartar argumentos de printf
    # l.82
    la a0, g_mensaje              # &mensaje[0]
    call mayusculas_a_minusculas
    mv t0, a0                     # resultado de la llamada
    # l.83
    la a0, str_20
    li a7, 4                      # ecall: imprimir 'minusculas = '
    ecall
    la a0, g_mensaje              # &mensaje[0]
    li a7, 4                      # ecall: imprimir %s
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    # l.84
    li t0, 2
    mv t1, t0
    lw t0, -52(s0)                # letra
    add t0, t0, t1
    slli t0, t0, 24               # convertir a char
    srai t0, t0, 24
    sw t0, -52(s0)                # letra = t0
    # l.85
    la a0, str_21
    li a7, 4                      # ecall: imprimir 'letra = '
    ecall
    lw a0, -52(s0)                # letra
    li a7, 11                     # ecall: imprimir %c
    ecall
    la a0, str_22
    li a7, 4                      # ecall: imprimir ', codigo = '
    ecall
    lw a0, -52(s0)                # letra
    li a7, 1                      # ecall: imprimir %d
    ecall
    la a0, str_1
    li a7, 4                      # ecall: imprimir '\n'
    ecall
    # l.88: if
    la t0, g_contador
    lw t0, 0(t0)                  # contador
    li t1, 3
    ble t0, t1, L29_sino
    lw t0, -16(s0)                # suma
    li t1, 1000
    bgt t0, t1, L30_ok
    li a0, 4
    call es_primo
    mv t0, a0                     # resultado de la llamada
    bnez t0, L29_sino
L30_ok:
    # l.89
    la a0, str_23
    li a7, 4                      # ecall: imprimir 'Condicion compuesta verdadera\n'
    ecall
L29_sino:
    # l.91: return
    la t0, g_contador
    lw t0, 0(t0)                  # contador
    mv a0, t0                     # valor de retorno
    j main_fin
    li a0, 0                      # main devuelve 0 por defecto
main_fin:
    lw ra, 60(sp)                 # restaurar dirección de retorno
    lw s0, 56(sp)                 # restaurar s0
    addi sp, sp, 64               # liberar marco
    ret

# ------------------------------------------------------------------
# int fibonacci(int n)      [marco: 32 bytes]
# ------------------------------------------------------------------
fibonacci:
    addi sp, sp, -32              # reservar marco
    sw ra, 28(sp)                 # guardar dirección de retorno
    sw s0, 24(sp)                 # guardar s0 del llamador
    addi s0, sp, 32               # s0 = inicio del marco
    sw a0, -12(s0)                # parámetro n
    # l.95: inicializar a
    li t0, 0
    sw t0, -16(s0)                # a = t0
    # l.95: inicializar b
    li t0, 1
    sw t0, -20(s0)                # b = t0
    # l.96: for
    li t0, 0
    sw t0, -24(s0)                # k = t0
L31_for:
    lw t0, -24(s0)                # k
    lw t1, -12(s0)                # n
    bge t0, t1, L33_finfor
    # l.97: inicializar t
    lw t0, -16(s0)                # a
    lw t1, -20(s0)                # b
    add t0, t0, t1
    sw t0, -28(s0)                # t = t0
    # l.98
    lw t0, -20(s0)                # b
    sw t0, -16(s0)                # a = t0
    # l.99
    lw t0, -28(s0)                # t
    sw t0, -20(s0)                # b = t0
L32_forpaso:
    lw t0, -24(s0)                # k
    addi t1, t0, 1
    sw t1, -24(s0)                # k = t1
    j L31_for
L33_finfor:
    # l.101: return
    lw t0, -16(s0)                # a
    mv a0, t0                     # valor de retorno
    j fibonacci_fin
fibonacci_fin:
    lw ra, 28(sp)                 # restaurar dirección de retorno
    lw s0, 24(sp)                 # restaurar s0
    addi sp, sp, 32               # liberar marco
    ret

# ------------------------------------------------------------------
# __mulsi3: a0 = a0 * a1   (suma y desplazamiento; usa t3-t5)
# ------------------------------------------------------------------
__mulsi3:
    mv t3, a0                     # multiplicando
    mv t4, a1                     # multiplicador
    li a0, 0                      # acumulador
__mulsi3_ciclo:
    beqz t4, __mulsi3_fin
    andi t5, t4, 1
    beqz t5, __mulsi3_sig
    add a0, a0, t3
__mulsi3_sig:
    slli t3, t3, 1
    srli t4, t4, 1
    j __mulsi3_ciclo
__mulsi3_fin:
    ret

# ------------------------------------------------------------------
# __divmodsi4: a0 = a0 / a1 , a1 = a0 % a1  (con signo, como en C)
# División con restauración de 32 pasos; usa a2, a3, t3-t5
# ------------------------------------------------------------------
__divmodsi4:
    srai a2, a0, 31               # a2 = -1 si el dividendo es negativo
    srai a3, a1, 31               # a3 = -1 si el divisor es negativo
    xor a0, a0, a2
    sub a0, a0, a2                # a0 = |dividendo|
    xor a1, a1, a3
    sub a1, a1, a3                # a1 = |divisor|
    li t3, 0                      # residuo parcial
    li t4, 32                     # contador de bits
__divmodsi4_ciclo:
    srli t5, a0, 31
    slli t3, t3, 1
    or t3, t3, t5                 # residuo = (residuo << 1) | bit alto
    slli a0, a0, 1
    bltu t3, a1, __divmodsi4_sig
    sub t3, t3, a1
    ori a0, a0, 1                 # bit del cociente = 1
__divmodsi4_sig:
    addi t4, t4, -1
    bnez t4, __divmodsi4_ciclo
    xor t3, t3, a2
    sub t3, t3, a2                # el residuo lleva el signo del dividendo
    xor a3, a3, a2                # cociente negativo si los signos difieren
    xor a0, a0, a3
    sub a0, a0, a3
    mv a1, t3
    ret
