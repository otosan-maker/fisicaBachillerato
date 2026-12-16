# AGENTS.md

Guía técnica para agentes y desarrolladores que trabajen en este repositorio.

---

## 1. Arquitectura actual

El proyecto es una **aplicación web plana y autocontenida** (un único archivo HTML sin dependencias externas, sin frameworks ni proceso de compilación) que simula electrostática 2D con cargas puntuales y puntos testigo.

### Estructura del repositorio
```text
.
├── electroestatica.html   # Aplicación completa: CSS + HTML + JS (sin dependencias)
├── README.md              # Documentación de usuario (uso, física, ejecución)
└── AGENTS.md              # Esta guía técnica de arquitectura y convenciones
```

### Arquitectura interna de `electroestatica.html`
Todo el código reside en un solo documento dividido en tres bloques:

1. **Estilos (`<style>`, líneas ~7–788)**:
   - Variables CSS en `:root` (tema oscuro científico: `--pos`, `--neg`, `--probe`, `--field`, `--force`, `--potential`, `--accent`).
   - Layout flex en pantalla completa (`100vh`) con `.topbar`, `.stage` (Canvas 2D + controles flotantes) y `.sidebar` (`390px`, responsive apilado `< 900px`).
   - Clase `.vec` para renderizar flechas vectoriales sobre letras mediante `::before` en HTML sin depender de caracteres Unicode combinados.
2. **Estructura DOM (`<body>`, líneas ~790–956)**:
   - `.topbar`: selector de modo (`select`, `add-pos`, `add-neg`, `add-probe`, `delete`), selector de ejemplos (`#presetSelect`) y botón `Limpiar`.
   - `.stage`: `<canvas id="simCanvas">`, barra superior izquierda de capas (`chip-toggle[data-layer]`), controles de zoom (`+`, `−`, `⌖`), leyenda dinámica (`#canvasLegend`) y lectura bajo cursor (`#cursorReadout`).
   - `.sidebar`: valores por defecto al insertar, inspector contextual (`#inspectorContent`), lista de puntos testigo (`#probeList`) y lista de cargas (`#chargeList`).
3. **Lógica JS (`<script>`, IIFE `'use strict'`, líneas ~958–3047)**:
   - **Estado único centralizado (`state`)**: contiene `mode`, `charges[]`, `probes[]`, `selected`, `hovered`, `layers`, `view` (`panX`, `panY`, `scale`), `cursorWorld`, `dragging`, `fieldCacheDirty` y `breakdownOpen`.
   - **Transformaciones de coordenadas**: `worldToScreen` / `screenToWorld` con eje **Y invertido** (mundo matemático $+y$ hacia arriba; pantalla $+y$ hacia abajo) y soporte HiDPI (`devicePixelRatio` limitado a `2`).
   - **Motor físico (SI)**:
     - `computePhysicsAt(x, y, q0Micro)`: calcula $\vec{E}$, $\vec{F} = q_0 \vec{E}$, $V$, $U = q_0 V$, direcciones, vector unitario $\hat{u}$ y el desglose `contributions[]` (incluyendo `Fx`, `Fy`, `Fmag`, `Ex`, `Ey`, `Emag`, `V`, `r` por carga).
     - `computeFieldFast(x, y)`: versión ligera suavizada para el campo vectorial de fondo y trazado de líneas de campo.
   - **Caché de capas pesadas (`rebuildFieldCaches`)**:
     - Equipotenciales y mapa de potencial: muestreados cada `2 px` en un `offCanvas` con curvas anti-aliased normalizadas por gradiente en espacio `asinh(V / refV)`.
     - Líneas de campo: integrador **Runge-Kutta de orden 4 (RK4)** almacenado en `cachedFieldLines`.
     - Solo se recalculan cuando `state.fieldCacheDirty === true`.
   - **Renderizado (`render`)**: orden de capas fijo: fondo → `offCanvas` (equipotenciales) → rejilla/ejes → líneas de campo → campo vectorial → cargas fuente → puntos testigo y vectores → previsualización fantasma al colocar.
     - `drawForceDecomposition(sp, phys)`: cuando `state.layers.forceComponents` está activo, calcula una **escala lineal común** (`pxPerN`) por punto testigo para dibujar las fuerzas parciales $\vec{F}_i$, la construcción geométrica punteada (paralelogramo para 2 cargas, polígono punta-con-cola para 3+) y la resultante $\Sigma\vec{F}$ de forma geométricamente exacta.
     - `drawProbeBadge`: evalúa los 4 cuadrantes alrededor del testigo y elige el menos obstruido respecto a los vectores activos y los bordes del canvas.
   - **Sincronización UI (`syncUI`)**: actualiza inspector, lista de testigos y lista de cargas.
   - **Interacción**: Pointer Events (`pointerdown`/`move`/`up`/`leave`), `wheel` (zoom centrado en el cursor), `contextmenu` (borrado rápido) y atajos de teclado (`Esc`, `+`, `-`, `P`, `F`, `Delete`/`Backspace`).

---

## 2. Convenciones del código

- **Cero dependencias y archivo plano**: mantener todo autocontenido en `electroestatica.html` (no añadir CDNs, npm ni pasos de build salvo que el usuario lo pida expresamente).
- **Unidades físicas**:
  - La interfaz almacena y muestra cargas en $\mu\text{C}$ (`q`, `q0`) y coordenadas en metros (`x`, `y`).
  - Todo cálculo físico convierte a unidades del SI mediante `MICRO = 1e-6` y `KE = 8.9875517923e9`.
  - Proteger siempre contra singularidades usando `SINGULARITY_RADIUS = 0.04` m (nunca dejar que se muestren `NaN` o `Infinity` sin control en el inspector).
- **Idioma**:
  - Textos visibles para el usuario, etiquetas y documentación en **español**.
  - Nombres de funciones, variables y comentarios técnicos en **inglés**.
- **Símbolos vectoriales portables**:
  - **No usar** el carácter Unicode combinado U+20D7 (`⃗`, p. ej. `E⃗` o `F⃗`): falta en muchas fuentes de Linux y se renderiza como caja vacía (`☐`).
  - En HTML usar `<span class="vec">E</span>` / `<span class="vec">F</span>`.
  - En Canvas usar `drawVectorArrow(...)`, que dibuja la flecha vectorial geométricamente sobre la letra.
- **Rendimiento y caché**:
  - Marcar `state.fieldCacheDirty = true` únicamente al modificar cargas, vista (`pan`/`scale`), tamaño del canvas o las capas `equipotentials` / `fieldLines`.
  - Arrastrar o editar **puntos testigo** NO debe invalidar `fieldCacheDirty`.
- **Edición en vivo sin pérdida de foco**:
  - Al cambiar sliders o inputs numéricos en el inspector de un testigo, actualizar únicamente `#probeMetricsContainer`, `renderProbeList()` y `render()` en lugar de reconstruir todo `#inspectorContent`.
  - Preservar el estado abierto/cerrado del desglose en `state.breakdownOpen`.

---

## 3. Comandos clave

> **Nota del entorno**: en esta máquina están disponibles `python3`, `google-chrome` y `firefox`; `node` **no** está instalado.

### Abrir o servir la aplicación
```bash
# Abrir directamente en el navegador por defecto
xdg-open electroestatica.html

# Abrir en un navegador concreto
google-chrome electroestatica.html
firefox electroestatica.html

# Servir localmente vía HTTP (opcional)
python3 -m http.server 8000
# -> http://localhost:8000/electroestatica.html
```

### Verificación visual y comprobaciones rápidas
```bash
# Captura headless para verificar renderizado, diseño y ausencia de solapamientos
google-chrome --headless=new --disable-gpu --window-size=1440,900 \
  --screenshot=/tmp/electroestatica_preview.png \
  --virtual-time-budget=2000 \
  "file://$(pwd)/electroestatica.html"

# Comprobación rápida de estructura HTML y tamaño del bloque JS con Python
python3 -c '
import re
src = open("electroestatica.html", encoding="utf-8").read()
assert "<!DOCTYPE html>" in src and "<canvas id=\"simCanvas\"></canvas>" in src
js = re.search(r"<script>([\s\S]*?)</script>", src).group(1)
assert "\u20d7" not in src, "Evitar U+20D7 (glifo faltante en Linux)"
print("OK:", len(src), "bytes,", len(js.splitlines()), "líneas JS")
'
```

---

## 4. Estado del proyecto tras esta sesión

### Completado y verificado
- [x] Creación del simulador plano autocontenido en `electroestatica.html` (renombrado desde `index.html`).
- [x] Motor físico exacto en unidades del SI: fuerza $\vec{F}$, campo $\vec{E}$, potencial $V$, energía potencial $U$ y desglose por carga.
- [x] Edición interactiva de cargas y puntos testigo (arrastre, coordenadas exactas, magnitud/signo, borrado con clic derecho o tecla `Supr`).
- [x] Visualización completa: mapa de potencial + equipotenciales suavizadas por gradiente, líneas de campo RK4, rejilla vectorial, etiquetas y ajuste a rejilla (`0.25 m`).
- [x] Modo **`Fuerzas por carga + Suma`** (botón dedicado y atajo `F`) con fuerzas individuales $\vec{F}_i$, construcción geométrica de suma (paralelogramo / polígono punta-con-cola) y resultante $\Sigma\vec{F}$ a escala lineal común.
- [x] Colocación inteligente anti-solapamiento de etiquetas de puntos testigo y reemplazo completo de glifos vectoriales U+20D7.
- [x] Verificación visual en Chrome headless para la escena de dipolo (modo normal y modo descomposición de fuerzas) y la escena de triángulo (3 cargas).
- [x] Documentación completa de usuario en `README.md` y guía técnica en `AGENTS.md`.

### Pendiente / Fuera de alcance actual
- No existe suite de pruebas unitarias/E2E automatizadas en el repositorio.
- No hay persistencia entre recargas (`localStorage`) ni importación/exportación de configuraciones en JSON/URL (se pueden añadir fácilmente serializando `state.charges`, `state.probes` y `state.view` si se requiere en el futuro).
