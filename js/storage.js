/* =========================================================================
   storage.js — Capa de persistencia (localStorage).

   Todo el acceso a localStorage pasa por acá. Si en el futuro querés mover
   los datos a IndexedDB, a un backend o a un archivo, sólo se cambia este
   módulo: el resto de la app usa window.Store.* sin saber dónde se guarda.

   Modelo de datos:
   packs = [
     {
       id, nombre, materia, unidad, dificultad, fechaCreacion,
       preguntas: [ { ...estructura de parser.js... } ]
     }
   ]
   Progreso de falladas (para "modo repaso"):
   falladas = { [packId]: { [preguntaId]: true } }
   ========================================================================= */
(function () {
  "use strict";

  const KEY_PACKS = "sct_packs_v1";
  const KEY_FALLADAS = "sct_falladas_v1";

  function leer(key, def) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : def;
    } catch (e) {
      console.error("Error leyendo storage", key, e);
      return def;
    }
  }
  function escribir(key, valor) {
    localStorage.setItem(key, JSON.stringify(valor));
  }

  // ---------------- Packs ----------------
  function getPacks() {
    return leer(KEY_PACKS, []);
  }
  function getPack(id) {
    return getPacks().find((p) => p.id === id) || null;
  }
  function savePack(pack) {
    const packs = getPacks();
    const idx = packs.findIndex((p) => p.id === pack.id);
    if (idx >= 0) packs[idx] = pack;
    else packs.push(pack);
    escribir(KEY_PACKS, packs);
    return pack;
  }
  function deletePack(id) {
    escribir(KEY_PACKS, getPacks().filter((p) => p.id !== id));
    // limpiar progreso asociado
    const f = getFalladas();
    delete f[id];
    escribir(KEY_FALLADAS, f);
  }

  function nuevoId(prefijo) {
    return `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // ---------------- Falladas (repaso) ----------------
  function getFalladas() {
    return leer(KEY_FALLADAS, {});
  }
  function marcarFallada(packId, preguntaId, fallada) {
    const f = getFalladas();
    f[packId] = f[packId] || {};
    if (fallada) f[packId][preguntaId] = true;
    else delete f[packId][preguntaId];
    escribir(KEY_FALLADAS, f);
  }
  function getFalladasPack(packId) {
    return getFalladas()[packId] || {};
  }

  window.Store = {
    getPacks, getPack, savePack, deletePack, nuevoId,
    getFalladas, marcarFallada, getFalladasPack,
  };
})();
