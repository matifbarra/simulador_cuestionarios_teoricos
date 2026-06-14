/* =========================================================================
   app.js — Orquestación de la interfaz. Conecta el DOM con Parser, Packs,
   Store y Practice. Mantiene mínima lógica de negocio: sólo render + eventos.
   ========================================================================= */
(function () {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const TIPO_LABEL = { unica: "Única", multiple: "Múltiple", verdadero_falso: "V / F" };
  const LETRAS = "ABCDEFGHIJ";

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ----------------------------------------------------------------------
  // Toast
  // ----------------------------------------------------------------------
  let toastTimer;
  function toast(msg, tipo) {
    const el = $("#toast");
    el.textContent = msg;
    el.className = "toast " + (tipo || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  // ----------------------------------------------------------------------
  // Navegación por tabs
  // ----------------------------------------------------------------------
  function mostrarVista(nombre) {
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === nombre));
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + nombre));
    if (nombre === "packs") renderPacks();
    if (nombre === "practicar") refrescarSelectoresPack();
    if (nombre === "io") refrescarSelectoresPack();
  }
  $("#tabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (btn) mostrarVista(btn.dataset.view);
  });

  // ======================================================================
  // CREAR PACK
  // ======================================================================
  function leerMetaForm() {
    return {
      nombre: $("#pk-nombre").value.trim(),
      materia: $("#pk-materia").value.trim(),
      unidad: $("#pk-unidad").value.trim(),
      dificultad: $("#pk-dificultad").value,
      texto: $("#pk-texto").value,
    };
  }

  function renderPreview(preguntas) {
    const cont = $("#preview");
    $("#preview-count").textContent = preguntas.length
      ? `${preguntas.length} pregunta(s)` : "";
    if (!preguntas.length) {
      cont.innerHTML = '<p class="empty">No se detectó ninguna pregunta. Revisá el formato.</p>';
      return;
    }
    cont.innerHTML = preguntas.map((q, i) => {
      const avisos = (q._aviso || []);
      const ops = q.opciones.map((op, idx) => {
        const ok = q.respuestasCorrectas.includes(idx);
        return `<li class="${ok ? "correct" : ""}">${LETRAS[idx] || idx + 1}) ${escapeHTML(op)}${ok ? " ✓" : ""}</li>`;
      }).join("");
      return `<div class="pq ${avisos.length ? "warn" : ""}">
        <div class="pq-head">
          <strong>${i + 1}. ${escapeHTML(q.pregunta)}</strong>
          <span class="pq-tipo ${q.tipo}">${TIPO_LABEL[q.tipo]}</span>
        </div>
        <ul>${ops}</ul>
        ${q.explicacion ? `<div class="expl">💡 ${escapeHTML(q.explicacion)}</div>` : ""}
        ${avisos.length ? `<div class="warn-msg">⚠️ ${avisos.join(" ")}</div>` : ""}
      </div>`;
    }).join("");
  }

  $("#btn-previsualizar").addEventListener("click", () => {
    const meta = leerMetaForm();
    try {
      const preguntas = Parser.parse(meta.texto, meta);
      renderPreview(preguntas);
      if (preguntas.length) toast(`Se detectaron ${preguntas.length} pregunta(s).`, "ok");
      else toast("No se detectó ninguna pregunta.", "bad");
    } catch (e) {
      toast(e.message, "bad");
    }
  });

  $("#btn-crear-pack").addEventListener("click", () => {
    const meta = leerMetaForm();
    if (!meta.nombre) { toast("Poné un nombre al pack.", "bad"); return; }
    try {
      const pack = Packs.crearDesdeTexto(meta);
      toast(`Pack "${pack.nombre}" creado con ${pack.preguntas.length} preguntas.`, "ok");
      $("#pk-nombre").value = "";
      $("#pk-texto").value = "";
      $("#preview").innerHTML = '<p class="empty">Pack guardado ✔</p>';
      $("#preview-count").textContent = "";
      mostrarVista("packs");
    } catch (e) {
      toast(e.message, "bad");
    }
  });

  $("#btn-ejemplo").addEventListener("click", () => {
    $("#pk-nombre").value = "Ejemplo Electrostática U1";
    $("#pk-unidad").value = "Electrostática";
    $("#pk-texto").value = TEXTO_EJEMPLO;
    toast("Ejemplo cargado. Tocá Previsualizar parseo.", "ok");
  });

  // ======================================================================
  // MIS PACKS
  // ======================================================================
  function fmtFecha(iso) {
    try { return new Date(iso).toLocaleDateString("es-AR"); } catch { return iso; }
  }

  function renderPacks() {
    const cont = $("#packs-list");
    const packs = Store.getPacks();
    if (!packs.length) {
      cont.innerHTML = '<p class="empty">Todavía no tenés packs. Creá uno desde la pestaña “Crear pack”.</p>';
      return;
    }
    cont.innerHTML = packs.map((p) => `
      <div class="pack-card" data-id="${p.id}">
        <h3>${escapeHTML(p.nombre)}</h3>
        <div class="pack-meta">
          <span>📘 ${escapeHTML(p.materia || "—")}</span>
          <span>🏷️ ${escapeHTML(p.unidad || "—")}</span>
          <span>🎚️ ${p.dificultad}</span>
          <span>❓ ${p.preguntas.length} preguntas</span>
          <span>📅 ${fmtFecha(p.fechaCreacion)}</span>
        </div>
        <div class="pack-actions">
          <button class="btn-primary small" data-act="practicar">Practicar</button>
          <button class="btn-secondary small" data-act="editar">Editar</button>
          <button class="btn-secondary small" data-act="exportar">Exportar</button>
          <button class="btn-secondary small" data-act="eliminar">Eliminar</button>
        </div>
        <div class="editor hidden" data-editor></div>
      </div>`).join("");
  }

  $("#packs-list").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const card = e.target.closest(".pack-card");
    const id = card.dataset.id;
    const act = btn.dataset.act;

    if (act === "practicar") {
      mostrarVista("practicar");
      $("#pr-pack").value = id;
    } else if (act === "exportar") {
      const pack = Store.getPack(id);
      Packs.descargar(slug(pack.nombre) + ".json", Packs.exportarPack(id));
      toast("Pack exportado.", "ok");
    } else if (act === "eliminar") {
      if (confirm("¿Eliminar este pack? No se puede deshacer.")) {
        Store.deletePack(id);
        renderPacks();
        toast("Pack eliminado.", "ok");
      }
    } else if (act === "editar") {
      toggleEditor(card, id);
    }
  });

  function slug(s) {
    return (s || "pack").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pack";
  }

  // ---- Editor de preguntas dentro de un pack ----
  function toggleEditor(card, id) {
    const box = $("[data-editor]", card);
    if (!box.classList.contains("hidden")) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const pack = Store.getPack(id);
    box.classList.remove("hidden");
    box.innerHTML = `
      ${pack.preguntas.map((q, i) => qEditorHTML(q, i)).join("")}
      <div class="btn-row">
        <button class="btn-primary small" data-save>Guardar cambios</button>
        <button class="btn-secondary small" data-cancel>Cancelar</button>
      </div>`;

    $("[data-save]", box).addEventListener("click", () => {
      const nuevas = $$(".q-edit", box).map((el) => leerQEditor(el));
      pack.preguntas = nuevas;
      Store.savePack(pack);
      toast("Cambios guardados.", "ok");
      renderPacks();
    });
    $("[data-cancel]", box).addEventListener("click", () => { box.classList.add("hidden"); box.innerHTML = ""; });
  }

  function qEditorHTML(q, i) {
    return `<div class="q-edit" data-q="${i}">
      <label>Pregunta ${i + 1}
        <input type="text" data-f="pregunta" value="${escapeHTML(q.pregunta)}" />
      </label>
      <div class="row">
        <label>Tipo
          <select data-f="tipo">
            ${Packs.TIPOS.map((t) => `<option value="${t}" ${t === q.tipo ? "selected" : ""}>${TIPO_LABEL[t]}</option>`).join("")}
          </select>
        </label>
        <label>Dificultad
          <select data-f="dificultad">
            ${Packs.DIFICULTADES.map((d) => `<option value="${d}" ${d === q.dificultad ? "selected" : ""}>${d}</option>`).join("")}
          </select>
        </label>
      </div>
      <label>Opciones (una por línea)
        <textarea data-f="opciones" rows="${Math.max(2, q.opciones.length)}">${escapeHTML(q.opciones.join("\n"))}</textarea>
      </label>
      <label>Respuestas correctas (letras o números, ej: A,C)
        <input type="text" data-f="respuestas" value="${q.respuestasCorrectas.map((n) => LETRAS[n] || n + 1).join(", ")}" />
      </label>
      <label>Explicación
        <input type="text" data-f="explicacion" value="${escapeHTML(q.explicacion || "")}" />
      </label>
    </div>`;
  }

  function leerQEditor(el) {
    const f = (n) => $(`[data-f="${n}"]`, el);
    const opciones = f("opciones").value.split("\n").map((s) => s.trim()).filter(Boolean);
    const respuestas = f("respuestas").value.split(/[,\s]+/).map((t) => {
      const idx = Parser.letraAIndice(t);
      return idx;
    }).filter((n) => n !== null && n >= 0);
    return {
      id: el.dataset.id || `q-${el.dataset.q}`,
      tipo: f("tipo").value,
      dificultad: f("dificultad").value,
      pregunta: f("pregunta").value.trim(),
      opciones,
      respuestasCorrectas: [...new Set(respuestas)].sort((a, b) => a - b),
      explicacion: f("explicacion").value.trim(),
      materia: "", unidad: "",
    };
  }

  // ======================================================================
  // PRACTICAR
  // ======================================================================
  let sesion = null;

  function refrescarSelectoresPack() {
    const packs = Store.getPacks();
    const opts = packs.length
      ? packs.map((p) => `<option value="${p.id}">${escapeHTML(p.nombre)} (${p.preguntas.length})</option>`).join("")
      : `<option value="">— No hay packs —</option>`;
    $("#pr-pack").innerHTML = opts;
    $("#io-export-pack").innerHTML = opts;
  }

  $("#btn-iniciar").addEventListener("click", () => {
    const id = $("#pr-pack").value;
    const pack = Store.getPack(id);
    if (!pack) { toast("No hay pack seleccionado.", "bad"); return; }
    sesion = Practice.crearSesion(pack, {
      dificultad: $("#pr-dificultad").value,
      aleatorio: $("#pr-aleatorio").checked,
      soloFalladas: $("#pr-solo-falladas").checked,
    });
    if (!sesion.total) {
      toast("No hay preguntas con ese filtro.", "bad");
      return;
    }
    $("#practice-area").classList.remove("hidden");
    renderPregunta();
  });

  $("#btn-reiniciar").addEventListener("click", () => {
    $("#practice-area").classList.add("hidden");
    sesion = null;
  });

  function renderStats() {
    const s = sesion.estado.stats;
    $("#pr-stats").innerHTML = `
      <span>Respondidas: <b>${s.respondidas}</b></span>
      <span class="stat-ok">Correctas: <b>${s.correctas}</b></span>
      <span class="stat-bad">Incorrectas: <b>${s.incorrectas}</b></span>
      <span>Acierto: <b>${sesion.porcentaje}%</b></span>`;
  }

  function renderPregunta() {
    renderStats();
    $("#pr-feedback").classList.add("hidden");
    $("#btn-siguiente").classList.add("hidden");
    $("#btn-responder").classList.remove("hidden");

    if (sesion.terminada) { renderFin(); return; }

    const q = sesion.actual;
    $("#pr-progress").textContent = sesion.progreso;
    const esMultiple = q.tipo === "multiple";
    const inputType = esMultiple ? "checkbox" : "radio";

    $("#pr-question").innerHTML = `
      <div class="q-text">${escapeHTML(q.pregunta)}</div>
      <div class="options">
        ${q.opciones.map((op, idx) => `
          <label class="option" data-idx="${idx}">
            <input type="${inputType}" name="opt" value="${idx}" />
            <span>${esMultiple ? "" : (LETRAS[idx] || idx + 1) + ") "}${escapeHTML(op)}</span>
          </label>`).join("")}
      </div>`;
  }

  function renderFin() {
    $("#pr-progress").textContent = "Fin";
    $("#pr-question").innerHTML = `
      <div class="q-text">🎉 ¡Terminaste la práctica!</div>
      <p>Respondiste <b>${sesion.estado.stats.respondidas}</b> preguntas con
      <b>${sesion.porcentaje}%</b> de acierto.</p>
      <p class="hint">Tocá <b>Reiniciar</b> para configurar otra práctica.</p>`;
    $("#btn-responder").classList.add("hidden");
    $("#btn-siguiente").classList.add("hidden");
  }

  $("#btn-responder").addEventListener("click", () => {
    if (!sesion || sesion.estado.respondida) return;
    const seleccion = $$('input[name="opt"]:checked', $("#pr-question")).map((i) => Number(i.value));
    if (!seleccion.length) { toast("Elegí al menos una opción.", "bad"); return; }

    const res = sesion.responder(seleccion);
    const q = res.pregunta;

    // Pintar opciones
    $$(".option", $("#pr-question")).forEach((el) => {
      const idx = Number(el.dataset.idx);
      el.classList.add("disabled");
      $("input", el).disabled = true;
      if (q.respuestasCorrectas.includes(idx)) el.classList.add("correct");
      else if (seleccion.includes(idx)) el.classList.add("wrong");
    });

    const correctasTxt = q.respuestasCorrectas
      .map((idx) => `${LETRAS[idx] || idx + 1}) ${q.opciones[idx]}`).join(" · ");

    $("#pr-feedback").className = "feedback " + (res.ok ? "ok" : "bad");
    $("#pr-feedback").innerHTML = `
      <h4>${res.ok ? "✅ ¡Correcto!" : "❌ Incorrecto"}</h4>
      <div><b>Respuesta correcta:</b> ${escapeHTML(correctasTxt)}</div>
      ${q.explicacion ? `<div class="expl">💡 ${escapeHTML(q.explicacion)}</div>` : ""}`;
    $("#pr-feedback").classList.remove("hidden");
    $("#btn-responder").classList.add("hidden");
    $("#btn-siguiente").classList.remove("hidden");
    renderStats();
  });

  $("#btn-siguiente").addEventListener("click", () => {
    sesion.siguiente();
    renderPregunta();
  });

  // ======================================================================
  // IMPORTAR / EXPORTAR
  // ======================================================================
  $("#io-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { $("#io-textarea").value = reader.result; toast("Archivo cargado. Tocá Importar.", "ok"); };
    reader.readAsText(file);
  });

  $("#btn-importar").addEventListener("click", () => {
    const texto = $("#io-textarea").value.trim();
    if (!texto) { toast("Pegá o cargá un JSON primero.", "bad"); return; }
    try {
      const packs = Packs.importarJSON(texto);
      toast(`Se importaron ${packs.length} pack(s).`, "ok");
      $("#io-textarea").value = "";
      $("#io-file").value = "";
      mostrarVista("packs");
    } catch (e) {
      toast(e.message, "bad");
    }
  });

  $("#btn-exportar-pack").addEventListener("click", () => {
    const id = $("#io-export-pack").value;
    if (!id) { toast("No hay pack para exportar.", "bad"); return; }
    const pack = Store.getPack(id);
    Packs.descargar(slug(pack.nombre) + ".json", Packs.exportarPack(id));
    toast("Pack exportado.", "ok");
  });

  $("#btn-exportar-todo").addEventListener("click", () => {
    if (!Store.getPacks().length) { toast("No hay packs.", "bad"); return; }
    Packs.descargar("todos-los-packs.json", Packs.exportarTodos());
    toast("Todos los packs exportados.", "ok");
  });

  // ======================================================================
  // Texto de ejemplo (para el botón "Cargar ejemplo")
  // ======================================================================
  const TEXTO_EJEMPLO = `1. ¿Cuál es la unidad de capacitancia?
A) Coulomb
B) Faradio
C) Ohm
D) Tesla

2. El campo eléctrico se mide en:
A) N/C
B) J
C) W
D) kg

3. Verdadero o falso: La fuerza magnética es máxima cuando v es perpendicular a B.

4. ¿Cuáles de las siguientes son magnitudes vectoriales?
A) Campo eléctrico
B) Potencial eléctrico
C) Fuerza
D) Carga

Respuestas correctas:
1) B
2) A
3) Verdadero
4) A, C`;

  // ----------------------------------------------------------------------
  // Init
  // ----------------------------------------------------------------------
  mostrarVista("crear");
})();
