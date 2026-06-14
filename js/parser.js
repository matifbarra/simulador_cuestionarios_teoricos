/* =========================================================================
   parser.js — Conversión de texto plano a preguntas estructuradas.

   ★ ESTE ES EL MÓDULO MÁS IMPORTANTE Y EL MÁS PROBABLE DE EDITAR.
   Si la IA empieza a generar las preguntas en un formato distinto, casi
   siempre alcanza con tocar las expresiones regulares de la sección
   "PATRONES" de abajo. El resto del código no debería cambiar.

   Estructura de salida de cada pregunta (ver README):
   {
     id, materia, unidad, dificultad, tipo,
     pregunta, opciones[], respuestasCorrectas[], explicacion
   }

   Expone una única función global: window.Parser.parse(texto, meta)
   ========================================================================= */
(function () {
  "use strict";

  // ----------------------------------------------------------------------
  // PATRONES — editá acá si cambia el formato de la IA.
  // ----------------------------------------------------------------------
  const PATRONES = {
    // Inicio de pregunta:  "1.", "1)", "12 -", "Pregunta 3:", "Pregunta 3."
    inicioPregunta: /^\s*(?:pregunta\s*)?(\d+)\s*[\.\)\-:]\s*(.*)$/i,

    // Opción:  "A) ...", "a. ...", "B - ...", "c) ..."  (una sola letra)
    opcion: /^\s*([a-zA-Z])\s*[\)\.\-]\s+(.*)$/,

    // Respuesta en línea dentro de la pregunta: "Respuesta: B", "Correcta: A"
    respuestaInline: /^\s*(?:respuestas?\s*correctas?|respuestas?|correctas?|correcta|soluci[oó]n|clave|resp)\s*[:\-]\s*(.+)$/i,

    // Explicación / justificación en línea
    explicacion: /^\s*(?:explicaci[oó]n|justificaci[oó]n|por\s?qu[eé])\s*[:\-]\s*(.+)$/i,

    // Encabezado del bloque de respuestas al final del texto
    headerRespuestas: /^\s*(?:respuestas?\s*correctas?|respuestas?|soluci[oó]n(?:es)?|clave|answers?)\s*[:\-]?\s*$/i,

    // Línea del bloque de respuestas:  "1) B", "2: b, d", "3 - Verdadero"
    lineaRespuesta: /^\s*(\d+)\s*[\)\.\-:]\s*(.+)$/,

    // Encabezado "Opciones:" (se ignora, es decorativo)
    headerOpciones: /^\s*opciones\s*[:\-]?\s*$/i,

    // Detecta enunciado de verdadero/falso
    vfEnunciado: /verdadero\s+o\s+falso|^\s*(?:v\s*\/\s*f)\b/i,
  };

  // Palabras que representan "Verdadero" / "Falso" en las respuestas
  const VERDADERO = /^(v|verdadero|verdadera|true|t|s[ií])$/i;
  const FALSO = /^(f|falso|falsa|false)$/i;

  // ----------------------------------------------------------------------
  // Helpers
  // ----------------------------------------------------------------------

  // Convierte una letra (a/A, b/B...) a índice 0,1,2... — null si no es letra
  function letraAIndice(token) {
    const t = token.trim().toLowerCase();
    if (/^[a-z]$/.test(t)) return t.charCodeAt(0) - 97;
    // También aceptar números "1","2" como 1->0
    if (/^\d+$/.test(t)) return parseInt(t, 10) - 1;
    return null;
  }

  // Separa "a, c, d" / "a y c" / "a c" en tokens individuales
  function tokenizarRespuesta(valor) {
    return valor
      .replace(/\by\b/gi, ",")
      .split(/[,\s/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // ----------------------------------------------------------------------
  // Bloque de respuestas al final  ->  Map(numeroPregunta -> stringRespuesta)
  // ----------------------------------------------------------------------
  function extraerClaveRespuestas(lineas) {
    // Buscamos de abajo hacia arriba el header de respuestas.
    let headerIdx = -1;
    for (let i = lineas.length - 1; i >= 0; i--) {
      if (PATRONES.headerRespuestas.test(lineas[i])) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx === -1) return { clave: null, corte: lineas.length };

    const clave = {};
    let validas = 0;
    for (let i = headerIdx + 1; i < lineas.length; i++) {
      const linea = lineas[i];
      if (!linea.trim()) continue;
      const m = linea.match(PATRONES.lineaRespuesta);
      if (m) {
        clave[parseInt(m[1], 10)] = m[2].trim();
        validas++;
      }
    }
    // Si no encontramos ninguna respuesta válida, no era un bloque real.
    if (validas === 0) return { clave: null, corte: lineas.length };
    return { clave, corte: headerIdx };
  }

  // ----------------------------------------------------------------------
  // Determina tipo + índices correctos a partir del string de respuesta
  // ----------------------------------------------------------------------
  function resolverRespuesta(valorRaw, opciones, enunciado) {
    const tokens = tokenizarRespuesta(valorRaw || "");
    const esVFEnunciado = PATRONES.vfEnunciado.test(enunciado);
    const opcionesSonVF =
      opciones.length === 2 &&
      VERDADERO.test(opciones[0]) &&
      FALSO.test(opciones[1]);
    const respuestaEsVF =
      tokens.length === 1 && (VERDADERO.test(tokens[0]) || FALSO.test(tokens[0]));

    // --- Caso Verdadero / Falso ---
    if (esVFEnunciado || opcionesSonVF || (respuestaEsVF && opciones.length <= 2)) {
      // Garantizamos opciones canónicas
      const ops = opcionesSonVF ? opciones : ["Verdadero", "Falso"];
      let correctas = [];
      if (tokens.length) {
        correctas = VERDADERO.test(tokens[0]) ? [0] : FALSO.test(tokens[0]) ? [1] : [];
      }
      return { tipo: "verdadero_falso", opciones: ops, respuestasCorrectas: correctas };
    }

    // --- Única / múltiple ---
    const indices = tokens
      .map(letraAIndice)
      .filter((i) => i !== null && i >= 0 && i < opciones.length);

    const unicos = [...new Set(indices)].sort((a, b) => a - b);
    const tipo = unicos.length > 1 ? "multiple" : "unica";
    return { tipo, opciones, respuestasCorrectas: unicos };
  }

  // ----------------------------------------------------------------------
  // Parser principal
  // ----------------------------------------------------------------------
  function parse(texto, meta) {
    meta = meta || {};
    const todasLineas = (texto || "").replace(/\r/g, "").split("\n");

    // 1) Separar el bloque de respuestas final (si existe)
    const { clave, corte } = extraerClaveRespuestas(todasLineas);
    const lineas = todasLineas.slice(0, corte);

    // 2) Agrupar en bloques por pregunta
    const bloques = [];
    let actual = null;

    for (const linea of lineas) {
      const mInicio = linea.match(PATRONES.inicioPregunta);
      // Un inicio de pregunta sólo cuenta si NO matchea como opción
      // (evita confundir, p.ej., listas numéricas dentro del enunciado).
      const esOpcion = PATRONES.opcion.test(linea);

      if (mInicio && !esOpcion) {
        actual = {
          numero: parseInt(mInicio[1], 10),
          enunciado: mInicio[2].trim(),
          opciones: [],
          respuestaInline: null,
          explicacion: "",
        };
        bloques.push(actual);
        continue;
      }
      if (!actual) continue; // texto antes de la primera pregunta -> ignorar

      if (PATRONES.headerOpciones.test(linea)) continue;

      const mResp = linea.match(PATRONES.respuestaInline);
      if (mResp) {
        actual.respuestaInline = mResp[1].trim();
        continue;
      }
      const mExpl = linea.match(PATRONES.explicacion);
      if (mExpl) {
        actual.explicacion = mExpl[1].trim();
        continue;
      }
      const mOp = linea.match(PATRONES.opcion);
      if (mOp) {
        actual.opciones.push(mOp[2].trim());
        continue;
      }
      // Línea suelta: continuación del enunciado (si todavía no hay opciones)
      if (linea.trim()) {
        if (actual.opciones.length === 0) {
          actual.enunciado = (actual.enunciado + " " + linea.trim()).trim();
        } else {
          // continuación de la última opción
          const ult = actual.opciones.length - 1;
          actual.opciones[ult] = (actual.opciones[ult] + " " + linea.trim()).trim();
        }
      }
    }

    // 3) Resolver cada bloque a la estructura final
    const idBase = (meta.materia || "q").toString().toLowerCase().replace(/[^a-z0-9]+/g, "") || "q";
    const preguntas = bloques.map((b, idx) => {
      const valorRaw = b.respuestaInline != null ? b.respuestaInline
                      : (clave && clave[b.numero] != null ? clave[b.numero] : "");
      const { tipo, opciones, respuestasCorrectas } =
        resolverRespuesta(valorRaw, b.opciones, b.enunciado);

      // Limpiar prefijo "Verdadero o falso:" del enunciado para que quede prolijo
      let enunciado = b.enunciado.replace(/^\s*verdadero\s+o\s+falso\s*[:\-]?\s*/i, "").trim();
      if (!enunciado) enunciado = b.enunciado.trim();

      const aviso = [];
      if (opciones.length === 0 && tipo !== "verdadero_falso")
        aviso.push("Sin opciones detectadas.");
      if (respuestasCorrectas.length === 0)
        aviso.push("Sin respuesta correcta detectada.");

      return {
        id: `${idBase}-${String(idx + 1).padStart(3, "0")}`,
        materia: meta.materia || "",
        unidad: meta.unidad || "",
        dificultad: meta.dificultad || "mixto",
        tipo,
        pregunta: enunciado,
        opciones,
        respuestasCorrectas,
        explicacion: b.explicacion || "",
        _aviso: aviso, // sólo para la vista previa; se descarta al guardar
      };
    });

    return preguntas;
  }

  window.Parser = { parse, letraAIndice, PATRONES };
})();
