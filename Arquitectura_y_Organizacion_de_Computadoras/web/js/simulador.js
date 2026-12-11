"use strict";
/* =====================================================================
   SIMULADOR RV32IMFD: ejecuta el código máquina (decodifica cada palabra)
   Llamadas al sistema (a7) compatibles con RARS:
     1 imprime entero, 2 float, 3 double, 4 cadena, 8 lee línea (ReadString),
     9 sbrk (heap), 10 termina, 11 imprime carácter, 30 hora (ms),
     34 entero en hexadecimal, 36 entero sin signo, 57 cierra archivo,
     62 lseek, 63 lee, 64 escribe, 93 termina con código, 1024 abre archivo.
   Solo del simulador (RARS no las tiene): 1100 renombra, 1101 borra archivo.
   Los archivos viven en memoria (opciones.archivos: Map nombre → bytes).
   ===================================================================== */
function ejecutar(prog, entrada = "", opciones = {}) {
  if (isaBase(prog.isa) === "mips") return simularMIPS(prog, entrada, opciones);
  if (isaBase(prog.isa) === "arm") return simularARM(prog, entrada, opciones);
  const maxPasos = opciones.maxPasos || 5_000_000;
  const archivos = opciones.archivos || new Map();
  let pendiente = new TextEncoder().encode(entrada);
  const bytesSalida = [];
  const texto = () => new TextDecoder("utf-8").decode(new Uint8Array(bytesSalida));
  const emitir = s => { for (let i = 0; i < s.length; i++) bytesSalida.push(s.charCodeAt(i) & 0xFF); };
  const text = prog.items.map(it => it.word | 0);
  const textBase = prog.textBase ?? TEXT_BASE;
  const dataBase = prog.dataBase ?? DATA_BASE;
  const esMc = esModoCurso(prog.isa);
  const modelo = esMc ? crearModeloCiclos(prog.isa) : null;      // ciclos de reloj según la organización
  const TAM_DATOS = 8 << 20;
  const data = new DataView(new ArrayBuffer(TAM_DATOS));
  if (organizacion(prog.isa) === "multiciclo") {
    text.forEach((w, i) => data.setInt32(i * 4, w, true));
    prog.datos.forEach((b, i) => data.setUint8(dataBase + i, b));
  } else {
    prog.datos.forEach((b, i) => data.setUint8(i, b));
  }
  const STACK_LO = 0x7FF00000, stack = new DataView(new ArrayBuffer(SP_INIT + 16 - STACK_LO));
  let brk = esMc ? 0x10000 : HEAP_BASE;      // procesador del curso: sbrk solo existe en las pruebas con ecall
  const ubic = (a, n) => {
    a >>>= 0;
    if (esMc) {
      if (a + n <= TAM_DATOS) return [data, a];
      throw new Error(`acceso a memoria inválido en 0x${hex8(a)}`);
    }
    if (a >= dataBase && a + n <= dataBase + TAM_DATOS) return [data, a - dataBase];
    if (a >= STACK_LO && a + n <= STACK_LO + stack.byteLength) return [stack, a - STACK_LO];
    throw new Error(`acceso a memoria inválido en 0x${hex8(a)}${a < 0x1000 ? " (¿puntero NULL?)" : ""}`);
  };
  const alin = (a, n, que) => { if ((a >>> 0) % n) throw new Error(`${que} desalineado en 0x${hex8(a)}`); };
  const lw = a => { alin(a, 4, "lw"); const [v, o] = ubic(a, 4); return v.getInt32(o, true); };
  const sw = (a, x) => { alin(a, 4, "sw"); const [v, o] = ubic(a, 4); v.setInt32(o, x, true); };
  const lh = a => { alin(a, 2, "lh"); const [v, o] = ubic(a, 2); return v.getInt16(o, true); };
  const sh = (a, x) => { alin(a, 2, "sh"); const [v, o] = ubic(a, 2); v.setInt16(o, (x << 16) >> 16, true); };
  const lb = a => { const [v, o] = ubic(a, 1); return v.getInt8(o); };
  const sb = (a, x) => { const [v, o] = ubic(a, 1); v.setInt8(o, (x << 24) >> 24); };
  const cadenaEn = a => { const b = []; let c; while ((c = lb(a + b.length)) !== 0) b.push(c & 0xFF); return new TextDecoder().decode(new Uint8Array(b)); };
  const R = new Int32Array(32), F = new Float64Array(32);
  R[2] = SP_INIT; R[3] = GP_INIT;
  const fds = new Map();            // descriptor → {nombre, pos, modo}
  let sigFd = 3;
  const maq = { emitir, bytesSalida, lb, sb, cadenaEn, archivos, fds, pendiente, brk, sigFd, limiteHeap: DATA_BASE + TAM_DATOS };
  const f32 = Math.fround;
  const bits32 = x => { const b = new DataView(new ArrayBuffer(4)); b.setFloat32(0, x, true); return b.getInt32(0, true); };
  const desdeBits32 = x => { const b = new DataView(new ArrayBuffer(4)); b.setInt32(0, x, true); return b.getFloat32(0, true); };
  const signo = x => (x < 0 || Object.is(x, -0)) ? 1 : 0;
  const redondear = (x, rm) => {
    if (rm === 1) return Math.trunc(x);
    if (rm === 2) return Math.floor(x);
    if (rm === 3) return Math.ceil(x);
    if (rm === 4) return x < 0 ? -Math.round(-x) : Math.round(x);
    const f = Math.floor(x), d = x - f;                  // RNE (también para dyn)
    return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1);
  };
  let pc = prog.etiquetas.get("_start") ?? prog.etiquetas.get("main") ?? textBase, pasos = 0;
  const w = (r, v) => { if (r) R[r] = v; };
  const fin = extra => Object.assign({ salida: texto(), pasos, archivos, memoria: data, baseMemoria: esMc ? 0 : dataBase,
    ciclos: modelo ? modelo.resumen() : null }, extra);
  while (true) {
    if (++pasos > maxPasos) return fin({ error: `se detuvo tras ${maxPasos.toLocaleString("es")} instrucciones (¿bucle infinito?)` });
    const idx = (pc - textBase) / 4;
    if (!(idx >= 0 && idx < text.length && Number.isInteger(idx))) return fin({ error: `pc fuera de .text: 0x${hex8(pc)}` });
    const ins = text[idx];
    const opc = ins & 0x7F, rd = (ins >> 7) & 31, f3 = (ins >> 12) & 7, rs1 = (ins >> 15) & 31, rs2 = (ins >> 20) & 31, f7 = ins >>> 25;
    const x = R[rs1], y = R[rs2];
    let npc = pc + 4;
    try {
      switch (opc) {
        case OPCODE.R: {
          let v;
          if (f7 === 1) {
            if (f3 === 0) v = Math.imul(x, y);
            else if (f3 === 1) v = Number((BigInt(x) * BigInt(y)) >> 32n);
            else if (f3 === 3) v = Number((BigInt(x >>> 0) * BigInt(y >>> 0)) >> 32n);
            else if (f3 === 4) v = y === 0 ? -1 : (x === -2147483648 && y === -1 ? x : Math.trunc(x / y));
            else if (f3 === 5) v = y === 0 ? -1 : Math.trunc((x >>> 0) / (y >>> 0));
            else if (f3 === 6) v = y === 0 ? x : (x === -2147483648 && y === -1 ? 0 : x % y);
            else if (f3 === 7) v = y === 0 ? x : (x >>> 0) % (y >>> 0);
            else throw new Error("mulhsu no soportada");
          } else v = [f7 ? x - y : x + y, x << (y & 31), +(x < y), +((x >>> 0) < (y >>> 0)), x ^ y, f7 ? x >> (y & 31) : x >>> (y & 31), x | y, x & y][f3];
          w(rd, v | 0); break;
        }
        case OPCODE.I: {
          const imm = ins >> 20, sh = rs2;
          const v = [x + imm, x << sh, +(x < imm), +((x >>> 0) < (imm >>> 0)), x ^ imm, f7 ? x >> sh : x >>> sh, x | imm, x & imm][f3];
          w(rd, v | 0); break;
        }
        case OPCODE.L: {
          const a = (x + (ins >> 20)) | 0;
          w(rd, [lb, lh, lw, null, a2 => lb(a2) & 0xFF, a2 => lh(a2) & 0xFFFF][f3](a)); break;
        }
        case OPCODE.S: { const a = (x + (((ins >> 25) << 5) | ((ins >> 7) & 31))) | 0; [sb, sh, sw][f3](a, y); break; }
        case OPCODE.FL: {
          const a = (x + (ins >> 20)) | 0;
          if (f3 === 2) { alin(a, 4, "flw"); const [v, o] = ubic(a, 4); F[rd] = v.getFloat32(o, true); }
          else { alin(a, 8, "fld"); const [v, o] = ubic(a, 8); F[rd] = v.getFloat64(o, true); }
          break;
        }
        case OPCODE.FS: {
          const a = (x + (((ins >> 25) << 5) | ((ins >> 7) & 31))) | 0;
          if (f3 === 2) { alin(a, 4, "fsw"); const [v, o] = ubic(a, 4); v.setFloat32(o, F[rs2], true); }
          else { alin(a, 8, "fsd"); const [v, o] = ubic(a, 8); v.setFloat64(o, F[rs2], true); }
          break;
        }
        case OPCODE.FP: {
          const f5 = f7 >> 2, doble = (f7 & 3) === 1, aj = v => doble ? v : f32(v);
          const a = F[rs1], b = F[rs2];
          switch (f5) {
            case 0: F[rd] = aj(a + b); break; case 1: F[rd] = aj(a - b); break;
            case 2: F[rd] = aj(a * b); break; case 3: F[rd] = aj(a / b); break;
            case 0b01011: F[rd] = aj(Math.sqrt(a)); break;
            case 0b00100: { const s = f3 === 0 ? signo(b) : f3 === 1 ? 1 - signo(b) : signo(a) ^ signo(b); F[rd] = s ? -Math.abs(a) : Math.abs(a); break; }
            case 0b00101: F[rd] = f3 === 0 ? Math.min(a, b) : Math.max(a, b); break;
            case 0b01000: F[rd] = aj(a); break;
            case 0b10100: w(rd, f3 === 2 ? +(a === b) : f3 === 1 ? +(a < b) : +(a <= b)); break;
            case 0b11000: {
              const rm = f3 === 7 ? 0 : f3;
              let v = redondear(a, rm);
              if (rs2 === 0) v = isNaN(a) ? 2147483647 : Math.max(-2147483648, Math.min(2147483647, v));
              else v = isNaN(a) ? -1 : Math.max(0, Math.min(4294967295, v)) | 0;
              w(rd, v | 0); break;
            }
            case 0b11010: F[rd] = aj(rs2 === 0 ? x : x >>> 0); break;
            case 0b11100: w(rd, bits32(a)); break;
            case 0b11110: F[rd] = desdeBits32(x); break;
            default: throw new Error(`instrucción flotante desconocida (funct7 ${f7})`);
          }
          break;
        }
        case OPCODE.B: {
          const imm = ((ins >> 31) << 12) | (((ins >> 7) & 1) << 11) | (((ins >> 25) & 0x3F) << 5) | (((ins >> 8) & 0xF) << 1);
          if (f3 === 0 && rs1 === 0 && rs2 === 0 && imm === 0) { if (modelo) modelo.paso(ins, pc, true); return fin({ codigo: R[10] }); }
          const c = [x === y, x !== y, false, false, x < y, x >= y, (x >>> 0) < (y >>> 0), (x >>> 0) >= (y >>> 0)][f3];
          if (c) npc = pc + imm; break;
        }
        case OPCODE.JAL: {
          const imm = ((ins >> 31) << 20) | (((ins >> 12) & 0xFF) << 12) | (((ins >> 20) & 1) << 11) | (((ins >> 21) & 0x3FF) << 1);
          w(rd, pc + 4); npc = pc + imm; break;
        }
        case OPCODE.JALR: { const t = (x + (ins >> 20)) & ~1; w(rd, pc + 4); npc = t >>> 0; break; }
        case OPCODE.LUI: w(rd, ins & 0xFFFFF000); break;
        case OPCODE.AUIPC: w(rd, (pc + (ins & 0xFFFFF000)) | 0); break;
        case OPCODE.SYS: {
          const sis = atenderSistema(maq, R[17], R[10], R[11], R[12], F);
          if (sis.fin) return fin(sis.fin);
          if (sis.r10 !== undefined) w(10, sis.r10);
          if (sis.r11 !== undefined) w(11, sis.r11);
          if (bytesSalida.length > 200000) return fin({ error: "salida demasiado larga" });
          break;
        }
        default: throw new Error(`opcode desconocido 0b${bin(opc, 7)}`);
      }
    } catch (e) {
      const it = prog.items[idx];
      return fin({ error: `${e.message} (instrucción en 0x${hex8(pc)}: ${it.texto}, desde «${it.fuente}»)` });
    }
    if (modelo) modelo.paso(ins, pc, npc !== pc + 4);
    pc = npc >>> 0;
  }
}

/* Llamadas al sistema compartidas por RISC-V, MIPS y ARM (en el procesador del curso solo las usan
   las pruebas automáticas). m = estado de la máquina; devuelve {fin} o los valores para a0/a1. */
function atenderSistema(m, a7, a0, a1, a2, F) {
  const r = {};
  const f32 = Math.fround;
          switch (a7) {
            case 1: m.emitir(String(a0)); break;
            case 2: m.emitir(String(f32(F[10]))); break;
            case 3: m.emitir(String(F[10])); break;
            case 4: { let ad = a0, c; while ((c = m.lb(ad)) !== 0) { m.bytesSalida.push(c & 0xFF); ad++; } break; }
            case 8: {                                     // ReadString: una línea, como fgets
              if (!m.pendiente.length) return { fin: { esperaEntrada: true } };
              const max = a1 - 1;
              let f = m.pendiente.indexOf(10); f = f < 0 ? m.pendiente.length : f + 1;
              const linea = m.pendiente.slice(0, Math.min(f, max));
              m.pendiente = m.pendiente.slice(linea.length);
              linea.forEach((b, k) => m.sb(a0 + k, b)); m.sb(a0 + linea.length, 0);
              m.bytesSalida.push(...linea);                 // eco, como en una terminal
              break;
            }
            case 9: { const viejo = m.brk; m.brk = (m.brk + a0 + 7) & ~7; if (m.brk >= m.limiteHeap) throw new Error("el heap se llenó (sbrk)"); r.r10 = (viejo); break; }
            case 10: return { fin: { codigo: 0 } };
            case 11: m.bytesSalida.push(a0 & 0xFF); break;
            case 30: { const ms = BigInt(Date.now()); r.r10 = (Number(BigInt.asIntN(32, ms))); r.r11 = (Number(BigInt.asIntN(32, ms >> 32n))); break; }
            case 34: m.emitir("0x" + hex8(a0)); break;
            case 36: m.emitir(String(a0 >>> 0)); break;
            case 93: return { fin: { codigo: a0 } };
            case 1024: {                                  // abrir archivo: a1 = 0 leer, 1 escribir, 9 agregar
              const nombre = m.cadenaEn(a0);
              if (a1 === 0 && !m.archivos.has(nombre)) { r.r10 = (-1); break; }
              if (a1 === 1) m.archivos.set(nombre, new Uint8Array(0));
              if (a1 === 9 && !m.archivos.has(nombre)) m.archivos.set(nombre, new Uint8Array(0));
              if (![0, 1, 9].includes(a1)) { r.r10 = (-1); break; }
              const fd = m.sigFd++;
              m.fds.set(fd, { nombre, pos: a1 === 9 ? m.archivos.get(nombre).length : 0, modo: a1 });
              r.r10 = (fd); break;
            }
            case 57: m.fds.delete(a0); r.r10 = (0); break;
            case 63: {                                    // leer a2 bytes del descriptor a0 a la dirección a1
              const d = m.fds.get(a0);
              if (!d || d.modo !== 0) { r.r10 = (-1); break; }
              const cont = m.archivos.get(d.nombre) || new Uint8Array(0);
              const n = Math.max(0, Math.min(a2, cont.length - d.pos));
              for (let k = 0; k < n; k++) m.sb(a1 + k, cont[d.pos + k]);
              d.pos += n; r.r10 = (n); break;
            }
            case 64: {                                    // escribir a2 bytes desde a1 en el descriptor a0
              const bytes = []; for (let k = 0; k < a2; k++) bytes.push(m.lb(a1 + k) & 0xFF);
              if (a0 === 1 || a0 === 2) { m.bytesSalida.push(...bytes); r.r10 = (a2); break; }
              const d = m.fds.get(a0);
              if (!d || d.modo === 0) { r.r10 = (-1); break; }
              const cont = m.archivos.get(d.nombre) || new Uint8Array(0);
              const nuevo = new Uint8Array(Math.max(cont.length, d.pos + bytes.length));
              nuevo.set(cont); nuevo.set(bytes, d.pos);
              m.archivos.set(d.nombre, nuevo); d.pos += bytes.length; r.r10 = (a2); break;
            }
            case 62: {                                    // lseek: a1 desplazamiento, a2 = 0 inicio, 1 actual, 2 final
              const d = m.fds.get(a0);
              if (!d) { r.r10 = (-1); break; }
              const largo = (m.archivos.get(d.nombre) || []).length;
              const p = [0, d.pos, largo][a2] + a1;
              if (p < 0) { r.r10 = (-1); break; }
              d.pos = p; r.r10 = (p); break;
            }
            case 1100: {                                  // renombrar (solo simulador)
              const viejo = m.cadenaEn(a0), nuevo = m.cadenaEn(a1);
              if (!m.archivos.has(viejo)) { r.r10 = (-1); break; }
              m.archivos.set(nuevo, m.archivos.get(viejo)); m.archivos.delete(viejo); r.r10 = (0); break;
            }
            case 1101: r.r10 = (m.archivos.delete(m.cadenaEn(a0)) ? 0 : -1); break;    // borrar (solo simulador)
            default: throw new Error(`ecall ${a7} no soportada`);
          }
  return r;
}

/* Máquina del procesador del curso para MIPS y ARM: memoria (separada en monociclo, única en
   multiciclo), entrada/salida de las pruebas, archivos y modelo de ciclos. */
function crearMaquina(prog, entrada = "", opciones = {}) {
  const TAM_DATOS = 8 << 20;
  const data = new DataView(new ArrayBuffer(TAM_DATOS));
  const text = prog.items.map(it => it.word | 0);
  if (organizacion(prog.isa) === "multiciclo") {
    text.forEach((w, i) => data.setInt32(i * 4, w, true));
    prog.datos.forEach((b, i) => data.setUint8(prog.dataBase + i, b));
  } else prog.datos.forEach((b, i) => data.setUint8(i, b));
  const ubic = (a, n) => {
    a >>>= 0;
    if (a + n <= TAM_DATOS) return a;
    throw new Error(`acceso a memoria inválido en 0x${hex8(a)}`);
  };
  const alin = (a, n, que) => { if ((a >>> 0) % n) throw new Error(`${que} desalineado en 0x${hex8(a)}`); };
  const bytesSalida = [];
  const m = {
    text, data, pasos: 0, maxPasos: opciones.maxPasos || 5_000_000, modelo: crearModeloCiclos(prog.isa),
    bytesSalida, archivos: opciones.archivos || new Map(), fds: new Map(), sigFd: 3,
    pendiente: new TextEncoder().encode(entrada), brk: 0x10000, limiteHeap: DATA_BASE + TAM_DATOS,
    emitir: s => { for (let i = 0; i < s.length; i++) bytesSalida.push(s.charCodeAt(i) & 0xFF); },
    lw: a => { alin(a, 4, "carga de palabra"); return data.getInt32(ubic(a, 4), true); },
    sw: (a, x) => { alin(a, 4, "guardado de palabra"); data.setInt32(ubic(a, 4), x, true); },
    lh: a => { alin(a, 2, "carga de media palabra"); return data.getInt16(ubic(a, 2), true); },
    lhu: a => { alin(a, 2, "carga de media palabra"); return data.getUint16(ubic(a, 2), true); },
    sh: (a, x) => { alin(a, 2, "guardado de media palabra"); data.setInt16(ubic(a, 2), (x << 16) >> 16, true); },
    lb: a => data.getInt8(ubic(a, 1)),
    lbu: a => data.getUint8(ubic(a, 1)),
    sb: (a, x) => data.setInt8(ubic(a, 1), (x << 24) >> 24),
  };
  m.cadenaEn = a => { const b = []; let c; while ((c = m.lb(a + b.length)) !== 0) b.push(c & 0xFF); return new TextDecoder().decode(new Uint8Array(b)); };
  m.sistema = (a7, a0, a1, a2) => atenderSistema(m, a7, a0, a1, a2, null);
  m.fin = extra => Object.assign({ salida: new TextDecoder("utf-8").decode(new Uint8Array(bytesSalida)), pasos: m.pasos,
    archivos: m.archivos, memoria: data, baseMemoria: 0, ciclos: m.modelo.resumen() }, extra);
  m.errorEn = (e, pc) => {
    const it = prog.items[pc >>> 2];
    return m.fin({ error: `${e.message} (instrucción en 0x${hex8(pc)}: ${it ? it.texto : "?"}${it ? `, desde «${it.fuente}»` : ""})` });
  };
  return m;
}
