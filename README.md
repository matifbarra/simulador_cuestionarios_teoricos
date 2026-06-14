# 📚 Simulador de Cuestionarios Teóricos — Física II UTN FRC

App web **simple, local y sin backend** para estudiar teoría multiple choice.
Pegás preguntas generadas por IA en texto plano, la app las parsea y armás
packs para practicar. Todo se guarda en `localStorage` (no hay base de datos,
login ni instalaciones pesadas).

---

## 🚀 Cómo ejecutarlo

**Opción A — Abrir el archivo directamente**
Hacé doble clic en `index.html` (o abrilo con el navegador). Funciona tal cual.

**Opción B — Servidor local simple** (recomendado, evita restricciones de
algunos navegadores con archivos `file://`):

```bash
# Con Python 3
python3 -m http.server 8000
# luego abrí http://localhost:8000

# o con Node
npx serve .
```

> Los datos quedan guardados en el navegador (localStorage). Si cambiás de
> navegador o limpiás los datos del sitio, se borran los packs. Por eso conviene
> **exportar a JSON** los packs importantes.

---

## 🗂️ Estructura de archivos

```
simulador_cuestionarios_teoricos/
├── index.html              # Página única con las 4 secciones (tabs)
├── css/
│   └── styles.css          # Estilos (responsive, variables CSS arriba)
├── js/
│   ├── parser.js           # ★ Texto plano → preguntas JSON (lo más editable)
│   ├── storage.js          # Capa de localStorage (cambiar acá si querés otra DB)
│   ├── packs.js            # CRUD de packs + importar/exportar JSON
│   ├── practice.js         # Motor de práctica + estadísticas (sin DOM)
│   └── app.js              # Une todo: navegación + render + eventos
├── ejemplos/
│   ├── ejemplo-formato-1.txt   # Respuesta en línea (Respuesta: B)
│   ├── ejemplo-formato-2.txt   # Respuestas al final (1: a / 2: a,c,d)
│   ├── ejemplo-formato-3.txt   # "Pregunta N:" + "Opciones:" + "Correcta:"
│   └── pack-ejemplo.json       # Ejemplo del JSON interno de un pack
└── README.md
```

---

## ✍️ Secciones de la app

1. **Crear pack** — pegás el texto, completás nombre/materia/unidad/dificultad,
   tocás *Previsualizar parseo* para verificar y luego *Crear pack*.
2. **Mis packs** — ves, editás, exportás, eliminás o practicás cada pack.
3. **Practicar** — elegís pack, dificultad, orden aleatorio y/o *solo falladas*.
   Te muestra correcto/incorrecto, la respuesta correcta, la explicación y las
   estadísticas de la sesión.
4. **Importar / Exportar JSON** — cargás un `.json` (archivo o pegado) o
   descargás uno o todos los packs.

---

## 🧾 Formatos de texto aceptados

El parser es flexible. Algunos ejemplos válidos (ver carpeta `ejemplos/`):

**Respuesta en línea**
```
1. ¿Cuál es la unidad de capacitancia?
A) Coulomb
B) Faradio
C) Ohm
Respuesta: B
```

**Respuestas al final**
```
1) Pregunta...
a. opción
b. opción
c. opción

Respuestas:
1: a
2: b, d
3: Verdadero
```

**Estilo "Pregunta N:"**
```
Pregunta 1: ...
Opciones:
A - ...
B - ...
Correcta: A
```

**Bloque de respuestas correctas al final** (única o múltiple):
```
Respuestas correctas:
1) B
2) A
3) Verdadero
4) A, C, D
```

### Reglas de detección de tipo
- **una sola** respuesta correcta → `unica`
- **más de una** respuesta correcta → `multiple`
- opciones `Verdadero/Falso` **o** enunciado que empieza con *"Verdadero o falso"*
  → `verdadero_falso`

Letras → índices: `A=0, B=1, C=2, D=3...` (también acepta `a`, números, y
`Verdadero/V`→0, `Falso/F`→1).

---

## 🧩 Estructura interna de una pregunta (JSON)

```json
{
  "id": "fis2-001",
  "materia": "Física II",
  "unidad": "Electrostática",
  "dificultad": "facil",
  "tipo": "unica",
  "pregunta": "¿Qué magnitud representa el campo eléctrico?",
  "opciones": [
    "La fuerza eléctrica por unidad de carga",
    "La energía total del sistema",
    "La resistencia del medio",
    "La velocidad de una carga"
  ],
  "respuestasCorrectas": [0],
  "explicacion": "El campo eléctrico se define como la fuerza eléctrica por unidad de carga de prueba positiva."
}
```

Un **pack** envuelve un array de preguntas con metadatos (ver
`ejemplos/pack-ejemplo.json`).

---

## ➕ Cómo agregar nuevas preguntas

Tenés tres caminos:
1. **Pegar texto** en *Crear pack* (lo más rápido).
2. **Editar un pack** existente desde *Mis packs → Editar* (cambiar enunciado,
   opciones, tipo, respuestas correctas, explicación).
3. **Importar JSON** en *Importar / Exportar*. Podés pasar:
   - un pack completo `{ ...metadatos, "preguntas": [...] }`,
   - sólo un array de preguntas `[ {...}, {...} ]`,
   - o un array de packs (lo que genera *Descargar todos*).

---

## 🔧 Cómo modificar el parser si cambia el formato

Todo lo específico del formato vive en **`js/parser.js`**, en el objeto
`PATRONES` (arriba del archivo). Cada entrada es una expresión regular:

| Patrón | Qué detecta | Editar si... |
|---|---|---|
| `inicioPregunta` | `1.`, `1)`, `Pregunta 3:` | la IA numera distinto |
| `opcion` | `A)`, `a.`, `B - ` | cambian los separadores de opción |
| `respuestaInline` | `Respuesta: B`, `Correcta: A` | usa otra palabra clave |
| `explicacion` | `Explicación: ...` | usa otra palabra clave |
| `headerRespuestas` | `Respuestas correctas:` | cambia el título del bloque final |
| `lineaRespuesta` | `1) B`, `2: b, d` | cambia el formato de la clave |
| `vfEnunciado` | `Verdadero o falso...` | usa otra frase para V/F |

Normalmente alcanza con ajustar una regex. La lógica de armado de preguntas
(`parse()`) y la resolución de tipo (`resolverRespuesta()`) no necesitan
cambiarse salvo que agregues un tipo de pregunta nuevo.

---

## 📈 Escalabilidad (pensado para crecer)

El código ya está preparado para sumar, sin reescribir nada grande:
- **Más materias / unidades**: son campos de texto libre; filtrá y agrupá por ahí.
- **Más tipos de pregunta**: agregá el tipo en `Packs.TIPOS` y un caso en
  `resolverRespuesta()` / el render de `app.js`.
- **Guardado de progreso / modo repaso**: ya implementado — las falladas se
  registran por pack en `localStorage` y el checkbox *"Solo preguntas falladas"*
  arma una práctica de repaso.
- **Importación automática desde PDF**: el parser trabaja sobre texto plano, así
  que se le puede enchufar adelante un extractor de PDF→texto.
- **Etiquetas por tema**: agregá un campo `tags: []` a la pregunta; el editor y
  el filtro de práctica se extienden fácil.
- **Otra persistencia (IndexedDB / backend)**: cambiá sólo `js/storage.js`.
```
