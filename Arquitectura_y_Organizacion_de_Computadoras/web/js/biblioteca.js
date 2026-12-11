"use strict";
/* =====================================================================
   BIBLIOTECA EN ENSAMBLADOR (runtime)
   Funciones de C (string.h, ctype.h, stdlib.h, stdio.h...) escritas en
   RISC-V. Solo se agregan al programa las que se usan (y sus dependencias).
   Todas usan solo instrucciones RV32I (sin mul/div), así sirven en cualquier ISA;
   siguen la convención estándar: argumentos en a0.., resultado en a0.
   La E/S usa las llamadas al sistema de RARS:
     a7=8 ReadString, 9 Sbrk, 30 Time, 64 Write, 93 Exit.
   ===================================================================== */
const TAM_BUFER_ENTRADA = 256;
const RUNTIME = {};
const SEP_RT = "# " + "-".repeat(66);
function rutina(nombre, deps, descripcion, codigo, datos = []) {
  const lineas = codigo.replace(/^\n/, "").split("\n").map(l => l.replace(/\s+$/, ""));
  RUNTIME[nombre] = { deps, texto: [SEP_RT, ...descripcion.split("\n").map(d => "# " + d), SEP_RT, ...lineas], datos };
}

/* ---------------- aritmética por software (RV32I) ---------------- */
rutina("__mulsi3", [], "__mulsi3: a0 = a0 * a1   (suma y desplazamiento; usa t3-t5)", `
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
    ret`);
rutina("__udivmodsi4", [], "__udivmodsi4: a0 = a0 / a1 , a1 = a0 % a1  (sin signo)\nDivisión con restauración de 32 pasos; usa t3-t5", `
__udivmodsi4:
    li t3, 0                      # residuo parcial
    li t4, 32                     # contador de bits
__udivmodsi4_ciclo:
    srli t5, a0, 31
    slli t3, t3, 1
    or t3, t3, t5                 # residuo = (residuo << 1) | bit alto
    slli a0, a0, 1
    bltu t3, a1, __udivmodsi4_sig
    sub t3, t3, a1
    ori a0, a0, 1                 # bit del cociente = 1
__udivmodsi4_sig:
    addi t4, t4, -1
    bnez t4, __udivmodsi4_ciclo
    mv a1, t3
    ret`);
rutina("__divmodsi4", ["__udivmodsi4"], "__divmodsi4: a0 = a0 / a1 , a1 = a0 % a1  (con signo, como en C); usa a2, a3", `
__divmodsi4:
    addi sp, sp, -16
    sw ra, 12(sp)
    srai a2, a0, 31               # a2 = -1 si el dividendo es negativo
    srai a3, a1, 31               # a3 = -1 si el divisor es negativo
    xor a0, a0, a2
    sub a0, a0, a2                # a0 = |dividendo|
    xor a1, a1, a3
    sub a1, a1, a3                # a1 = |divisor|
    sw a2, 8(sp)
    sw a3, 4(sp)
    call __udivmodsi4
    lw a2, 8(sp)
    lw a3, 4(sp)
    xor a1, a1, a2
    sub a1, a1, a2                # el residuo lleva el signo del dividendo
    xor a3, a3, a2                # cociente negativo si los signos difieren
    xor a0, a0, a3
    sub a0, a0, a3
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);

/* ---------------- salida con formato ---------------- */
rutina("__emitir", [], "__emitir: escribe a1 bytes desde a0 en la salida actual (ecall Write)", `
__emitir:
    blez a1, __emitir_fin
    mv a2, a1
    mv a1, a0
    la t3, __fd_salida
    lw a0, 0(t3)                  # descriptor: 1 = pantalla
    li a7, 64                     # ecall Write
    ecall
__emitir_fin:
    ret`, ["    .align 2", "__fd_salida:                      # a dónde escribe printf (1 = pantalla)", "    .word 1"]);
rutina("__emitir_car", ["__emitir"], "__emitir_car: escribe el carácter a0", `
__emitir_car:
    addi sp, sp, -16
    sw ra, 12(sp)
    sb a0, 0(sp)
    mv a0, sp
    li a1, 1
    call __emitir
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("__emitir_rep", ["__emitir_car"], "__emitir_rep: escribe a1 veces el carácter a0 (relleno de printf)", `
__emitir_rep:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    mv s1, a0
    mv s2, a1
__emitir_rep_ciclo:
    blez s2, __emitir_rep_fin
    mv a0, s1
    call __emitir_car
    addi s2, s2, -1
    j __emitir_rep_ciclo
__emitir_rep_fin:
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    addi sp, sp, 16
    ret`);
rutina("__printf_int", ["__udivmodsi4", "__emitir", "__emitir_car", "__emitir_rep"],
  "__printf_int: imprime el entero a0 con formato\na1 = ancho, a2 = banderas (1 '-', 2 '0', 4 '+', 8 ' ', 16 sin signo, 32 mayúsculas, 64 '#'),\na3 = base (8, 10 o 16), a4 = precisión (-1 = ninguna)", `
__printf_int:
    addi sp, sp, -80
    sw ra, 76(sp)
    sw s1, 72(sp)
    sw s2, 68(sp)
    sw s3, 64(sp)
    sw s4, 60(sp)
    sw s5, 56(sp)
    sw s6, 52(sp)
    sw s7, 48(sp)
    sw s8, 44(sp)
    mv s1, a0                     # magnitud
    mv s4, a1                     # ancho
    mv s5, a2                     # banderas
    mv s6, a3                     # base
    mv s7, a4                     # precisión
    li s2, 0                      # carácter de signo (0 = ninguno)
    andi t0, s5, 16
    bnez t0, __printf_int_conv    # sin signo
    bgez s1, __printf_int_pos
    neg s1, s1
    li s2, 45                     # '-'
    j __printf_int_conv
__printf_int_pos:
    andi t0, s5, 4
    beqz t0, __printf_int_esp
    li s2, 43                     # '+'
    j __printf_int_conv
__printf_int_esp:
    andi t0, s5, 8
    beqz t0, __printf_int_conv
    li s2, 32                     # ' '
__printf_int_conv:
    addi s8, sp, 40               # los dígitos se escriben hacia atrás desde sp+40
    li s3, 0                      # cantidad de dígitos
__printf_int_dig:
    mv a0, s1
    mv a1, s6
    call __udivmodsi4             # a0 = cociente, a1 = dígito
    mv s1, a0
    li t0, 10
    blt a1, t0, __printf_int_num
    addi a1, a1, 87               # 'a' - 10
    andi t0, s5, 32
    beqz t0, __printf_int_guarda
    addi a1, a1, -32              # mayúscula
    j __printf_int_guarda
__printf_int_num:
    addi a1, a1, 48               # '0'
__printf_int_guarda:
    addi s8, s8, -1
    sb a1, 0(s8)
    addi s3, s3, 1
    bnez s1, __printf_int_dig
    # largo total = dígitos + ceros de precisión + signo + prefijo
    sub t1, s7, s3                # ceros por precisión
    bgez t1, __printf_int_p
    li t1, 0
__printf_int_p:
    sw t1, 0(sp)
    add t2, s3, t1
    beqz s2, __printf_int_l1
    addi t2, t2, 1
__printf_int_l1:
    andi t0, s5, 64               # '#': prefijo 0x u 0
    beqz t0, __printf_int_l2
    li t0, 16
    bne s6, t0, __printf_int_l2
    addi t2, t2, 2
__printf_int_l2:
    sub s1, s4, t2                # relleno = ancho - largo
    andi t0, s5, 1
    bnez t0, __printf_int_signo   # alineado a la izquierda: relleno al final
    andi t0, s5, 2
    beqz t0, __printf_int_espacios
    bgez s7, __printf_int_espacios  # con precisión, el 0 no aplica
    j __printf_int_signo
__printf_int_espacios:
    li a0, 32
    mv a1, s1
    call __emitir_rep
    li s1, 0
__printf_int_signo:
    beqz s2, __printf_int_pre
    mv a0, s2
    call __emitir_car
__printf_int_pre:
    andi t0, s5, 64
    beqz t0, __printf_int_ceros
    li t0, 16
    bne s6, t0, __printf_int_ceros
    li a0, 48
    call __emitir_car
    li a0, 120                    # 'x'
    andi t0, s5, 32
    beqz t0, __printf_int_x
    li a0, 88                     # 'X'
__printf_int_x:
    call __emitir_car
__printf_int_ceros:
    andi t0, s5, 1
    bnez t0, __printf_int_prec
    andi t0, s5, 2
    beqz t0, __printf_int_prec
    li a0, 48                     # relleno con ceros después del signo
    mv a1, s1
    call __emitir_rep
    li s1, 0
__printf_int_prec:
    li a0, 48
    lw a1, 0(sp)
    call __emitir_rep
    mv a0, s8
    mv a1, s3
    call __emitir
    andi t0, s5, 1
    beqz t0, __printf_int_fin
    li a0, 32
    mv a1, s1
    call __emitir_rep
__printf_int_fin:
    lw ra, 76(sp)
    lw s1, 72(sp)
    lw s2, 68(sp)
    lw s3, 64(sp)
    lw s4, 60(sp)
    lw s5, 56(sp)
    lw s6, 52(sp)
    lw s7, 48(sp)
    lw s8, 44(sp)
    addi sp, sp, 80
    ret`);
rutina("__printf_str", ["strlen", "__emitir", "__emitir_rep"], "__printf_str: imprime la cadena a0 con a1 = ancho, a2 = banderas, a3 = precisión (-1 = toda)", `
__printf_str:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    sw s4, 12(sp)
    mv s1, a0
    mv s3, a1
    mv s4, a2
    mv s2, a3
    call strlen
    bltz s2, __printf_str_largo
    bge s2, a0, __printf_str_largo
    mv a0, s2                     # la precisión recorta la cadena
__printf_str_largo:
    mv s2, a0
    sub s3, s3, s2                # relleno
    andi t0, s4, 1
    bnez t0, __printf_str_texto
    li a0, 32
    mv a1, s3
    call __emitir_rep
    li s3, 0
__printf_str_texto:
    mv a0, s1
    mv a1, s2
    call __emitir
    li a0, 32
    mv a1, s3
    call __emitir_rep
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    lw s4, 12(sp)
    addi sp, sp, 32
    ret`);
rutina("__printf_char", ["__emitir_car", "__emitir_rep"], "__printf_char: imprime el carácter a0 con a1 = ancho, a2 = banderas", `
__printf_char:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    mv s1, a0
    addi s2, a1, -1               # relleno
    andi t0, a2, 1
    bnez t0, __printf_char_c
    li a0, 32
    mv a1, s2
    call __emitir_rep
    li s2, 0
__printf_char_c:
    mv a0, s1
    call __emitir_car
    li a0, 32
    mv a1, s2
    call __emitir_rep
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    addi sp, sp, 16
    ret`);

/* ---------------- entrada estándar (scanf, getchar) ---------------- */
rutina("__getc", [], "__getc: a0 = siguiente byte de la entrada, o -1 si se acabó.\nSi el búfer está vacío, lee una línea nueva con ReadString (incluye el '\\n').", `
__getc:
    la t3, __entrada_pos
    lw t4, 0(t3)                  # posición actual
    la t5, __entrada_buf
    add t6, t5, t4
    lbu a0, 0(t6)
    bnez a0, __getc_ok
    mv a0, t5                     # búfer agotado: leer otra línea
    li a1, ${TAM_BUFER_ENTRADA}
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
    ret`, ["    .align 2", "__entrada_pos:                    # siguiente byte por leer en __entrada_buf", "    .word 0",
  "__entrada_buf:                    # búfer de una línea de entrada (ecall ReadString)", `    .space ${TAM_BUFER_ENTRADA}`]);
rutina("__ungetc", ["__getc"], "__ungetc: devuelve a la entrada el último byte leído", `
__ungetc:
    la t3, __entrada_pos
    lw t4, 0(t3)
    addi t4, t4, -1
    sw t4, 0(t3)
    ret`);
rutina("__es_espacio", [], "__es_espacio: t3 = 1 si a0 es ' ', '\\t', '\\n' o '\\r'; si no, t3 = 0", `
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
    ret`);
rutina("__scanf_espacios", ["__getc", "__ungetc", "__es_espacio"], "__scanf_espacios: salta espacios y saltos de línea de la entrada", `
__scanf_espacios:
    addi sp, sp, -16
    sw ra, 12(sp)
__scanf_espacios_ciclo:
    call __getc
    bltz a0, __scanf_espacios_fin
    call __es_espacio
    bnez t3, __scanf_espacios_ciclo
    call __ungetc
__scanf_espacios_fin:
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("__scanf_literal", ["__getc", "__ungetc"], "__scanf_literal: el siguiente byte debe ser a0.\na1 = 1 (coincide), 0 (no coincide; queda en la entrada) o -1 (fin de la entrada)", `
__scanf_literal:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    mv s1, a0
    call __getc
    li a1, -1
    bltz a0, __scanf_literal_fin
    li a1, 1
    beq a0, s1, __scanf_literal_fin
    call __ungetc
    li a1, 0
__scanf_literal_fin:
    lw ra, 12(sp)
    lw s1, 8(sp)
    addi sp, sp, 16
    ret`);
rutina("__scanf_int", ["__getc", "__ungetc", "__es_espacio"], "__scanf_int: lee un entero en la base a0 (10 o 16) como %d / %x.\nDevuelve a0 = valor y a1 = 1 (leído), 0 (no es número) o -1 (fin de la entrada).", `
__scanf_int:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    sw s4, 12(sp)
    mv s4, a0                     # base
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
    addi t3, a0, -48              # '0'..'9'
    li t4, 10
    bltu t3, t4, __scanf_int_ok
    li t4, 16
    bne s4, t4, __scanf_int_fin
    ori t3, a0, 32                # a minúscula
    addi t3, t3, -87              # 'a'..'f' -> 10..15
    li t4, 10
    blt t3, t4, __scanf_int_fin
    li t4, 16
    bge t3, t4, __scanf_int_fin
__scanf_int_ok:
    li t4, 16
    beq s4, t4, __scanf_int_hex
    slli t4, s1, 3
    slli t5, s1, 1
    add s1, t4, t5                # valor * 10 (sin usar mul)
    j __scanf_int_suma
__scanf_int_hex:
    slli s1, s1, 4
__scanf_int_suma:
    add s1, s1, t3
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
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    lw s4, 12(sp)
    addi sp, sp, 32
    ret
__scanf_int_eof:
    li a1, -1
    j __scanf_int_salir`);
rutina("__scanf_char", ["__getc"], "__scanf_char: lee un byte como %c. a0 = byte, a1 = 1 o -1 (fin de la entrada)", `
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
    ret`);
rutina("__scanf_str", ["__getc", "__ungetc", "__es_espacio"], "__scanf_str: lee una palabra como %s en a0; a1 = tamaño máximo (0 = sin límite).\nDevuelve a1 = 1 (leída) o -1 (fin de la entrada).", `
__scanf_str:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    mv s1, a0                     # destino
    addi s2, a1, -1               # espacio libre (deja lugar para el '\\0')
    bnez a1, __scanf_str_esp
    li s2, 0x7fffffff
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
    ret`);

/* ---------------- string.h ---------------- */
rutina("strlen", [], "strlen(s): cantidad de caracteres antes del '\\0'", `
strlen:
    mv t0, a0
strlen_ciclo:
    lbu t1, 0(t0)
    beqz t1, strlen_fin
    addi t0, t0, 1
    j strlen_ciclo
strlen_fin:
    sub a0, t0, a0
    ret`);
rutina("strcpy", [], "strcpy(dest, orig): copia la cadena orig (con su '\\0') en dest", `
strcpy:
    mv t0, a0
strcpy_ciclo:
    lbu t1, 0(a1)
    sb t1, 0(t0)
    addi a1, a1, 1
    addi t0, t0, 1
    bnez t1, strcpy_ciclo
    ret`);
rutina("strncpy", [], "strncpy(dest, orig, n): copia a lo más n bytes; rellena con '\\0'", `
strncpy:
    mv t0, a0
strncpy_ciclo:
    beqz a2, strncpy_fin
    lbu t1, 0(a1)
    sb t1, 0(t0)
    addi t0, t0, 1
    addi a2, a2, -1
    beqz t1, strncpy_ciclo        # al terminar orig, sigue escribiendo ceros
    addi a1, a1, 1
    j strncpy_ciclo
strncpy_fin:
    ret`);
rutina("strcat", [], "strcat(dest, orig): agrega orig al final de dest", `
strcat:
    mv t0, a0
strcat_fin_dest:
    lbu t1, 0(t0)
    beqz t1, strcat_copia
    addi t0, t0, 1
    j strcat_fin_dest
strcat_copia:
    lbu t1, 0(a1)
    sb t1, 0(t0)
    addi a1, a1, 1
    addi t0, t0, 1
    bnez t1, strcat_copia
    ret`);
rutina("strncat", [], "strncat(dest, orig, n): agrega a lo más n bytes de orig y un '\\0'", `
strncat:
    mv t0, a0
strncat_fin_dest:
    lbu t1, 0(t0)
    beqz t1, strncat_copia
    addi t0, t0, 1
    j strncat_fin_dest
strncat_copia:
    beqz a2, strncat_cierra
    lbu t1, 0(a1)
    beqz t1, strncat_cierra
    sb t1, 0(t0)
    addi a1, a1, 1
    addi t0, t0, 1
    addi a2, a2, -1
    j strncat_copia
strncat_cierra:
    sb zero, 0(t0)
    ret`);
rutina("strcmp", [], "strcmp(a, b): <0, 0 o >0 según el orden de las cadenas", `
strcmp:
    lbu t0, 0(a0)
    lbu t1, 0(a1)
    bne t0, t1, strcmp_dif
    beqz t0, strcmp_dif
    addi a0, a0, 1
    addi a1, a1, 1
    j strcmp
strcmp_dif:
    sub a0, t0, t1
    ret`);
rutina("strncmp", [], "strncmp(a, b, n): compara a lo más n caracteres", `
strncmp:
    beqz a2, strncmp_igual
    lbu t0, 0(a0)
    lbu t1, 0(a1)
    bne t0, t1, strncmp_dif
    beqz t0, strncmp_igual
    addi a0, a0, 1
    addi a1, a1, 1
    addi a2, a2, -1
    j strncmp
strncmp_igual:
    li a0, 0
    ret
strncmp_dif:
    sub a0, t0, t1
    ret`);
rutina("strchr", [], "strchr(s, c): puntero a la primera aparición de c en s, o NULL", `
strchr:
    andi a1, a1, 255
strchr_ciclo:
    lbu t0, 0(a0)
    beq t0, a1, strchr_fin
    beqz t0, strchr_nulo
    addi a0, a0, 1
    j strchr_ciclo
strchr_nulo:
    li a0, 0
strchr_fin:
    ret`);
rutina("memset", [], "memset(p, c, n): llena n bytes con c", `
memset:
    mv t0, a0
memset_ciclo:
    beqz a2, memset_fin
    sb a1, 0(t0)
    addi t0, t0, 1
    addi a2, a2, -1
    j memset_ciclo
memset_fin:
    ret`);
rutina("memcpy", [], "memcpy(dest, orig, n): copia n bytes", `
memcpy:
    mv t0, a0
memcpy_ciclo:
    beqz a2, memcpy_fin
    lbu t1, 0(a1)
    sb t1, 0(t0)
    addi a1, a1, 1
    addi t0, t0, 1
    addi a2, a2, -1
    j memcpy_ciclo
memcpy_fin:
    ret`);

/* ---------------- ctype.h ---------------- */
const rango = (nombre, desc, rangos) => {
  const lineas = [`${nombre}:`];
  rangos.forEach(([a, b], i) => {
    lineas.push(`    addi t0, a0, -${a}`, `    sltiu t0, t0, ${b - a + 1}`, `    bnez t0, ${nombre}_si`);
  });
  lineas.push("    li a0, 0", "    ret", `${nombre}_si:`, "    li a0, 1", "    ret");
  rutina(nombre, [], desc, "\n" + lineas.join("\n"));
};
rango("isdigit", "isdigit(c): 1 si c es un dígito '0'..'9'", [[48, 57]]);
rango("isupper", "isupper(c): 1 si c es una mayúscula 'A'..'Z'", [[65, 90]]);
rango("islower", "islower(c): 1 si c es una minúscula 'a'..'z'", [[97, 122]]);
rango("isalpha", "isalpha(c): 1 si c es una letra", [[65, 90], [97, 122]]);
rango("isalnum", "isalnum(c): 1 si c es letra o dígito", [[48, 57], [65, 90], [97, 122]]);
rango("isspace", "isspace(c): 1 si c es espacio, tabulador o salto de línea", [[32, 32], [9, 13]]);
rango("ispunct", "ispunct(c): 1 si c es un signo de puntuación", [[33, 47], [58, 64], [91, 96], [123, 126]]);
rutina("toupper", [], "toupper(c): la mayúscula de c (si es minúscula)", `
toupper:
    addi t0, a0, -97
    sltiu t0, t0, 26
    beqz t0, toupper_fin
    addi a0, a0, -32
toupper_fin:
    ret`);
rutina("tolower", [], "tolower(c): la minúscula de c (si es mayúscula)", `
tolower:
    addi t0, a0, -65
    sltiu t0, t0, 26
    beqz t0, tolower_fin
    addi a0, a0, 32
tolower_fin:
    ret`);

/* ---------------- stdlib.h ---------------- */
rutina("abs", [], "abs(x): valor absoluto", `
abs:
    bgez a0, abs_fin
    neg a0, a0
abs_fin:
    ret`);
rutina("atoi", [], "atoi(s): convierte el texto decimal s a int", `
atoi:
    li t0, 0                      # valor
    li t1, 0                      # 1 si es negativo
atoi_esp:
    lbu t2, 0(a0)
    li t3, 32
    beq t2, t3, atoi_sig
    addi t3, t2, -9
    sltiu t3, t3, 5               # \\t \\n \\v \\f \\r
    beqz t3, atoi_signo
atoi_sig:
    addi a0, a0, 1
    j atoi_esp
atoi_signo:
    li t3, 45
    bne t2, t3, atoi_mas
    li t1, 1
    addi a0, a0, 1
    j atoi_dig
atoi_mas:
    li t3, 43
    bne t2, t3, atoi_dig
    addi a0, a0, 1
atoi_dig:
    lbu t2, 0(a0)
    addi t2, t2, -48
    sltiu t3, t2, 10
    beqz t3, atoi_fin
    slli t3, t0, 3
    slli t4, t0, 1
    add t0, t3, t4                # valor * 10
    add t0, t0, t2
    addi a0, a0, 1
    j atoi_dig
atoi_fin:
    mv a0, t0
    beqz t1, atoi_ret
    neg a0, a0
atoi_ret:
    ret`);
rutina("malloc", [], "malloc(n): reserva n bytes en el heap con la llamada Sbrk (a7 = 9).\nGuarda el tamaño 8 bytes antes del bloque (lo usa realloc). Bloques alineados a 8.", `
malloc:
    mv t4, a0                     # tamaño pedido
    addi a0, a0, 15
    andi a0, a0, -8               # cabecera de 8 + datos, múltiplo de 8
    li a7, 9                      # ecall Sbrk
    ecall
    sw t4, 0(a0)
    addi a0, a0, 8
    ret`);
rutina("free", [], "free(p): este heap simple no reutiliza memoria; free no hace nada", `
free:
    ret`);
rutina("calloc", ["malloc", "memset", "__mulsi3"], "calloc(n, tam): reserva n*tam bytes en cero", `
calloc:
    addi sp, sp, -16
    sw ra, 12(sp)
    call __mulsi3
    sw a0, 8(sp)
    call malloc
    lw a2, 8(sp)
    li a1, 0
    call memset
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("realloc", ["malloc", "memcpy"], "realloc(p, n): nuevo bloque de n bytes con el contenido de p", `
realloc:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    mv s1, a0
    mv s2, a1
    mv a0, a1
    call malloc
    beqz s1, realloc_fin          # realloc(NULL, n) = malloc(n)
    lw a2, -8(s1)                 # tamaño anterior
    bleu a2, s2, realloc_copia
    mv a2, s2
realloc_copia:
    mv a1, s1
    call memcpy
realloc_fin:
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    addi sp, sp, 16
    ret`);
rutina("rand", [], "rand(): número pseudoaleatorio de 0 a RAND_MAX (xorshift de 32 bits)", `
rand:
    la t0, __semilla
    lw t1, 0(t0)
    slli t2, t1, 13
    xor t1, t1, t2
    srli t2, t1, 17
    xor t1, t1, t2
    slli t2, t1, 5
    xor t1, t1, t2
    sw t1, 0(t0)
    srli a0, t1, 1                # 0 .. 2^31 - 1
    ret`, ["    .align 2", "__semilla:                        # estado de rand()", "    .word 2463534242"]);
rutina("srand", ["rand"], "srand(s): fija la semilla de rand()", `
srand:
    bnez a0, srand_ok
    li a0, 1                      # xorshift necesita una semilla distinta de 0
srand_ok:
    la t0, __semilla
    sw a0, 0(t0)
    ret`);
rutina("time", ["__mulsi3", "__udivmodsi4"], "time(p): segundos desde 1970 (ecall Time da milisegundos en a1:a0)", `
time:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    mv s3, a0                     # puntero destino (o NULL)
    li a7, 30                     # ecall Time
    ecall
    mv s1, a1                     # milisegundos, parte alta
    li a1, 1000
    call __udivmodsi4             # parte baja / 1000
    mv s2, a0
    sw a1, 8(sp)                  # resto
    mv a0, s1
    li a1, 296                    # 2^32 = 4294967 * 1000 + 296
    call __mulsi3
    lw t0, 8(sp)
    add a0, a0, t0
    li a1, 1000
    call __udivmodsi4
    add s2, s2, a0
    mv a0, s1
    li a1, 4294967
    call __mulsi3
    add a0, a0, s2
    beqz s3, time_fin
    sw a0, 0(s3)
time_fin:
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    addi sp, sp, 32
    ret`);
rutina("clock", [], "clock(): milisegundos (CLOCKS_PER_SEC = 1000) según el reloj del sistema", `
clock:
    li a7, 30                     # ecall Time
    ecall
    ret`);
rutina("exit", [], "exit(codigo): termina el programa (ecall Exit2)", `
exit:
    li a7, 93
    ecall`);

/* ---------------- punto flotante (requieren RV32IMFD) ---------------- */
const POT10 = (r, reg) => `    li ${reg}, 1
${r}_pot:
    blez t2, ${r}_pot_fin
    slli t4, ${reg}, 3
    slli t5, ${reg}, 1
    add ${reg}, t4, t5             # * 10
    addi t2, t2, -1
    j ${r}_pot
${r}_pot_fin:`;
rutina("__utoa_dec", ["__udivmodsi4"], "__utoa_dec: escribe en a1 los dígitos decimales de a0 (sin signo); a0 = fin", `
__utoa_dec:
    addi sp, sp, -48
    sw ra, 44(sp)
    sw s1, 40(sp)
    sw s2, 36(sp)
    mv s1, a1                     # destino
    li s2, 0                      # dígitos en la pila (sp+0..)
__utoa_dec_ciclo:
    li a1, 10
    call __udivmodsi4
    add t0, sp, s2
    addi a1, a1, 48
    sb a1, 0(t0)
    addi s2, s2, 1
    bnez a0, __utoa_dec_ciclo
__utoa_dec_copia:
    addi s2, s2, -1
    add t0, sp, s2
    lbu t1, 0(t0)
    sb t1, 0(s1)
    addi s1, s1, 1
    bnez s2, __utoa_dec_copia
    mv a0, s1
    lw ra, 44(sp)
    lw s1, 40(sp)
    lw s2, 36(sp)
    addi sp, sp, 48
    ret`);
rutina("__dfijo", ["__utoa_dec", "__udivmodsi4"], "__dfijo: escribe ft0 (>= 0) con a0 decimales (0..9) en a1; a2 = banderas (64 '#'); a0 = fin", `
__dfijo:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    sw s4, 12(sp)
    mv s1, a0                     # decimales
    mv s2, a1                     # destino
    mv s4, a2                     # banderas
    mv t2, s1
${POT10("__dfijo", "t1")}
    mv s3, t1                     # 10^decimales
    bnez s1, __dfijo_trunc
    fcvt.wu.d a0, ft0, rne        # sin decimales: redondeo al par más cercano
    j __dfijo_entero
__dfijo_trunc:
    fcvt.wu.d a0, ft0, rtz        # parte entera
    fcvt.d.wu ft1, a0
    fsub.d ft1, ft0, ft1          # parte fraccionaria
    fcvt.d.wu ft2, s3
    fmul.d ft1, ft1, ft2
    fcvt.wu.d t0, ft1, rne        # fracción * 10^decimales, redondeada
    bltu t0, s3, __dfijo_ok
    sub t0, t0, s3
    addi a0, a0, 1                # acarreo hacia la parte entera
__dfijo_ok:
    sw t0, 8(sp)
__dfijo_entero:
    mv a1, s2
    call __utoa_dec
    mv s2, a0
    bnez s1, __dfijo_punto
    andi t0, s4, 64
    beqz t0, __dfijo_fin
__dfijo_punto:
    li t0, 46                     # '.'
    sb t0, 0(s2)
    addi s2, s2, 1
    beqz s1, __dfijo_fin
    lw a0, 8(sp)
    add s2, s2, s1                # fin de la fracción
    mv s3, s2
__dfijo_frac:
    li a1, 10
    call __udivmodsi4
    addi s3, s3, -1
    addi a1, a1, 48
    sb a1, 0(s3)
    addi s1, s1, -1
    bnez s1, __dfijo_frac
__dfijo_fin:
    mv a0, s2
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    lw s4, 12(sp)
    addi sp, sp, 32
    ret`);
rutina("__dnorm", [], "__dnorm: ft0 (>= 0) = mantisa * 10^exp con mantisa en [1, 10); a0 = decimales\nde la mantisa al entrar (0..8) y exponente al salir. Considera el redondeo (9.99 -> 1.0e1).", `
__dnorm:
    mv t3, a0                     # decimales
    li a0, 0
    fcvt.d.w ft4, zero
    feq.d t0, ft0, ft4
    bnez t0, __dnorm_fin          # 0.0 tiene exponente 0
    li t0, 10
    fcvt.d.w ft5, t0              # 10.0
    li t0, 1
    fcvt.d.w ft6, t0              # 1.0
__dnorm_baja:
    fle.d t0, ft5, ft0
    beqz t0, __dnorm_sube
    fdiv.d ft0, ft0, ft5
    addi a0, a0, 1
    j __dnorm_baja
__dnorm_sube:
    flt.d t0, ft0, ft6
    beqz t0, __dnorm_red
    fmul.d ft0, ft0, ft5
    addi a0, a0, -1
    j __dnorm_sube
__dnorm_red:
    mv t2, t3
${POT10("__dnorm", "t1")}
    fcvt.d.wu ft7, t1
    fmul.d ft7, ft0, ft7
    fcvt.wu.d t2, ft7, rne        # mantisa redondeada * 10^decimales
    slli t4, t1, 3
    slli t5, t1, 1
    add t4, t4, t5                # 10^(decimales+1)
    bltu t2, t4, __dnorm_fin
    fdiv.d ft0, ft0, ft5          # al redondear llegó a 10: 1.0 y exponente + 1
    addi a0, a0, 1
__dnorm_fin:
    ret`);
rutina("__printf_double", ["__dfijo", "__dnorm", "__utoa_dec", "__emitir", "__emitir_car", "__emitir_rep"],
  "__printf_double: imprime fa0 como %f, %e o %g\na1 = ancho, a2 = banderas (1 '-', 2 '0', 4 '+', 8 ' ', 32 mayúsculas, 64 '#'),\na3 = estilo (0 %f, 1 %e, 2 %g), a4 = precisión (-1 = 6)", `
__printf_double:
    addi sp, sp, -112
    sw ra, 108(sp)
    sw s1, 104(sp)
    sw s2, 100(sp)
    sw s3, 96(sp)
    sw s4, 92(sp)
    sw s5, 88(sp)
    sw s6, 84(sp)
    sw s7, 80(sp)
    sw s8, 76(sp)
    mv s1, a1                     # ancho
    mv s2, a2                     # banderas
    mv s3, a3                     # estilo
    mv s4, a4                     # precisión
    bgez s4, __printf_double_p
    li s4, 6
__printf_double_p:
    li t0, 9
    ble s4, t0, __printf_double_s
    li s4, 9
__printf_double_s:
    fsd fa0, 64(sp)
    lw t0, 68(sp)                 # palabra alta: bit de signo
    li s5, 0
    bgez t0, __printf_double_mas
    li s5, 45                     # '-'
    j __printf_double_abs
__printf_double_mas:
    andi t1, s2, 4
    beqz t1, __printf_double_esp
    li s5, 43                     # '+'
    j __printf_double_abs
__printf_double_esp:
    andi t1, s2, 8
    beqz t1, __printf_double_abs
    li s5, 32
__printf_double_abs:
    fabs.d ft0, fa0
    mv s6, sp                     # puntero de escritura en el búfer
    feq.d t0, ft0, ft0
    bnez t0, __printf_double_inf
    li t0, 110                    # "nan"
    sb t0, 0(s6)
    li t1, 97
    sb t1, 1(s6)
    sb t0, 2(s6)
    addi s6, s6, 3
    andi s2, s2, -3
    j __printf_double_relleno
__printf_double_inf:
    li t0, 1
    fcvt.d.w ft1, t0
    fcvt.d.w ft2, zero
    fdiv.d ft1, ft1, ft2          # infinito
    feq.d t0, ft0, ft1
    beqz t0, __printf_double_num
    li t0, 105                    # "inf"
    sb t0, 0(s6)
    li t0, 110
    sb t0, 1(s6)
    li t0, 102
    sb t0, 2(s6)
    addi s6, s6, 3
    andi s2, s2, -3
    j __printf_double_relleno
__printf_double_num:
    li t0, 1
    beq s3, t0, __printf_double_e
    li t0, 2
    beq s3, t0, __printf_double_g
    mv a0, s4                     # %f
    mv a1, s6
    mv a2, s2
    call __dfijo
    mv s6, a0
    j __printf_double_relleno
__printf_double_e:
    mv a0, s4
    li t0, 8
    ble a0, t0, __printf_double_e2
    li a0, 8
__printf_double_e2:
    call __dnorm
    mv s7, a0                     # exponente
    mv a0, s4
    mv a1, s6
    mv a2, s2
    call __dfijo
    mv s6, a0
__printf_double_exp:
    li t0, 101                    # 'e'
    andi t1, s2, 32
    beqz t1, __printf_double_exp1
    li t0, 69                     # 'E'
__printf_double_exp1:
    sb t0, 0(s6)
    li t0, 43
    bgez s7, __printf_double_exp2
    li t0, 45
    neg s7, s7
__printf_double_exp2:
    sb t0, 1(s6)
    addi s6, s6, 2
    li t0, 10
    bge s7, t0, __printf_double_exp3
    li t0, 48                     # al menos dos cifras
    sb t0, 0(s6)
    addi s6, s6, 1
__printf_double_exp3:
    mv a0, s7
    mv a1, s6
    call __utoa_dec
    mv s6, a0
    j __printf_double_relleno
__printf_double_g:
    mv s8, s4                     # P = precisión (0 cuenta como 1)
    bnez s8, __printf_double_g1
    li s8, 1
__printf_double_g1:
    fmv.d ft8, ft0
    addi a0, s8, -1
    li t0, 8
    ble a0, t0, __printf_double_g2
    li a0, 8
__printf_double_g2:
    call __dnorm
    mv s7, a0                     # X = exponente
    li t0, -4
    blt s7, t0, __printf_double_ge
    bge s7, s8, __printf_double_ge
    fmv.d ft0, ft8                # estilo %f con P-1-X decimales
    sub a0, s8, s7
    addi a0, a0, -1
    mv a1, s6
    mv a2, s2
    call __dfijo
    mv s6, a0
    andi t0, s2, 64
    bnez t0, __printf_double_relleno
    mv a0, sp
    mv a1, s6
    call __quitar_ceros
    mv s6, a0
    j __printf_double_relleno
__printf_double_ge:
    addi a0, s8, -1               # estilo %e con P-1 decimales
    mv a1, s6
    mv a2, s2
    call __dfijo
    mv s6, a0
    andi t0, s2, 64
    bnez t0, __printf_double_exp
    mv a0, sp
    mv a1, s6
    call __quitar_ceros
    mv s6, a0
    j __printf_double_exp
__printf_double_relleno:
    sub s7, s6, sp                # largo del número
    beqz s5, __printf_double_r1
    addi s7, s7, 1
__printf_double_r1:
    sub s8, s1, s7                # relleno
    andi t0, s2, 1
    bnez t0, __printf_double_izq
    andi t0, s2, 2
    bnez t0, __printf_double_ceros
    li a0, 32
    mv a1, s8
    call __emitir_rep
    beqz s5, __printf_double_c1
    mv a0, s5
    call __emitir_car
__printf_double_c1:
    mv a0, sp
    sub a1, s6, sp
    call __emitir
    j __printf_double_fin
__printf_double_ceros:
    beqz s5, __printf_double_c2
    mv a0, s5
    call __emitir_car
__printf_double_c2:
    li a0, 48
    mv a1, s8
    call __emitir_rep
    mv a0, sp
    sub a1, s6, sp
    call __emitir
    j __printf_double_fin
__printf_double_izq:
    beqz s5, __printf_double_c3
    mv a0, s5
    call __emitir_car
__printf_double_c3:
    mv a0, sp
    sub a1, s6, sp
    call __emitir
    li a0, 32
    mv a1, s8
    call __emitir_rep
__printf_double_fin:
    lw ra, 108(sp)
    lw s1, 104(sp)
    lw s2, 100(sp)
    lw s3, 96(sp)
    lw s4, 92(sp)
    lw s5, 88(sp)
    lw s6, 84(sp)
    lw s7, 80(sp)
    lw s8, 76(sp)
    addi sp, sp, 112
    ret`);
RUNTIME.__printf_double.deps.push("__quitar_ceros");
rutina("__quitar_ceros", [], "__quitar_ceros: quita los ceros finales (y el punto) del número en [a0, a1) si tiene punto; a0 = nuevo fin", `
__quitar_ceros:
    mv t0, a0
__quitar_ceros_busca:
    beq t0, a1, __quitar_ceros_no
    lbu t1, 0(t0)
    li t2, 46
    beq t1, t2, __quitar_ceros_si
    addi t0, t0, 1
    j __quitar_ceros_busca
__quitar_ceros_si:
    lbu t1, -1(a1)
    li t2, 48
    bne t1, t2, __quitar_ceros_punto
    addi a1, a1, -1
    j __quitar_ceros_si
__quitar_ceros_punto:
    li t2, 46
    bne t1, t2, __quitar_ceros_no
    addi a1, a1, -1
__quitar_ceros_no:
    mv a0, a1
    ret`);
rutina("__scanf_double", ["__getc", "__ungetc", "__es_espacio"], "__scanf_double: lee un número con decimales (y exponente) como %f / %lf.\nDevuelve fa0 = valor y a1 = 1 (leído), 0 (no es número) o -1 (fin de la entrada).", `
__scanf_double:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    sw s4, 12(sp)
__scanf_double_esp:
    call __getc
    bltz a0, __scanf_double_eof
    call __es_espacio
    bnez t3, __scanf_double_esp
    li s1, 0                      # 1 si es negativo
    li s2, 0                      # dígitos leídos
    li t0, 45
    bne a0, t0, __scanf_double_mas
    li s1, 1
    call __getc
    j __scanf_double_ent0
__scanf_double_mas:
    li t0, 43
    bne a0, t0, __scanf_double_ent0
    call __getc
__scanf_double_ent0:
    fcvt.d.w ft8, zero            # valor
    li t0, 10
    fcvt.d.w ft9, t0              # 10.0
__scanf_double_ent:
    addi t0, a0, -48
    sltiu t1, t0, 10
    beqz t1, __scanf_double_punto
    fmul.d ft8, ft8, ft9
    fcvt.d.w ft11, t0
    fadd.d ft8, ft8, ft11
    addi s2, s2, 1
    call __getc
    j __scanf_double_ent
__scanf_double_punto:
    li t0, 46
    bne a0, t0, __scanf_double_fin_num
    li t0, 1
    fcvt.d.w ft10, t0             # peso del siguiente decimal
    call __getc
__scanf_double_frac:
    addi t0, a0, -48
    sltiu t1, t0, 10
    beqz t1, __scanf_double_fin_num
    fdiv.d ft10, ft10, ft9
    fcvt.d.w ft11, t0
    fmul.d ft11, ft11, ft10
    fadd.d ft8, ft8, ft11
    addi s2, s2, 1
    call __getc
    j __scanf_double_frac
__scanf_double_fin_num:
    bnez s2, __scanf_double_e
    bltz a0, __scanf_double_nada
    call __ungetc
__scanf_double_nada:
    li a1, 0
    j __scanf_double_salir
__scanf_double_e:
    ori t0, a0, 32
    li t1, 101                    # 'e' o 'E'
    bne t0, t1, __scanf_double_listo
    call __getc
    li s4, 0                      # signo del exponente
    li t0, 45
    bne a0, t0, __scanf_double_e1
    li s4, 1
    call __getc
    j __scanf_double_e2
__scanf_double_e1:
    li t0, 43
    bne a0, t0, __scanf_double_e2
    call __getc
__scanf_double_e2:
    li s3, 0                      # exponente
__scanf_double_e3:
    addi t0, a0, -48
    sltiu t1, t0, 10
    beqz t1, __scanf_double_aplica
    slli t1, s3, 3
    slli t2, s3, 1
    add s3, t1, t2
    add s3, s3, t0
    call __getc
    j __scanf_double_e3
__scanf_double_aplica:
    beqz s3, __scanf_double_listo
    beqz s4, __scanf_double_mul
    fdiv.d ft8, ft8, ft9
    j __scanf_double_sig
__scanf_double_mul:
    fmul.d ft8, ft8, ft9
__scanf_double_sig:
    addi s3, s3, -1
    j __scanf_double_aplica
__scanf_double_listo:
    bltz a0, __scanf_double_signo
    call __ungetc
__scanf_double_signo:
    beqz s1, __scanf_double_ok
    fneg.d ft8, ft8
__scanf_double_ok:
    fmv.d fa0, ft8
    li a1, 1
__scanf_double_salir:
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    lw s4, 12(sp)
    addi sp, sp, 32
    ret
__scanf_double_eof:
    li a1, -1
    j __scanf_double_salir`);

/* math.h */
rutina("sqrt", [], "sqrt(x): raíz cuadrada (instrucción fsqrt.d)", `
sqrt:
    fsqrt.d fa0, fa0
    ret`);
rutina("fabs", [], "fabs(x): valor absoluto", `
fabs:
    fabs.d fa0, fa0
    ret`);
const redondeo = (nombre, rm, desc) => rutina(nombre, [], desc, `
${nombre}:
    fabs.d ft0, fa0
    li t0, -2147483648
    fcvt.d.wu ft1, t0             # 2^31: a partir de ahí todo double ya es entero
    fle.d t1, ft1, ft0
    bnez t1, ${nombre}_fin
    fcvt.w.d t0, fa0, ${rm}
    fcvt.d.w ft0, t0
    fsgnj.d fa0, ft0, fa0         # conserva el signo (por ejemplo -0.0)
${nombre}_fin:
    ret`);
redondeo("floor", "rdn", "floor(x): mayor entero <= x");
redondeo("ceil", "rup", "ceil(x): menor entero >= x");
redondeo("round", "rmm", "round(x): entero más cercano (los .5 se alejan del cero)");
redondeo("trunc", "rtz", "trunc(x): quita la parte fraccionaria");
rutina("exp", [], "exp(x): e^x = 2^k * e^r con |r| <= ln2/2 y serie de Taylor", `
exp:
    addi sp, sp, -16
    la t0, __ctes_math
    fld ft1, 0(t0)                # ln 2
    fdiv.d ft2, fa0, ft1
    fcvt.w.d t1, ft2, rne         # k = round(x / ln2)
    li t2, 1000
    bgt t1, t2, exp_inf
    li t2, -1000
    blt t1, t2, exp_cero
    fcvt.d.w ft2, t1
    fmul.d ft2, ft2, ft1
    fsub.d ft2, fa0, ft2          # r = x - k*ln2
    li t2, 1
    fcvt.d.w ft3, t2              # suma = 1
    fcvt.d.w ft4, t2              # término = 1
    li t3, 1                      # n
exp_serie:
    fmul.d ft4, ft4, ft2
    fcvt.d.w ft5, t3
    fdiv.d ft4, ft4, ft5          # término *= r / n
    fadd.d ft3, ft3, ft4
    addi t3, t3, 1
    li t4, 22
    blt t3, t4, exp_serie
    addi t1, t1, 1023             # 2^k armando el exponente del double
    slli t1, t1, 20
    sw t1, 4(sp)
    sw zero, 0(sp)
    fld ft5, 0(sp)
    fmul.d fa0, ft3, ft5
    addi sp, sp, 16
    ret
exp_inf:
    li t0, 1
    fcvt.d.w ft1, t0
    fcvt.d.w ft2, zero
    fdiv.d fa0, ft1, ft2
    addi sp, sp, 16
    ret
exp_cero:
    fcvt.d.w fa0, zero
    addi sp, sp, 16
    ret`, ["    .align 3", "__ctes_math:                      # ln 2 y 1/ln 10", "    .double 0.6931471805599453, 0.4342944819032518"]);
rutina("log", [], "log(x): logaritmo natural. x = m * 2^k con m en [1, 2):\nln x = k*ln2 + 2*(z + z^3/3 + z^5/5 + ...), z = (m-1)/(m+1)", `
log:
    addi sp, sp, -16
    fcvt.d.w ft0, zero
    fle.d t0, fa0, ft0
    bnez t0, log_no_positivo
    fsd fa0, 0(sp)
    lw t1, 4(sp)                  # palabra alta: exponente en los bits 30..20
    srli t2, t1, 20
    andi t2, t2, 2047
    addi t2, t2, -1023            # k
    li t3, 0x000FFFFF
    and t1, t1, t3
    li t3, 0x3FF00000
    or t1, t1, t3                 # m en [1, 2)
    sw t1, 4(sp)
    fld ft1, 0(sp)
    li t0, 1
    fcvt.d.w ft2, t0
    fsub.d ft3, ft1, ft2
    fadd.d ft4, ft1, ft2
    fdiv.d ft3, ft3, ft4          # z
    fmul.d ft4, ft3, ft3          # z^2
    fmv.d ft5, ft3                # potencia
    fmv.d ft6, ft3                # suma
    li t3, 3
log_serie:
    fmul.d ft5, ft5, ft4
    fcvt.d.w ft7, t3
    fdiv.d ft7, ft5, ft7
    fadd.d ft6, ft6, ft7
    addi t3, t3, 2
    li t4, 41
    blt t3, t4, log_serie
    fadd.d ft6, ft6, ft6          # 2 * suma
    la t0, __ctes_math
    fld ft7, 0(t0)
    fcvt.d.w ft1, t2
    fmul.d ft1, ft1, ft7
    fadd.d fa0, ft1, ft6
    addi sp, sp, 16
    ret
log_no_positivo:
    feq.d t0, fa0, ft0
    li t1, -1
    bnez t0, log_menos_inf
    fdiv.d fa0, ft0, ft0          # log de negativo: nan
    addi sp, sp, 16
    ret
log_menos_inf:
    fcvt.d.w ft1, t1
    fdiv.d fa0, ft1, ft0          # log(0) = -inf
    addi sp, sp, 16
    ret`);
RUNTIME.log.deps = ["exp"];   // las constantes (__ctes_math) vienen con exp
rutina("log10", ["log"], "log10(x) = ln x / ln 10", `
log10:
    addi sp, sp, -16
    sw ra, 12(sp)
    call log
    la t0, __ctes_math
    fld ft1, 8(t0)
    fmul.d fa0, fa0, ft1
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("pow", ["exp", "log"], "pow(x, y): si y es entero, multiplicaciones sucesivas (exacto);\nsi no, exp(y * log(x))", `
pow:
    addi sp, sp, -32
    sw ra, 28(sp)
    fabs.d ft0, fa1
    li t0, -2147483648
    fcvt.d.wu ft1, t0
    flt.d t1, ft0, ft1
    beqz t1, pow_general          # |y| >= 2^31
    fcvt.w.d t1, fa1, rtz
    fcvt.d.w ft2, t1
    feq.d t2, ft2, fa1
    beqz t2, pow_general          # y no es entero
    li t0, 1
    fcvt.d.w ft3, t0              # resultado
    fmv.d ft4, fa0                # base
    mv t2, t1
    bgez t2, pow_bits
    neg t2, t2
pow_bits:
    beqz t2, pow_signo
    andi t3, t2, 1
    beqz t3, pow_cuadrado
    fmul.d ft3, ft3, ft4
pow_cuadrado:
    fmul.d ft4, ft4, ft4
    srli t2, t2, 1
    j pow_bits
pow_signo:
    bgez t1, pow_ok
    li t0, 1
    fcvt.d.w ft4, t0
    fdiv.d ft3, ft4, ft3          # exponente negativo: 1 / resultado
pow_ok:
    fmv.d fa0, ft3
    j pow_fin
pow_general:
    fsd fa1, 16(sp)
    call log
    fld ft0, 16(sp)
    fmul.d fa0, fa0, ft0
    call exp
pow_fin:
    lw ra, 28(sp)
    addi sp, sp, 32
    ret`);

/* ---------------- archivos (stdio.h) ----------------
   Un FILE * es el descriptor de archivo que devuelve la llamada Open de RARS
   (0 = stdin, 1 = stdout, 2 = stderr). stdin se lee con el mismo búfer de scanf. */
rutina("fopen", [], "fopen(nombre, modo): abre con la llamada Open (a7 = 1024); NULL si falla.\nmodo 'r' = leer, 'w' = escribir (crea o vacía), 'a' = agregar al final", `
fopen:
    lbu t0, 0(a1)
    li a1, 0                      # 'r'
    li t1, 119                    # 'w'
    bne t0, t1, fopen_a
    li a1, 1
fopen_a:
    li t1, 97                     # 'a'
    bne t0, t1, fopen_abre
    li a1, 9
fopen_abre:
    li a7, 1024                   # ecall Open
    ecall
    bgez a0, fopen_fin
    li a0, 0                      # error: NULL
fopen_fin:
    ret`);
rutina("fclose", ["__eof"], "fclose(f): cierra el archivo (a7 = 57)", `
fclose:
    li a7, 57
    ecall
    li a0, 0
    ret`);
rutina("__eof", [], "__eof_tabla: marca de fin de archivo por descriptor (para feof)", `
__eof:
    ret`, ["    .align 2", "__eof_tabla:                      # 1 si el descriptor llegó al final", "    .space 128"]);
rutina("fputc", [], "fputc(c, f): escribe un carácter (a7 = 64)", `
fputc:
    addi sp, sp, -16
    sb a0, 0(sp)
    sw a0, 4(sp)
    mv a0, a1
    mv a1, sp
    li a2, 1
    li a7, 64
    ecall
    lw a0, 4(sp)
    addi sp, sp, 16
    ret`);
rutina("fputs", ["strlen"], "fputs(s, f): escribe la cadena s", `
fputs:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw a0, 8(sp)
    sw a1, 4(sp)
    call strlen
    mv a2, a0
    lw a1, 8(sp)
    lw a0, 4(sp)
    li a7, 64
    ecall
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("fgetc", ["__getc", "__eof"], "fgetc(f): siguiente byte del archivo, o EOF (-1). stdin usa el búfer de entrada", `
fgetc:
    bnez a0, fgetc_archivo
    addi sp, sp, -16
    sw ra, 12(sp)
    call __getc
    lw ra, 12(sp)
    addi sp, sp, 16
    ret
fgetc_archivo:
    addi sp, sp, -16
    sw a0, 4(sp)
    mv a1, sp
    li a2, 1
    li a7, 63                     # ecall Read
    ecall
    blez a0, fgetc_eof
    lbu a0, 0(sp)
    addi sp, sp, 16
    ret
fgetc_eof:
    lw t0, 4(sp)
    slli t0, t0, 2
    la t1, __eof_tabla
    add t1, t1, t0
    li t0, 1
    sw t0, 0(t1)
    li a0, -1
    addi sp, sp, 16
    ret`);
rutina("fgets", ["fgetc"], "fgets(buf, n, f): lee una línea (con su '\\n') de a lo más n-1 caracteres; NULL al final", `
fgets:
    addi sp, sp, -32
    sw ra, 28(sp)
    sw s1, 24(sp)
    sw s2, 20(sp)
    sw s3, 16(sp)
    sw s4, 12(sp)
    mv s1, a0                     # búfer
    addi s2, a1, -1               # caracteres que caben
    mv s3, a2                     # archivo
    mv s4, a0                     # posición de escritura
fgets_ciclo:
    blez s2, fgets_fin
    mv a0, s3
    call fgetc
    bltz a0, fgets_eof
    sb a0, 0(s4)
    addi s4, s4, 1
    addi s2, s2, -1
    li t0, 10
    bne a0, t0, fgets_ciclo
    j fgets_fin
fgets_eof:
    bne s4, s1, fgets_fin
    li a0, 0                      # nada leído: NULL
    j fgets_salir
fgets_fin:
    sb zero, 0(s4)
    mv a0, s1
fgets_salir:
    lw ra, 28(sp)
    lw s1, 24(sp)
    lw s2, 20(sp)
    lw s3, 16(sp)
    lw s4, 12(sp)
    addi sp, sp, 32
    ret`);
const bloque = (nombre, ecall, desc) => rutina(nombre, ["__mulsi3", "__udivmodsi4"], desc, `
${nombre}:
    addi sp, sp, -16
    sw ra, 12(sp)
    sw s1, 8(sp)
    sw s2, 4(sp)
    sw a0, 0(sp)
    mv s1, a1                     # tamaño de cada elemento
    mv s2, a3                     # archivo
    mv a0, a1
    mv a1, a2
    call __mulsi3                 # bytes = tamaño * cantidad
    mv a2, a0
    lw a1, 0(sp)
    mv a0, s2
    li a7, ${ecall}
    ecall
    blez a0, ${nombre}_cero
    mv a1, s1
    call __udivmodsi4             # elementos completos
    j ${nombre}_fin
${nombre}_cero:
    li a0, 0
${nombre}_fin:
    lw ra, 12(sp)
    lw s1, 8(sp)
    lw s2, 4(sp)
    addi sp, sp, 16
    ret`);
bloque("fread", 63, "fread(p, tam, n, f): lee n elementos de tam bytes; devuelve cuántos leyó");
bloque("fwrite", 64, "fwrite(p, tam, n, f): escribe n elementos de tam bytes; devuelve cuántos escribió");
rutina("fseek", ["__eof"], "fseek(f, desp, origen): mueve la posición (a7 = 62); 0 si funciona", `
fseek:
    slli t0, a0, 2
    la t1, __eof_tabla
    add t1, t1, t0
    sw zero, 0(t1)
    li a7, 62                     # ecall LSeek
    ecall
    srai a0, a0, 31               # -1 si falló, 0 si no
    ret`);
rutina("ftell", [], "ftell(f): posición actual (lseek con desplazamiento 0 desde la posición actual)", `
ftell:
    li a1, 0
    li a2, 1
    li a7, 62
    ecall
    ret`);
rutina("rewind", ["fseek"], "rewind(f): vuelve al inicio del archivo", `
rewind:
    addi sp, sp, -16
    sw ra, 12(sp)
    li a1, 0
    li a2, 0
    call fseek
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`);
rutina("feof", ["__eof"], "feof(f): 1 si una lectura ya llegó al final del archivo", `
feof:
    slli t0, a0, 2
    la t1, __eof_tabla
    add t1, t1, t0
    lw a0, 0(t1)
    ret`);
rutina("rename", [], "rename(viejo, nuevo): llamada 1100 del simulador (RARS no tiene esta llamada)", `
rename:
    li a7, 1100
    ecall
    ret`);
rutina("remove", [], "remove(nombre): llamada 1101 del simulador (RARS no tiene esta llamada)", `
remove:
    li a7, 1101
    ecall
    ret`);

/* ---------------- time.h: ctime ---------------- */
rutina("ctime", ["__udivmodsi4"], "ctime(&t): texto \"Www Mmm dd hh:mm:ss aaaa\\n\" (hora UTC)\nAlgoritmo de días civiles de H. Hinnant", `
ctime:
    addi sp, sp, -48
    sw ra, 44(sp)
    sw s1, 40(sp)
    sw s2, 36(sp)
    sw s3, 32(sp)
    sw s4, 28(sp)
    sw s5, 24(sp)
    lw a0, 0(a0)                  # segundos desde 1970
    li a1, 86400
    call __udivmodsi4
    mv s1, a0                     # días
    mv s2, a1                     # segundos del día
    addi a0, s1, 4
    li a1, 7
    call __udivmodsi4
    sw a1, 0(sp)                  # día de la semana (0 = domingo)
    li t0, 719468
    add s3, s1, t0                # z
    mv a0, s3
    li a1, 146097
    call __udivmodsi4
    mv s4, a0                     # era
    mv s5, a1                     # doe
    li a1, 1460
    mv a0, s5
    call __udivmodsi4
    sub t1, s5, a0
    sw t1, 4(sp)
    li a1, 36524
    mv a0, s5
    call __udivmodsi4
    lw t1, 4(sp)
    add t1, t1, a0
    sw t1, 4(sp)
    li a1, 146096
    mv a0, s5
    call __udivmodsi4
    lw t1, 4(sp)
    sub a0, t1, a0
    li a1, 365
    call __udivmodsi4
    mv s3, a0                     # yoe
    li a1, 400
    mv a0, s4
    call __mulsi3
    add s4, a0, s3                # y (año, antes de ajustar)
    li a1, 365
    mv a0, s3
    call __mulsi3
    mv t1, a0
    srli t2, s3, 2
    add t1, t1, t2
    li a1, 100
    mv a0, s3
    sw t1, 4(sp)
    call __udivmodsi4
    lw t1, 4(sp)
    sub t1, t1, a0
    sub s5, s5, t1                # doy
    li a1, 5
    mv a0, s5
    call __mulsi3
    addi a0, a0, 2
    li a1, 153
    call __udivmodsi4
    mv s3, a0                     # mp
    li a1, 153
    call __mulsi3
    addi a0, a0, 2
    li a1, 5
    call __udivmodsi4
    sub t1, s5, a0
    addi t1, t1, 1
    sw t1, 8(sp)                  # día del mes
    li t0, 10
    blt s3, t0, ctime_mes1
    addi s3, s3, -9
    j ctime_mes2
ctime_mes1:
    addi s3, s3, 3
ctime_mes2:
    sw s3, 12(sp)                 # mes 1..12
    li t0, 2
    bgt s3, t0, ctime_texto
    addi s4, s4, 1
ctime_texto:
    la s1, __ctime_buf
    la t0, __ctime_dias
    lw t1, 0(sp)
    slli t2, t1, 1
    add t1, t1, t2                # 3 * día
    add t0, t0, t1
    lbu t1, 0(t0)
    sb t1, 0(s1)
    lbu t1, 1(t0)
    sb t1, 1(s1)
    lbu t1, 2(t0)
    sb t1, 2(s1)
    li t1, 32
    sb t1, 3(s1)
    la t0, __ctime_meses
    lw t1, 12(sp)
    addi t1, t1, -1
    slli t2, t1, 1
    add t1, t1, t2
    add t0, t0, t1
    lbu t1, 0(t0)
    sb t1, 4(s1)
    lbu t1, 1(t0)
    sb t1, 5(s1)
    lbu t1, 2(t0)
    sb t1, 6(s1)
    li t1, 32
    sb t1, 7(s1)
    lw a0, 8(sp)                  # día con espacio delante si es < 10
    li a1, 10
    call __udivmodsi4
    li t1, 32
    beqz a0, ctime_d1
    addi t1, a0, 48
ctime_d1:
    sb t1, 8(s1)
    addi a1, a1, 48
    sb a1, 9(s1)
    li t1, 32
    sb t1, 10(s1)
    mv a0, s2                     # hh:mm:ss
    li a1, 3600
    call __udivmodsi4
    mv s3, a1
    addi a1, s1, 11
    call ctime_dos
    li t1, 58
    sb t1, 13(s1)
    mv a0, s3
    li a1, 60
    call __udivmodsi4
    mv s3, a1
    addi a1, s1, 14
    call ctime_dos
    li t1, 58
    sb t1, 16(s1)
    mv a0, s3
    addi a1, s1, 17
    call ctime_dos
    li t1, 32
    sb t1, 19(s1)
    mv a0, s4                     # año de 4 cifras
    li a1, 1000
    call __udivmodsi4
    addi a0, a0, 48
    sb a0, 20(s1)
    mv a0, a1
    li a1, 100
    call __udivmodsi4
    addi a0, a0, 48
    sb a0, 21(s1)
    mv a0, a1
    addi a1, s1, 22
    call ctime_dos
    li t1, 10
    sb t1, 24(s1)
    sb zero, 25(s1)
    mv a0, s1
    lw ra, 44(sp)
    lw s1, 40(sp)
    lw s2, 36(sp)
    lw s3, 32(sp)
    lw s4, 28(sp)
    lw s5, 24(sp)
    addi sp, sp, 48
    ret
ctime_dos:                        # escribe a0 (0..99) con dos cifras en a1
    addi sp, sp, -16
    sw ra, 12(sp)
    sw a1, 8(sp)
    li a1, 10
    call __udivmodsi4
    lw t1, 8(sp)
    addi a0, a0, 48
    sb a0, 0(t1)
    addi a1, a1, 48
    sb a1, 1(t1)
    lw ra, 12(sp)
    addi sp, sp, 16
    ret`, ["__ctime_dias:", '    .ascii "SunMonTueWedThuFriSat"'.replace(".ascii", ".asciz"), "__ctime_meses:", '    .asciz "JanFebMarAprMayJunJulAugSepOctNovDec"',
  "    .align 2", "__ctime_buf:                      # texto que devuelve ctime", "    .space 28"]);
RUNTIME.ctime.deps.push("__mulsi3");

/* Lista ordenada de rutinas necesarias, con dependencias */
function rutinasNecesarias(nombres) {
  const orden = [], vistos = new Set();
  const visitar = n => {
    if (vistos.has(n) || !RUNTIME[n]) return;
    vistos.add(n);
    orden.push(n);
    RUNTIME[n].deps.forEach(visitar);
  };
  [...nombres].sort().forEach(visitar);
  return orden;
}
