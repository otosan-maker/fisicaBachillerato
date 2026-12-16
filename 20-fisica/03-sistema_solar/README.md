# Sistema Solar 3D — Simulador Interactivo

Simulador astronómico interactivo en 3D del Sistema Solar construido en un único archivo autocontenido ([sistema-solar.html](sistema-solar.html)) con **HTML5**, **CSS3** y **Three.js (WebGL)**. Incluye efemérides aproximadas **J2000.0**, texturas reales basadas en misiones espaciales de la NASA/USGS, **48 satélites naturales interactivos**, los **4 cuerpos más grandes del cinturón principal de asteroides**, **Plutón y sus 5 lunas**, y una **herramienta de medición de distancias astronómicas en tiempo real**.

---

## Características principales

### 1. Cuerpos celestes y órbitas 3D
- **El Sol**: superficie de plasma animada mediante shader GLSL procedural y corona solar aditiva multicapa.
- **Los 8 planetas**: Mercurio, Venus, Tierra (con atmósfera Fresnel y capa de nubes independiente), Marte, Júpiter, Saturno (con anillos multibanda y divisiones de Cassini/Encke), Urano (con anillos tenues e inclinación axial de `97,8°`) y Neptuno.
- **Cinturón principal de asteroides**:
  - Cinturón de 1.100 asteroides instanciados entre Marte y Júpiter.
  - Los **4 objetos más grandes del cinturón** como cuerpos seleccionables con órbitas 3D inclinadas y efemérides J2000: **Vesta**, **Ceres** (planeta enano), **Palas** e **Higía**.
- **Plutón (Cinturón de Kuiper)**: órbita 3D inclinada, rotación retrógrada e inclinación axial de `122,5°`, acompañado de sus **5 lunas** (**Caronte**, **Estigia**, **Nix**, **Cerbero** e **Hidra**).
- **48 satélites naturales interactivos**:
  - Tierra (1), Marte (2), Júpiter (10 mayores), Saturno (10 mayores), Urano (10 mayores), Neptuno (10 mayores) y Plutón (5).
  - **Planos orbitales corregidos**: la Luna y Febe orbitan respecto a la eclíptica (`5,15°` y `4,8°` retrógrada), Jápeto en su plano de Laplace entre los anillos de Saturno y la eclíptica, las lunas regulares alineadas con el plano ecuatorial y los anillos de su planeta, y los satélites irregulares exteriores con inclinación visual suavizada manteniendo siempre su inclinación real exacta en la ficha.
  - **Velocidades orbitales calibradas**: ordenadas según la 3.ª ley de Kepler (lunas interiores más rápidas que las exteriores) con una escala visual fluida que evita parpadeos, respeta el sentido retrógrado `(R)` y permite seleccionarlas cómodamente en 3D.

### 2. Texturas reales de superficie (proyección equirectangular 2:1)
Las superficies utilizan mapas reales cargados vía CDN con `CORS` habilitado (`cdn.jsdelivr.net`), filtrado anisotrópico y respaldo procedural instantáneo (para mostrar los cuerpos al instante sin pantallas negras y seguir funcionando si falla alguna descarga):
- **Todos los planetas + Plutón**: Mercurio (+ relieve), Venus (+ relieve), Tierra (2K + mapa de normales 2K + nubes reales PNG), Marte (+ relieve), Júpiter, Saturno, Urano, Neptuno y Plutón (mapa *New Horizons*).
- **Cinturón de asteroides**: mapas reales de la misión *NASA Dawn* para **Ceres** y **Vesta** (Palas e Higía usan texturas procedurales detalladas).
- **33 satélites con mapas reales** (carga diferida al activar los satélites): Luna, Fobos, Deimos, Metis, Amaltea, Tebe, Ío, Europa, Ganimedes, Calisto, las 10 lunas de Saturno (Jano, Mimas, Encélado, Tetis, Dione, Rea, Titán, Hiperión, Jápeto y Febe), Puck, Miranda, Ariel, Umbriel, Titania, Oberón, Larisa, Proteo, Tritón, Nereida, Caronte, Nix e Hidra.

### 3. Simulación temporal y rotación axial
- **Efemérides J2000.0**: cálculo de la longitud heliocéntrica verdadera mediante la ecuación de Kepler para la fecha actual o cualquier fecha elegida en el selector de calendario (con botón **Hoy**).
- **Control de velocidad logarítmico**: desde `0,01×` (`7,2 h/s`) hasta `50×` (`~4,1 años/s`), más pausa/reanudación instantánea.
- **Rotación axial proporcional**: refleja el orden real de velocidades de giro (gigantes gaseosos más rápidos, Tierra y Marte en torno a 24 h, Plutón más lento, Mercurio y Venus retrógrado muy lentos) con las nubes terrestres desplazándose ligeramente hacia el este respecto a la superficie.

### 4. Interacción, fichas informativas y cámara
- **Selección múltiple**: haz clic directamente sobre cualquier planeta, asteroide, planeta enano o satélite en 3D (con comprobación de oclusión planetaria), en sus etiquetas flotantes, en la barra rápida inferior o en la lista de satélites del panel lateral.
- **Ficha de características**:
  - Para **planetas, asteroides y planetas enanos**: diámetro y tamaño relativo, distancia al Sol (`km` y `UA`), período orbital, velocidad orbital, duración del día (`rotación`), temperatura media, lunas y lista interactiva de satélites.
  - Para **satélites**: diámetro (comparado con la Luna/Tierra), distancia media al planeta (`km` y múltiplos del radio del planeta), período orbital, velocidad orbital y sentido (prógrado/retrógrado), inclinación orbital real y plano de referencia, temperatura media, año/descubridor y descripción.
- **Modos de cámara**: **Enfocar planeta / planeta enano / asteroide**, **Enfocar satélite** individual, **Seguir sistema de satélites** (desde la ficha o el menú rápido inferior) y **Vista general**.

### 5. Herramienta de medición de distancias (`↔ Medir`)
- Permite seleccionar dos cuerpos cualesquiera (Sol, planetas, asteroides, Plutón o satélites) para trazar una **línea 3D** entre ambos.
- Muestra la **distancia astronómica real en tiempo real** (en `km`, `M km`, `UA` y tiempo-luz) tanto en una **etiqueta sobre el punto medio de la línea** como en la tabla flotante **Distancias medidas**, que aparece automáticamente al crear el primer segmento.
- Cada fila incluye un **icono de papelera** para eliminar individualmente ese segmento (junto con su línea y etiqueta 3D), resaltado interactivo al pasar el cursor, botón **`+ Nuevo`** y **`Limpiar`**.

---

## Estructura del proyecto

```text
.
├── sistema-solar.html   # Aplicación web 3D completa (HTML + CSS + JS/Three.js)
└── README.md            # Documentación del proyecto
```

---

## Requisitos e instalación

No es necesario instalar dependencias ni compilar el proyecto. Solo necesitas:

1. Un **navegador web moderno** compatible con **WebGL** y **ES Modules / Import Maps** (Google Chrome, Mozilla Firefox, Microsoft Edge o Safari actualizados).
2. **Conexión a internet** para descargar Three.js (`v0.160.0`) y las texturas planetarias desde `cdn.jsdelivr.net`.

Si quieres clonar o descargar el proyecto en tu equipo:

```bash
git clone <url-del-repositorio>
cd <directorio-del-proyecto>
```

---

## Cómo ejecutarlo

### Opción 1: Servidor HTTP local (recomendado)

Levantar un servidor estático local evita restricciones de seguridad de los navegadores con el protocolo `file://`:

- **Con Python 3**:
  ```bash
  python3 -m http.server 8080
  ```
- **Con Node.js**:
  ```bash
  npx serve -l 8080 .
  ```
- **Con VS Code**: instala la extensión *Live Server*, haz clic derecho en `sistema-solar.html` y selecciona **Open with Live Server**.

Después, abre en tu navegador:

```text
http://localhost:8080/sistema-solar.html
```

### Opción 2: Apertura directa

También puedes abrir el archivo `sistema-solar.html` directamente haciendo doble clic sobre él desde el explorador de archivos (los recursos externos se cargan desde `cdn.jsdelivr.net` con cabeceras CORS habilitadas).

---

## Controles y atajos

| Acción | Control |
| --- | --- |
| Rotar cámara | Arrastrar con botón izquierdo |
| Acercar / alejar zoom | Rueda del ratón |
| Desplazar cámara | Arrastrar con botón derecho |
| Ver datos de un cuerpo o satélite | Clic en 3D, en su etiqueta, en la barra inferior o en la lista de satélites |
| Pausar / reanudar simulación | Botón **Pausar** o tecla `Espacio` |
| Mostrar / ocultar satélites | Botón **Satélites** o menú **Seguir satélites ▴** |
| Medir distancia entre dos objetos | Botón **↔ Medir** → seleccionar 1.er y 2.º objeto |
| Cancelar medición / cerrar ficha | Tecla `Esc` |
| Volver a la vista general | Botón **Centrar** o **Vista general** |

---

## Resumen de cambios desarrollados en esta sesión

1. **Revisión de órbitas y satélites interactivos**: corrección de planos orbitales (Luna, Febe, Jápeto, Tritón e irregulares), calibración de velocidades keplerianas y fichas interactivas completas para todos los satélites con seguimiento individual en cámara.
2. **Cinturón principal de asteroides**: incorporación de **Vesta**, **Ceres**, **Palas** e **Higía** con efemérides J2000, órbitas 3D inclinadas y selección rápida en la barra inferior.
3. **Plutón y su sistema de lunas**: incorporación de **Plutón** junto a **Caronte**, **Estigia**, **Nix**, **Cerbero** e **Hidra**.
4. **Mapas reales de superficie**: integración de texturas equirectangulares reales (y mapas de relieve/nubes) para todos los planetas, Plutón, Ceres, Vesta y 33 satélites naturales.
5. **Calibración de rotación axial**: ajuste de velocidades de rotación planetaria y desplazamiento de las nubes terrestres, añadiendo la duración del día en la ficha de cada cuerpo.
6. **Medición de distancias**: nuevo modo **↔ Medir** con líneas 3D dinámicas, etiquetas de distancia sobre la línea y tabla flotante con borrado individual por segmento.

---

## Fuentes y atribución

- Motor 3D: [Three.js](https://threejs.org/) (`v0.160.0`, licencia MIT).
- Texturas planetarias y de satélites (basadas en datos de NASA/JPL/USGS): [Three.js Examples](https://github.com/mrdoob/three.js), [Stellarium](https://github.com/Stellarium/stellarium), [CelestiaContent](https://github.com/CelestiaProject/CelestiaContent) y [threex.planets](https://github.com/jeromeetienne/threex.planets), servidas a través de [jsDelivr](https://www.jsdelivr.com/).
- Elementos orbitales y parámetros físicos: efemérides aproximadas J2000.0 y hojas de datos planetarios de NASA/JPL.
