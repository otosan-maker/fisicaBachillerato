# AGENTS.md — Guía Técnica y Estado del Proyecto

Este archivo documenta la arquitectura actual, convenciones, comandos clave y estado del proyecto **Sistema Solar 3D** para agentes de IA y desarrolladores que continúen trabajando sobre este repositorio.

---

## 1. Resumen del proyecto

Aplicación web 3D autocontenida en un único archivo HTML sin sistema de compilación ni dependencias locales:

```text
.
├── sistema-solar.html   # Aplicación completa (~4.846 líneas: CSS + HTML + ES Module Three.js)
├── README.md            # Documentación de usuario e instrucciones de uso
└── AGENTS.md            # Esta guía técnica
```

- **Motor 3D**: `three@0.160.0` + `OrbitControls` cargados mediante `<script type="importmap">` desde `https://cdn.jsdelivr.net/npm/three@0.160.0/`.
- **Contenido astronómico actual**:
  - **14 cuerpos principales** (`CELESTIAL_DATA`): Sol, 8 planetas (Mercurio → Neptuno), los 4 mayores cuerpos del cinturón principal (**Vesta**, **Ceres**, **Palas**, **Higía**) y **Plutón**.
  - **48 satélites naturales** interactivos: Tierra (1), Marte (2), Júpiter (10), Saturno (10), Urano (10), Neptuno (10) y Plutón (5).
  - **Cinturón de asteroides procedural**: `THREE.InstancedMesh` de 1.100 asteroides entre Marte y Júpiter.
  - **Texturas reales**: mapas equirectangulares 2:1 reales vía `cdn.jsdelivr.net` para los 8 planetas, Plutón, Ceres, Vesta y **33 de los 48 satélites** (los 15 restantes, pequeños irregulares/interiores sin cartografía global de sondas, usan textura procedural tintada).

---

## 2. Arquitectura de `sistema-solar.html`

El archivo sigue una estructura monolítica ordenada por bloques bien delimitados:

1. **Estilos CSS** (`<style>`, líneas ~7–960): sistema de diseño *glassmorphism* con variables CSS en `:root`, capas proyectadas 3D (`.planet-label`, `.asteroid-label`, `.moon-label`, `.measure-label`), panel lateral derecho (`#info-panel`), panel izquierdo de mediciones (`#measure-panel`) y dock inferior (`.bottom-dock`).
2. **Estructura HTML** (`<body>`, líneas ~965–1350):
   - `#canvas-container` (`z-index: 1`): lienzo WebGL.
   - `#labels-layer` (`z-index: 5`): etiquetas proyectadas de planetas, asteroides y satélites.
   - `#measure-labels-layer` (creado dinámicamente, `z-index: 7`): etiquetas de distancia sobre líneas 3D, independiente de `#labels-layer` para seguir visible aunque se oculten las etiquetas de planetas.
   - `.hud-header` (`z-index: 15`), `#measure-panel` (`z-index: 15`), `.bottom-dock` (`z-index: 16`), `#info-panel` (`z-index: 18`), `#hover-tooltip` (`z-index: 20`).
3. **Módulo JS principal** (`<script type="module">`):
   - **Sección 1 — Datos astronómicos y efemérides J2000.0** (línea ~1358): `computeHeliocentricState(data, jd)` resuelve la ecuación de Kepler devolviendo `{ lonRad, radiusAU }`. `CELESTIAL_DATA` define parámetros físicos, orbitales (`semiMajorAU`, `L0`, `wbar`, `ecc`, `orbitInclDeg`, `visualOrbitInclDeg`, `orbitNodeDeg`, `rotationPeriodDays`, `axialTiltDeg`) y el array `satellites[]` de cada planeta.
   - **Sección 2 — Generadores procedurales** (línea ~2099): `seededRandom`, `createPlanetTexture(id)` (respaldo instantáneo y sin conexión para todos los cuerpos), texturas radiales de anillos de Saturno/Urano y sprites de corona solar.
   - **Sección 3 — Escena, cámara, renderer y controles** (línea ~2515): `PerspectiveCamera` (`near: 0.05`, `far: 3500`), `ACESFilmicToneMapping`, `OrbitControls` con `minDistance: 0.55` para permitir acercamientos a satélites pequeños.
   - **Sección 4 — Fondo estelar y Vía Láctea** (línea ~2552): 3 capas de estrellas + banda galáctica inclinada con `PointsMaterial` (`sizeAttenuation: false`).
   - **Sección 5 — Sol** (línea ~2653): `ShaderMaterial` GLSL con ruido FBM 3D animado + efecto Fresnel en el limbo.
   - **Sección 6 — Construcción de cuerpos, satélites y texturas reales** (línea ~2734):
     - `REAL_PLANET_TEXTURES` (planetas, Ceres, Vesta, Plutón) y `REAL_SATELLITE_TEXTURES` (33 satélites).
     - `applyRealPlanetTextures()` carga de forma asíncrona sobre la textura procedural inicial y libera (`dispose()`) la textura previa.
     - `loadRealSatelliteTextures()` aplica carga diferida la primera vez que se activan los satélites (`setSatellitesVisible(true)`), usando `emissiveMap` para conservar contraste superficial en zona de sombra.
   - **Sección 7 — Estado de simulación y UI** (línea ~3328): estado global (`selectedEntry`, `selectedSatEntry`, `isFollowing`, `followMode: 'planet' | 'satellites' | 'satellite'`), gestión de fechas (`setSimulationDateMs`), selector rápido inferior con separadores por grupo (`main` / `asteroid` / `dwarf`), ficha reutilizable `#info-panel` (modo cuerpo principal vs. modo satélite con 2 tarjetas extra `.sat-only-card`) y transiciones suaves de cámara (`camTransition` con `trackEntry` / `trackSat`).
   - **Sección 7B — Herramienta de medición de distancias** (línea ~4154): modo `isMeasureMode`, `handleMeasurePick(entry, satEntry)`, creación/borrado de segmentos (`THREE.Line` + `.measure-label` + fila en `#measure-tbody`), y cálculo de distancia astronómica real 3D (`computeMeasureTargetRealPosKm`) combinando coordenadas keplerianas heliocéntricas en `km` con el vector de dirección del satélite multiplicado por `sat.meanDistKm`.
   - **Sección 8 — Raycasting e interacción** (línea ~4511): detección de clic sin conflicto con arrastre (`hypot <= 6px`), prioridad de `moonHitMeshes` con prueba de oclusión contra `planetVisualMeshes` (superficies reales, no esferas de colisión ampliadas).
   - **Sección 9 — Bucle de animación** (línea ~4612): avance de efemérides J2000, rotación axial calibrada (`1.85 / |T|^0.58` con tope suave `tanh` a `4.8 rad/s`, nubes terrestres a `1.08×`), avance kepleriano calmado de satélites (`0.42 / |T|^0.38`, tope `tanh` a `1.65 rad/s`), seguimiento de cámara, `updateLabels()` y `updateMeasurements()`.

### Jerarquía del grafo 3D por cuerpo

```text
scene
├── orbitGroup (inclinación 3D visual para asteroides y Plutón: rotation.y = orbitNodeRad, rotation.x = visualOrbitInclDeg)
│   ├── orbitLine (LineLoop)
│   └── bodyGroup (posición a lo largo de la órbita en plano XZ local)
│       ├── tiltGroup (oblicuidad axial: rotation.z = axialTiltDeg)
│       │   ├── mesh (esfera o elipsoide con shapeScale)
│       │   ├── cloudsMesh / atmosphere (Tierra)
│       │   └── ringMesh (Saturno, Urano)
│       ├── selectRing / hitMesh
│       └── satellitesGroup (visible según showSatellites)
│           ├── satEquatorialGroup (rotation.z = axialTiltDeg; lunas regulares alineadas con ecuador/anillos)
│           │   └── planeGroup → moonOrbitLine + moonMesh (+ moonHit)
│           └── planeGroup directo (lunas en plano eclíptico o Laplace: Luna, Jápeto, Tritón, irregulares)
└── satSelectRing (anillo compartido orientado a cámara para el satélite seleccionado)
```

---

## 3. Convenciones del código

- **Idioma y formato**: toda la interfaz, nombres visibles y descripciones están en **español (`es-ES`)**. Usar `formatSpanishNumber()`, `formatDistanceKm()`, `formatSatPeriod()`, `formatSatDiameter()` y `formatRotationPeriod()` para mantener comas decimales y separadores de miles consistentes.
- **Sin compilación ni dependencias locales**: mantener todo autocontenido en `sistema-solar.html` salvo solicitud explícita de dividir en módulos. No introducir `npm`/bundlers sin pedirlo.
- **Separación de escala visual vs. datos astronómicos reales**:
  - Las órbitas 3D usan radios comprimidos (`orbitRadius`) e inclinaciones visuales moderadas (`visualOrbitInclDeg` / `visualInclDeg`) cuando las reales perjudicarían la legibilidad.
  - Los cálculos de la herramienta de medición y todas las fichas informativas **deben usar siempre los valores astronómicos reales** (`semiMajorAU`, `meanDistKm`, `inclDeg`, `orbitInclDeg`, `periodDays`, `rotationPeriodDays`).
- **Política de texturas externas (CORS y estabilidad)**:
  - Cargar texturas únicamente desde CDNs con `Access-Control-Allow-Origin: *` y sin limitación agresiva de peticiones simultáneas (priorizar `cdn.jsdelivr.net` fijado a etiquetas/versiones estables como `mrdoob/three.js@r160` o `Stellarium/stellarium@v24.3`).
  - **Evitar** hotlinking directo a `upload.wikimedia.org` (devuelve `HTTP 429` ante descargas simultáneas) o `solarsystemscope.com/textures/download/` (carece de cabecera `ACAO`).
  - Asignar siempre `loadedTex.colorSpace = THREE.SRGBColorSpace` en mapas de color (`map`, `cloudsMap`) y mantener espacio lineal en `normalMap` / `bumpMap`.
  - Mantener siempre la textura procedural inicial como *fallback* sin conexión y hacer `.dispose()` al sustituir texturas temporales (sin liberar `sharedMoonTexture`).
- **Flujo de selección unificado**: cualquier nuevo punto de interacción que seleccione un cuerpo o satélite debe consultar primero `if (handleMeasurePick(entry, satEntry)) return;` antes de abrir la ficha o mover la cámara, para que el modo **↔ Medir** funcione de forma uniforme.
- **Gestión de memoria WebGL**: al eliminar objetos dinámicos (como segmentos de medición), llamar a `scene.remove(...)`, `.geometry.dispose()` y `.material.dispose()`, además de `.remove()` en sus nodos DOM.

---

## 4. Comandos clave

> **Nota del entorno**: en esta máquina Linux están disponibles `python3` y `google-chrome` (`node` no está instalado en el `PATH`).

### Levantar servidor de desarrollo local

```bash
python3 -m http.server 8080
# Abrir: http://localhost:8080/sistema-solar.html
```

### Validación estática de DOM e integridad de datos (Python 3)

```bash
python3 - <<'EOF'
import re
html = open("sistema-solar.html", "r", encoding="utf-8").read()
js = re.search(r'<script type="module">([\s\S]*?)</script>', html).group(1)
ids = re.findall(r'getElementById\([\'"]([^\'"]+)[\'"]\)', js)
missing = [i for i in ids if f'id="{i}"' not in html]
sats = re.findall(r"name:\s*'([^']+)',\s*diameterKm:", js)
print(f"DOM IDs: {len(ids)} (missing: {missing}) | Satellites: {len(sats)}")
assert not missing and len(sats) == 48
EOF
```

### Comprobación de renderizado y errores en Google Chrome headless

```bash
python3 - <<'EOF'
import http.server, socketserver, threading, subprocess

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

httpd = socketserver.TCPServer(("127.0.0.1", 0), Quiet)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
res = subprocess.run([
    "google-chrome", "--headless=new", "--no-sandbox", "--disable-gpu-sandbox",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--enable-logging=stderr", "--v=0", "--virtual-time-budget=5000", "--dump-dom",
    f"http://127.0.0.1:{port}/sistema-solar.html"
], capture_output=True, text=True, timeout=30)
httpd.shutdown()
errs = [l for l in res.stderr.splitlines() if any(k in l for k in ("CONSOLE","ERROR","CORS","Uncaught","SyntaxError","TypeError","404","403","429"))]
print("Exit:", res.returncode, "| Errors:", len(errs), "| Chips:", res.stdout.count('class="planet-chip'), "| Moons:", res.stdout.count('class="moon-label'))
EOF
```

*(Para pruebas interactivas E2E, se puede lanzar Chrome con `--remote-debugging-port=<puerto>` y evaluar expresiones vía CDP `Runtime.evaluate`, como se verificó en esta sesión con el flujo completo de creación y borrado de mediciones).*

---

## 5. Estado del proyecto tras esta sesión

### Completado y verificado
- [x] **Órbitas y velocidades de satélites revisadas**: planos reales corregidos (Luna `5,15°` eclíptica, Febe `4,8°` eclíptica, Jápeto plano de Laplace, Tritón sin apilamiento extremo) y velocidad orbital calmada con orden kepleriano.
- [x] **Satélites 100 % clicables e inspeccionables**: selección desde 3D (con oclusión planetaria), etiquetas flotantes y lista del planeta; ficha completa con diámetro, distancia media al planeta, período, velocidad, inclinación, temperatura, descubrimiento, descripción y cámara de seguimiento individual.
- [x] **4 mayores asteroides del cinturón**: Vesta, Ceres, Palas e Higía con efemérides J2000, órbitas 3D inclinadas y acceso en barra inferior.
- [x] **Plutón y sus 5 lunas**: Plutón (mapa *New Horizons*) + Caronte, Estigia, Nix, Cerbero e Hidra.
- [x] **Mapas reales de superficie**: 8 planetas + Plutón + Ceres + Vesta + 33 satélites naturales verificados con `HTTP 200` y `ACAO: *`.
- [x] **Rotación axial calibrada**: Tierra y resto de planetas con velocidades proporcionales realistas, nubes terrestres avanzando hacia el este y duración del día visible en la ficha.
- [x] **Herramienta de medición de distancias (`↔ Medir`)**: verificada E2E en Chrome headless vía CDP (creación de segmentos planeta-planeta y planeta-satélite, actualización en vivo en línea y tabla, y borrado individual con ocultación automática de la tabla).
- [x] **Documentación**: `README.md` y `AGENTS.md` creados en la raíz.

### Notas técnicas conocidas / posibles mejoras futuras
- Las líneas de órbita 3D son circulares visualmente (con ángulo verdadero de Kepler y excentricidad aplicada a la velocidad angular y al cálculo real de distancias); si en el futuro se quisiera dibujar elipses excéntricas en 3D (especialmente para Mercurio, Palas y Plutón), habrá que actualizar `createOrbitRing` y la posición de `bodyGroup` para usar `r(E) = orbitRadius * (1 - e * cos(E))`.
- Los 15 satélites menores irregulares/interiores sin cartografía de sondas espaciales mantienen textura procedural tintada (`sharedMoonTexture`), lo cual es intencional.
- El archivo `sistema-solar.html` supera las 4.800 líneas; si el proyecto crece significativamente (p. ej. cometas, misiones espaciales, eclipses o vista de constelaciones), conviene modularizarlo en `src/data.js`, `src/textures.js`, `src/measure.js` y `src/main.js` sirviéndolo siempre por HTTP.
