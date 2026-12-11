"use strict";
/* =====================================================================
   TEMA CLARO / OSCURO
   Se carga en <head> para aplicar el tema guardado antes de pintar la
   página (sin parpadeo). Sin elección guardada se sigue al sistema.
   El botón con id "btn-tema" alterna entre claro y oscuro.
   ===================================================================== */
(function () {
  const CLAVE = "ccrv:tema";
  const raiz = document.documentElement;
  const sistemaOscuro = () => window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch {}
  if (guardado === "light" || guardado === "dark") raiz.dataset.theme = guardado;
  const actual = () => raiz.dataset.theme || (sistemaOscuro() ? "dark" : "light");

  function pintarBoton(btn) {
    const oscuro = actual() === "dark";
    btn.textContent = oscuro ? "☀ Modo claro" : "☾ Modo oscuro";
    btn.setAttribute("aria-label", oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
    btn.setAttribute("aria-pressed", String(oscuro));
  }
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("btn-tema");
    if (!btn) return;
    pintarBoton(btn);
    btn.addEventListener("click", () => {
      const nuevo = actual() === "dark" ? "light" : "dark";
      raiz.dataset.theme = nuevo;
      try { localStorage.setItem(CLAVE, nuevo); } catch {}
      pintarBoton(btn);
    });
    // si no hay elección guardada, el texto sigue al cambio de tema del sistema
    if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => pintarBoton(btn));
  });
})();
