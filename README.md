# Química 1º Bachillerato — Visor Molecular 3D y Tests

Aplicación web interactiva con HTML, CSS, JavaScript y Three.js para estudiar formulación y geometría molecular de **Química Inorgánica (1º de Bachillerato)**.

## Cómo ejecutarla

Al leer los compuestos desde el archivo externo `data/compuestos.json`, lo más cómodo es abrirla con un servidor local:

```bash
python3 -m http.server 8766
```

Y abrir `http://localhost:8766` en el navegador. (Si abres `index.html` directamente como archivo local `file://` y el navegador bloquea la lectura automática del JSON, aparecerá un botón para seleccionar `data/compuestos.json`).

## Cómo añadir más compuestos en `data/compuestos.json`

Todos los elementos, temas, compuestos y trampas de los tests viven en `data/compuestos.json`.

Para añadir un compuesto nuevo dentro de la lista `"compounds"` de cualquier tema:
- `formulaHtml` es opcional (se generan los subíndices automáticamente desde `formula`).
- Puedes escribir las coordenadas exactas (`atoms` y `bonds`) **o** usar un `geometryPreset` (`rockSalt`, `diatomic`, `linear`, `bent`, `trigonalPlanar`, `tetrahedral`, `hydroxide`).
- Puedes añadir un array opcional `distractors` con respuestas muy parecidas (por ejemplo, un sulfito cuando preguntas por un sulfato) para hacer los tests más exigentes:

```json
{
  "id": "k2so4",
  "group": "Oxosales neutras (carbonatos, sulfatos, nitratos y fosfatos)",
  "formula": "K2SO4",
  "name": "Sulfato de potasio",
  "iupacComposition": "Tetraoxidosulfato de dipotasio",
  "iupacOther": "Sal potásica del ácido sulfúrico",
  "bondType": "Oxosal iónica (anión SO₄²⁻)",
  "geometry": "Anión SO₄²⁻ tetraédrico + 2 K⁺",
  "oxidationStates": "K (+1), S (+6), O (−2)",
  "molarMass": "174,26 g/mol",
  "description": "Sal neutra muy utilizada como fertilizante potásico sin cloruros.",
  "distractors": [
    { "formula": "K2SO3", "name": "Sulfito de potasio" },
    { "formula": "KHSO4", "name": "Hidrogenosulfato de potasio" },
    { "formula": "KSO4" }
  ],
  "atoms": [
    { "el": "S",  "pos": [0, 0, 0] },
    { "el": "O",  "pos": [0, 1.15, 0.96] },
    { "el": "O",  "pos": [0, 1.15, -0.96] },
    { "el": "O",  "pos": [-1.15, -0.96, 0] },
    { "el": "O",  "pos": [1.15, -0.96, 0] },
    { "el": "K",  "pos": [-2.75, -0.20, 0] },
    { "el": "K",  "pos": [2.75, -0.20, 0] }
  ],
  "bonds": [[0,1,2],[0,2,2],[0,3,1],[0,4,1],[3,5,0],[4,6,0]]
}
```
