/* =========================================================================
   practice.js — Motor de práctica (independiente del DOM).

   Mantiene el estado de una sesión: lista de preguntas a practicar, índice
   actual, estadísticas y marcado de falladas. app.js se encarga de renderizar.
   Expone window.Practice (constructor de sesión).
   ========================================================================= */
(function () {
  "use strict";

  function barajar(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Filtra preguntas por dificultad. "mixto" no filtra.
  function filtrarPorDificultad(preguntas, dificultad) {
    if (!dificultad || dificultad === "mixto") return preguntas;
    return preguntas.filter((q) => (q.dificultad || "mixto") === dificultad);
  }

  function crearSesion(pack, opciones) {
    const o = opciones || {};
    let preguntas = filtrarPorDificultad(pack.preguntas, o.dificultad);

    if (o.soloFalladas) {
      const fall = Store.getFalladasPack(pack.id);
      preguntas = preguntas.filter((q) => fall[q.id]);
    }
    if (o.aleatorio) preguntas = barajar(preguntas);

    const estado = {
      packId: pack.id,
      preguntas,
      indice: 0,
      respondida: false,
      stats: { respondidas: 0, correctas: 0, incorrectas: 0 },
    };

    // Compara selección del usuario (array de índices) contra las correctas
    function esCorrecta(seleccion, q) {
      const a = [...seleccion].sort((x, y) => x - y);
      const b = [...q.respuestasCorrectas].sort((x, y) => x - y);
      return a.length === b.length && a.every((v, i) => v === b[i]);
    }

    return {
      estado,
      get actual() { return estado.preguntas[estado.indice] || null; },
      get total() { return estado.preguntas.length; },
      get progreso() { return `${Math.min(estado.indice + 1, estado.preguntas.length)} / ${estado.preguntas.length}`; },
      get porcentaje() {
        return estado.stats.respondidas
          ? Math.round((estado.stats.correctas / estado.stats.respondidas) * 100)
          : 0;
      },
      get terminada() { return estado.indice >= estado.preguntas.length; },

      responder(seleccion) {
        const q = estado.preguntas[estado.indice];
        if (!q || estado.respondida) return null;
        const ok = esCorrecta(seleccion, q);
        estado.respondida = true;
        estado.stats.respondidas++;
        if (ok) estado.stats.correctas++;
        else estado.stats.incorrectas++;
        // Registrar/limpiar falladas para el modo repaso
        Store.marcarFallada(pack.id, q.id, !ok);
        return { ok, correctas: q.respuestasCorrectas, pregunta: q };
      },

      siguiente() {
        estado.indice++;
        estado.respondida = false;
        return this.actual;
      },
    };
  }

  window.Practice = { crearSesion, filtrarPorDificultad };
})();
