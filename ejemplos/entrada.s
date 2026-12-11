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
    .byte -62, -65, 67, -61, -77, 109, 111, 32, 116, 101, 32, 108, 108, 97, 109, 97, 115, 63, 32, 0
str_1:
    .asciz "Hola, "
str_2:
    .asciz ". "
str_3:
    .byte -62, -65, 67, 117, -61, -95, 110, 116, 111, 115, 32, 110, -61, -70, 109, 101, 114, 111, 115, 32, 40, 49, 45, 0
str_4:
    .asciz ")? "
str_5:
    .byte 67, 97, 110, 116, 105, 100, 97, 100, 32, 105, 110, 118, -61, -95, 108, 105, 100, 97, 46, 0
str_6:
    .byte 78, -61, -70, 109, 101, 114, 111, 32, 0
str_7:
    .asciz ": "
str_8:
    .asciz "mayor que"
str_9:
    .asciz "hasta"
str_10:
    .asciz "El mayor es "
str_11:
    .asciz " ("
str_12:
    .asciz " "
str_13:
    .asciz ")\n"
str_14:
    .asciz "Escribe una letra: "
str_15:
    .byte 109, 105, 110, -61, -70, 115, 99, 117, 108, 97, 0
str_16:
    .byte 110, 111, 32, 109, 105, 110, -61, -70, 115, 99, 117, 108, 97, 0
str_17:
    .asciz "Letra '"
str_18:
    .byte 39, 32, 61, 32, 99, -61, -77, 100, 105, 103, 111, 32, 0
str_19:
    .asciz ", "
str_20:
    .asciz "\n"

    .text
    .globl _start
    .globl main
# Punto de entrada: llama a main y termina con su valor de retorno
_start:
    call main
    li a7, 93                      # Exit2: código de salida en a0
    ecall


# ------------------------------------------------------------------
# int maximo(int a, int b)      [marco: 16 bytes]
# ------------------------------------------------------------------
maximo:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s0, 8(sp)
    addi s0, sp, 16
    sw a0, -12(s0)
    sw a1, -16(s0)
    lw t0, -12(s0)
    lw t1, -16(s0)
    ble t0, t1, L1_sino
    lw t0, -12(s0)
    j L2_fincond
L1_sino:
    lw t0, -16(s0)
L2_fincond:
    mv a0, t0
    j maximo_fin
maximo_fin:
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
    la a0, str_0
    li a7, 4
    ecall
    addi t0, s0, -24
    addi sp, sp, -4
    sw t0, 0(sp)
    lw a0, 0(sp)
    li a1, 16
    call __scanf_str
    blez a1, L4_scanffalla
    li t0, 1
    j L3_finscanf
L4_scanffalla:
    mv t0, a1
L3_finscanf:
    addi sp, sp, 4
    la a0, str_1
    li a7, 4
    ecall
    addi a0, s0, -24
    li a7, 4
    ecall
    la a0, str_2
    li a7, 4
    ecall
    la a0, str_3
    li a7, 4
    ecall
    li a0, 5
    li a7, 1
    ecall
    la a0, str_4
    li a7, 4
    ecall
    addi t0, s0, -56
    addi sp, sp, -4
    sw t0, 0(sp)
    call __scanf_int
    blez a1, L8_scanffalla
    lw t1, 0(sp)
    sw a0, 0(t1)
    li t0, 1
    j L7_finscanf
L8_scanffalla:
    mv t0, a1
L7_finscanf:
    addi sp, sp, 4
    li t1, 1
    bne t0, t1, L6_ok
    lw t0, -56(s0)
    li t1, 1
    blt t0, t1, L6_ok
    lw t0, -56(s0)
    li t1, 5
    ble t0, t1, L5_sino
L6_ok:
    la t0, str_5
    mv a0, t0
    li a7, 4
    ecall
    li a0, 10
    li a7, 11
    ecall
    li t0, 1
    mv a0, t0
    j main_fin
L5_sino:
    li t0, 0
    sw t0, -52(s0)
L9_for:
    lw t0, -52(s0)
    lw t1, -56(s0)
    bge t0, t1, L11_finfor
    lw t0, -52(s0)
    addi t0, t0, 1
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_6
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_7
    li a7, 4
    ecall
    addi sp, sp, 4
    lw t0, -52(s0)
    slli t0, t0, 2
    addi t1, s0, -48
    add t0, t1, t0
    addi sp, sp, -4
    sw t0, 0(sp)
    call __scanf_int
    blez a1, L13_scanffalla
    lw t1, 0(sp)
    sw a0, 0(t1)
    li t0, 1
    j L12_finscanf
L13_scanffalla:
    mv t0, a1
L12_finscanf:
    addi sp, sp, 4
L10_forpaso:
    lw t0, -52(s0)
    addi t1, t0, 1
    sw t1, -52(s0)
    j L9_for
L11_finfor:
    addi t0, s0, -48
    lw t0, 0(t0)
    sw t0, -60(s0)
    li t0, 1
    sw t0, -52(s0)
L14_for:
    lw t0, -52(s0)
    lw t1, -56(s0)
    bge t0, t1, L16_finfor
    lw t0, -60(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -52(s0)
    slli t0, t0, 2
    addi t1, s0, -48
    add t0, t1, t0
    lw t0, 0(t0)
    mv a1, t0
    lw a0, 0(sp)
    addi sp, sp, 4
    call maximo
    mv t0, a0
    sw t0, -60(s0)
L15_forpaso:
    lw t0, -52(s0)
    addi t1, t0, 1
    sw t1, -52(s0)
    j L14_for
L16_finfor:
    lw t0, -60(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -60(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 5
    li t1, 2
    mul t0, t0, t1
    mv t1, t0
    lw t0, 0(sp)
    addi sp, sp, 4
    ble t0, t1, L17_sino
    la t0, str_8
    j L18_fincond
L17_sino:
    la t0, str_9
L18_fincond:
    addi sp, sp, -4
    sw t0, 0(sp)
    li t0, 5
    li t1, 2
    mul t0, t0, t1
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_10
    li a7, 4
    ecall
    lw a0, 8(sp)
    li a7, 1
    ecall
    la a0, str_11
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 4
    ecall
    la a0, str_12
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 1
    ecall
    la a0, str_13
    li a7, 4
    ecall
    addi sp, sp, 12
L19_while:
    call __getc
    mv t0, a0
    li t1, 10
    beq t0, t1, L20_finwhile
    j L19_while
L20_finwhile:
    la a0, str_14
    li a7, 4
    ecall
    addi t0, s0, -28
    addi sp, sp, -4
    sw t0, 0(sp)
    call __scanf_char
    blez a1, L22_scanffalla
    lw t1, 0(sp)
    slli a0, a0, 24
    srai a0, a0, 24
    sw a0, 0(t1)
    li t0, 1
    j L21_finscanf
L22_scanffalla:
    mv t0, a1
L21_finscanf:
    addi sp, sp, 4
    lw t0, -28(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -28(s0)
    addi sp, sp, -4
    sw t0, 0(sp)
    lw t0, -28(s0)
    li t1, 97
    blt t0, t1, L23_sino
    lw t0, -28(s0)
    li t1, 122
    bgt t0, t1, L23_sino
    la t0, str_15
    j L24_fincond
L23_sino:
    la t0, str_16
L24_fincond:
    addi sp, sp, -4
    sw t0, 0(sp)
    la a0, str_17
    li a7, 4
    ecall
    lw a0, 8(sp)
    li a7, 11
    ecall
    la a0, str_18
    li a7, 4
    ecall
    lw a0, 4(sp)
    li a7, 1
    ecall
    la a0, str_19
    li a7, 4
    ecall
    lw a0, 0(sp)
    li a7, 4
    ecall
    la a0, str_20
    li a7, 4
    ecall
    addi sp, sp, 12
    li t0, 0
    mv a0, t0
    j main_fin
    li a0, 0
main_fin:
    lw ra, 60(sp)
    lw s0, 56(sp)
    addi sp, sp, 64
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

# ------------------------------------------------------------------
# __scanf_char: lee un byte como %c. a0 = byte, a1 = 1 o -1 (fin de la entrada)
# ------------------------------------------------------------------
__scanf_char:
    addi sp, sp, -16
    sw ra, 12(sp)
    call __getc
    li a1, 1
    bgez a0, __scanf_char_ok
    li a1, -1
__scanf_char_ok:
    lw ra, 12(sp)
    addi sp, sp, 16
    ret

# ------------------------------------------------------------------
# __scanf_str: lee una palabra como %s en el arreglo a0 de a1 bytes.
# Devuelve a1 = 1 (leída) o -1 (fin de la entrada).
# ------------------------------------------------------------------
__scanf_str:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    mv s1, a0                     # destino
    addi s2, a1, -1               # espacio libre (deja lugar para el '\0')
__scanf_str_esp:
    call __getc                   # saltar espacios y saltos de línea
    bltz a0, __scanf_str_eof
    call __es_espacio
    bnez t3, __scanf_str_esp
__scanf_str_car:
    blez s2, __scanf_str_dev      # arreglo lleno
    sb a0, 0(s1)
    addi s1, s1, 1
    addi s2, s2, -1
    call __getc
    bltz a0, __scanf_str_fin
    call __es_espacio
    beqz t3, __scanf_str_car
__scanf_str_dev:
    call __ungetc
__scanf_str_fin:
    sb zero, 0(s1)                # terminar la cadena
    li a1, 1
    j __scanf_str_salir
__scanf_str_eof:
    li a1, -1
__scanf_str_salir:
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    addi sp, sp, 16
    ret
