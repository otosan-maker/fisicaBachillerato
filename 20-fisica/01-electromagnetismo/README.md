# Simulador de Electrostática

Aplicación web estática e interactiva en un único archivo HTML ([`electroestatica.html`](electroestatica.html)) para colocar cargas eléctricas puntuales en un plano cartesiano 2D y medir en tiempo real la **fuerza eléctrica ($\vec{F}$)**, el **vector campo eléctrico ($\vec{E}$)** y el **potencial eléctrico ($V$)** en uno o varios **puntos testigo**.

No requiere dependencias externas, compilación ni servidor backend: funciona directamente desde el navegador y completamente sin conexión.

---

## Qué hace

### 1. Gestión de cargas eléctricas puntuales
- Colocación de cargas positivas (`+`) y negativas (`−`) con un clic sobre el plano cartesiano (coordenadas en metros).
- Valor configurable por defecto al insertar (por defecto $|q| = 2\ \mu\text{C}$) y edición individual en tiempo real mediante deslizador, entrada numérica (en $\mu\text{C}$), coordenadas $(x, y)$ exactas o botón para invertir el signo (`±`).
- Arrastre directo sobre el plano con actualización instantánea de campos, equipotenciales y mediciones.

### 2. Puntos testigo y mediciones físicas
- Colocación de múltiples puntos testigo (`P1`, `P2`, …), cada uno con su propia carga de prueba configurable $q_0$ (por defecto $+1.0\ \mu\text{C}$) y coordenadas $(x, y)$ editables.
- Para cada punto testigo el inspector muestra:
  - **Fuerza eléctrica ($\vec{F} = q_0 \vec{E}$)**: magnitud con prefijos del SI y notación científica, componentes $(F_x, F_y)$ y ángulo de dirección $\theta$.
  - **Campo eléctrico ($\vec{E}$)**: magnitud en $\text{N/C}$ (SI y científica), componentes $(E_x, E_y)$, dirección $\theta$ y vector unitario $\hat{u}$.
  - **Potencial eléctrico ($V$)**: valor escalar con signo en voltios (SI y científica) y energía potencial electrostática $U = q_0 V$ en julios.
  - **Desglose por cada carga**: tabla desplegable con la distancia $r_i$ y las contribuciones individuales $V_i$, $|\vec{E}_i|$ y $|\vec{F}_i|$ de cada carga fuente.
- **Lectura en vivo bajo el cursor**: al mover el puntero sobre el plano se muestran en la barra inferior las coordenadas $(x, y)$ y los valores instantáneos de $V$, $|\vec{E}|$ y $|\vec{F}|$.

### 3. Descomposición de fuerzas por carga y suma vectorial (`Fuerzas por carga + Suma`)
- Botón dedicado (o tecla `F`) que dibuja en cada punto testigo:
  - Las **fuerzas individuales** $\vec{F}_1, \vec{F}_2, \dots$ generadas por cada carga (en rojo las debidas a cargas `+` y en azul las debidas a cargas `−`).
  - La **suma vectorial resultante** $\Sigma\vec{F}$ en verde esmeralda a una **escala lineal común**, garantizando que la suma geométrica sea exacta.
  - **Construcción geométrica punteada**: regla del paralelogramo cuando hay 2 cargas y polígono vectorial punta-con-cola con 3 o más cargas. En puntos de equilibrio muestra `ΣF = 0 N`.
- Las etiquetas flotantes de cada punto testigo seleccionan automáticamente el cuadrante más despejado para no solaparse con los vectores dibujados.

### 4. Capas visuales del plano
- **Campo vectorial**: rejilla de flechas direccionales con intensidad escalada logarítmicamente.
- **Líneas de campo**: trazado numérico por Runge-Kutta de orden 4 (RK4) con marcas direccionales.
- **Potencial / Equipotenciales**: mapa de calor suave de potencial positivo/negativo con curvas equipotenciales suavizadas (destacando la equipotencial $V = 0$ en violeta).
- **Etiquetas**: muestra u oculta las etiquetas flotantes sobre cargas y puntos testigo.
- **Ajustar rejilla (`0.25 m`)**: redondea las posiciones al colocar o arrastrar elementos.

### 5. Configuraciones de ejemplo (presets)
Incluye un selector con escenas precargadas listas para explorar:
- **Dipolo eléctrico (`+ / −`)** *(escena inicial por defecto)*
- **Dos cargas positivas (`+ / +`)**
- **Cuadrupolo eléctrico**
- **Triángulo equilátero**
- **Placas paralelas** (aproximación de condensador)

---

## Modelo físico implementado

Todos los cálculos se realizan internamente en unidades del Sistema Internacional (metros, culombios, newtons, voltios y julios) con la constante de Coulomb:

$$k_e = 8.9875517923 \times 10^9\ \text{N}\cdot\text{m}^2/\text{C}^2$$

Para un sistema de cargas puntuales $q_i$ situadas en $(x_i, y_i)$ evaluado en un punto testigo $(x, y)$ con carga de prueba $q_0$ (siendo $\vec{r}_i = (x - x_i, y - y_i)$ y $r_i = |\vec{r}_i|$):

- **Campo eléctrico total**:
  $$\vec{E} = \sum_i \frac{k_e q_i}{r_i^3}\,\vec{r}_i$$
- **Fuerza electrostática sobre $q_0$**:
  $$\vec{F} = q_0 \vec{E} = \sum_i \vec{F}_i$$
- **Potencial eléctrico** (con referencia $V(\infty) = 0$):
  $$V = \sum_i \frac{k_e q_i}{r_i}$$
- **Energía potencial eléctrica**:
  $$U = q_0 V$$

Cuando un punto testigo se coloca prácticamente encima de una carga ($r_i < 0.04\ \text{m}$), el simulador detecta la singularidad ($r \to 0$) y muestra un aviso en lugar de valores indefinidos.

---

## Estructura del proyecto

```text
.
├── electroestatica.html   # Aplicación web completa (HTML + CSS + JS en un solo archivo)
└── README.md              # Documentación del proyecto
```

---

## Instalación

No requiere instalación de paquetes ni herramientas de compilación. Solo necesitas un navegador web moderno (Chrome, Firefox, Edge o Safari) con soporte para HTML5 Canvas.

Si estás clonando o copiando el directorio, basta con conservar el archivo `electroestatica.html`.

---

## Cómo ejecutarlo

### Opción 1: Apertura directa (recomendada)
Abre [`electroestatica.html`](electroestatica.html) haciendo doble clic desde el explorador de archivos o lanzándolo desde la terminal:

```bash
# Linux
xdg-open electroestatica.html

# macOS
open electroestatica.html
```

También puedes abrirlo directamente en Chrome o Firefox:

```bash
google-chrome electroestatica.html
# o
firefox electroestatica.html
```

### Opción 2: Servidor HTTP local (opcional)
Si prefieres servirlo vía HTTP en tu red local:

```bash
python3 -m http.server 8000
```

Y abre en tu navegador: `http://localhost:8000/electroestatica.html`.

---

## Controles y atajos de teclado

### Ratón / Puntero
- **Clic izquierdo**: selecciona/arrastra elementos (modo `Mover`), o inserta cargas/puntos testigo según la herramienta activa.
- **Arrastrar sobre el fondo** (o **Shift + arrastrar** / botón central): desplaza el plano cartesiano (*pan*).
- **Rueda del ratón**: zoom centrado en el cursor (también disponible con los botones `+`, `−` y `⌖` en la esquina superior derecha del plano).
- **Clic derecho sobre una carga o testigo**: lo elimina directamente.

### Atajos de teclado
| Tecla | Acción |
| :--- | :--- |
| `Esc` | Volver al modo **Mover / Seleccionar** |
| `+` | Cambiar a modo **Colocar Carga +** |
| `-` | Cambiar a modo **Colocar Carga −** |
| `P` | Cambiar a modo **Colocar Punto testigo** |
| `F` | Activar o desactivar **Fuerzas por carga + Suma** |
| `Supr` / `Backspace` | Eliminar la carga o punto testigo seleccionado |
