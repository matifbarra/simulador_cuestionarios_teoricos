/* =========================================================================
   packs.js — Gestión de packs: crear, listar, editar, eliminar, import/export.
   Trabaja sobre window.Store (persistencia) y window.Parser (texto -> JSON).
   Expone window.Packs.
   ========================================================================= */
(function () {
  "use strict";

  const DIFICULTADES = ["facil", "medio", "dificil", "mixto"];
  const TIPOS = ["unica", "multiple", "verdadero_falso"];

  // Quita campos internos (los que empiezan con "_") antes de persistir
  function limpiarPregunta(q) {
    const out = {};
    for (const k in q) if (!k.startsWith("_")) out[k] = q[k];
    return out;
  }

  // ----------------------------------------------------------------------
  // Crear pack desde texto plano
  // ----------------------------------------------------------------------
  function crearDesdeTexto({ nombre, materia, unidad, dificultad, texto }) {
    const preguntas = Parser.parse(texto, { materia, unidad, dificultad })
      .map(limpiarPregunta);
    if (!preguntas.length) throw new Error("No se detectó ninguna pregunta en el texto.");

    const pack = {
      id: Store.nuevoId("pack"),
      nombre: nombre || "Pack sin nombre",
      materia: materia || "",
      unidad: unidad || "",
      dificultad: DIFICULTADES.includes(dificultad) ? dificultad : "mixto",
      fechaCreacion: new Date().toISOString(),
      preguntas,
    };
    Store.savePack(pack);
    return pack;
  }

  // ----------------------------------------------------------------------
  // Validación / normalización de un pack importado
  // ----------------------------------------------------------------------
  function normalizarPack(obj) {
    // Acepta: { ...pack } | { preguntas:[...] } | [ ...preguntas ]
    let preguntas, meta = {};
    if (Array.isArray(obj)) {
      preguntas = obj;
    } else if (obj && Array.isArray(obj.preguntas)) {
      preguntas = obj.preguntas;
      meta = obj;
    } else {
      throw new Error("JSON inválido: se esperaba un pack o un array de preguntas.");
    }

    const normPreguntas = preguntas.map((q, i) => normalizarPregunta(q, i));

    return {
      id: meta.id || Store.nuevoId("pack"),
      nombre: meta.nombre || "Pack importado",
      materia: meta.materia || normPreguntas[0]?.materia || "",
      unidad: meta.unidad || normPreguntas[0]?.unidad || "",
      dificultad: DIFICULTADES.includes(meta.dificultad) ? meta.dificultad : "mixto",
      fechaCreacion: meta.fechaCreacion || new Date().toISOString(),
      preguntas: normPreguntas,
    };
  }

  function normalizarPregunta(q, i) {
    const opciones = Array.isArray(q.opciones) ? q.opciones.map(String) : [];
    let respuestas = Array.isArray(q.respuestasCorrectas)
      ? q.respuestasCorrectas.map(Number).filter((n) => Number.isInteger(n))
      : [];
    let tipo = TIPOS.includes(q.tipo) ? q.tipo : null;
    if (!tipo) tipo = respuestas.length > 1 ? "multiple" : "unica";

    return {
      id: q.id || `q-${String(i + 1).padStart(3, "0")}`,
      materia: q.materia || "",
      unidad: q.unidad || "",
      dificultad: DIFICULTADES.includes(q.dificultad) ? q.dificultad : "mixto",
      tipo,
      pregunta: String(q.pregunta || ""),
      opciones: tipo === "verdadero_falso" && opciones.length !== 2
        ? ["Verdadero", "Falso"] : opciones,
      respuestasCorrectas: respuestas,
      explicacion: q.explicacion || "",
    };
  }

  function importarJSON(texto) {
    let obj;
    try { obj = JSON.parse(texto); }
    catch (e) { throw new Error("El texto no es JSON válido."); }

    // ¿Es un array de packs (exportar todos)?
    if (Array.isArray(obj) && obj.length && obj[0] && obj[0].preguntas) {
      const guardados = obj.map((p) => {
        const np = normalizarPack(p);
        np.id = Store.nuevoId("pack"); // evitar choques de id
        return Store.savePack(np);
      });
      return guardados;
    }
    const pack = normalizarPack(obj);
    pack.id = Store.nuevoId("pack");
    return [Store.savePack(pack)];
  }

  // ----------------------------------------------------------------------
  // Exportar
  // ----------------------------------------------------------------------
  function exportarPack(id) {
    const pack = Store.getPack(id);
    if (!pack) throw new Error("Pack no encontrado.");
    return JSON.stringify(pack, null, 2);
  }
  function exportarTodos() {
    return JSON.stringify(Store.getPacks(), null, 2);
  }

  function descargar(nombreArchivo, contenido) {
    const blob = new Blob([contenido], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.Packs = {
    DIFICULTADES, TIPOS,
    crearDesdeTexto, importarJSON, normalizarPregunta,
    exportarPack, exportarTodos, descargar, limpiarPregunta,
  };
})();
