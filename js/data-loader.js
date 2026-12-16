/**
 * Cargador de datos químicos desde data/compuestos.json
 * - Auto-formatea subíndices HTML (H2SO4 → H<sub>2</sub>SO<sub>4</sub>) si se omite formulaHtml
 * - Permite definir la geometría 3D con atoms/bonds explícitos o mediante geometryPreset
 */

(function () {
  function formatFormulaHtml(formula) {
    return String(formula || '').replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>');
  }

  /**
   * Analiza una fórmula química (incluidos paréntesis como Ca(OH)2 o Fe2(SO4)3)
   * y devuelve un mapa ordenado { elemento -> número de átomos }.
   */
  function parseFormulaComposition(formula) {
    const str = String(formula || '').trim();
    const stack = [new Map()];
    let i = 0;

    while (i < str.length) {
      const ch = str[i];
      if (ch === '(' || ch === '[') {
        stack.push(new Map());
        i++;
      } else if (ch === ')' || ch === ']') {
        i++;
        let numStr = '';
        while (i < str.length && /\d/.test(str[i])) {
          numStr += str[i++];
        }
        const mult = numStr ? parseInt(numStr, 10) : 1;
        const group = stack.pop() || new Map();
        const top = stack[stack.length - 1];
        group.forEach((cnt, el) => {
          top.set(el, (top.get(el) || 0) + cnt * mult);
        });
      } else if (/[A-Z]/.test(ch)) {
        let el = ch;
        i++;
        while (i < str.length && /[a-z]/.test(str[i])) {
          el += str[i++];
        }
        let numStr = '';
        while (i < str.length && /\d/.test(str[i])) {
          numStr += str[i++];
        }
        const count = numStr ? parseInt(numStr, 10) : 1;
        const top = stack[stack.length - 1];
        top.set(el, (top.get(el) || 0) + count);
      } else {
        i++;
      }
    }

    return stack[0];
  }

  /**
   * Calcula la masa molar exacta (g/mol) y el desglose por elemento usando CHEM_ELEMENTS.
   */
  function computeMolarMass(formula, elementsMap) {
    const els = elementsMap || window.CHEM_ELEMENTS || {};
    const comp = parseFormulaComposition(formula);
    let total = 0;
    const breakdown = [];

    comp.forEach((count, symbol) => {
      const info = els[symbol];
      const atomicMass = info && typeof info.mass === 'number' ? info.mass : 0;
      const subtotal = atomicMass * count;
      total += subtotal;
      breakdown.push({
        symbol,
        name: info ? info.name : symbol,
        color: info ? info.color : '#cbd5e1',
        count,
        atomicMass,
        subtotal
      });
    });

    return { total, breakdown };
  }

  function buildRockSaltBlock(cation, anion, spacing = 2.1) {
    const half = spacing / 2;
    const atoms = [];
    const bonds = [];
    const indexMap = {};
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          const el = (ix + iy + iz) % 2 === 0 ? cation : anion;
          const idx = atoms.length;
          indexMap[`${ix},${iy},${iz}`] = idx;
          atoms.push({ el, pos: [ix === 0 ? -half : half, iy === 0 ? -half : half, iz === 0 ? -half : half] });
        }
      }
    }
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          const a = indexMap[`${ix},${iy},${iz}`];
          if (ix === 0) bonds.push([a, indexMap[`1,${iy},${iz}`], 0]);
          if (iy === 0) bonds.push([a, indexMap[`${ix},1,${iz}`], 0]);
          if (iz === 0) bonds.push([a, indexMap[`${ix},${iy},1`], 0]);
        }
      }
    }
    return { atoms, bonds };
  }

  function expandGeometryPreset(preset) {
    if (!preset || !preset.type) return null;
    switch (preset.type) {
      case 'rockSalt':
        return buildRockSaltBlock(preset.cation, preset.anion, preset.spacing || 2.1);

      case 'diatomic': {
        const half = (preset.dist || 1.4) / 2;
        return {
          atoms: [
            { el: preset.elA, pos: [-half, 0, 0] },
            { el: preset.elB, pos: [half, 0, 0] }
          ],
          bonds: [[0, 1, preset.order ?? 1]]
        };
      }

      case 'linear': {
        const d = preset.dist || 1.5;
        return {
          atoms: [
            { el: preset.center, pos: [0, 0, 0] },
            { el: preset.side, pos: [-d, 0, 0] },
            { el: preset.side, pos: [d, 0, 0] }
          ],
          bonds: [[0, 1, preset.order ?? 1], [0, 2, preset.order ?? 1]]
        };
      }

      case 'bent': {
        const d = preset.dist || 1.3;
        const halfRad = (((preset.angleDeg || 105) / 2) * Math.PI) / 180;
        const x = d * Math.sin(halfRad);
        const y = d * Math.cos(halfRad);
        return {
          atoms: [
            { el: preset.center, pos: [0, y * 0.45, 0] },
            { el: preset.side, pos: [-x, -y * 0.55, 0] },
            { el: preset.side, pos: [x, -y * 0.55, 0] }
          ],
          bonds: [[0, 1, preset.order ?? 1], [0, 2, preset.order ?? 1]]
        };
      }

      case 'trigonalPlanar': {
        const d = preset.dist || 1.45;
        const h = d * Math.sin(Math.PI / 3);
        const w = d * Math.cos(Math.PI / 3);
        return {
          atoms: [
            { el: preset.center, pos: [0, 0, 0] },
            { el: preset.side, pos: [0, d, 0] },
            { el: preset.side, pos: [-h, -w, 0] },
            { el: preset.side, pos: [h, -w, 0] }
          ],
          bonds: [[0, 1, preset.order ?? 1], [0, 2, preset.order ?? 1], [0, 3, preset.order ?? 1]]
        };
      }

      case 'tetrahedral': {
        const c = (preset.dist || 1.45) / Math.sqrt(3);
        return {
          atoms: [
            { el: preset.center, pos: [0, 0, 0] },
            { el: preset.side, pos: [c, c, c] },
            { el: preset.side, pos: [-c, -c, c] },
            { el: preset.side, pos: [-c, c, -c] },
            { el: preset.side, pos: [c, -c, -c] }
          ],
          bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]
        };
      }

      case 'hydroxide': {
        const m = preset.metal;
        const count = preset.count || 1;
        if (count === 1) {
          return {
            atoms: [{ el: m, pos: [-1.62, 0, 0] }, { el: 'O', pos: [0.46, 0, 0] }, { el: 'H', pos: [1.50, 0, 0] }],
            bonds: [[0, 1, 0], [1, 2, 1]]
          };
        }
        if (count === 2) {
          return {
            atoms: [
              { el: m, pos: [0, 0, 0] },
              { el: 'O', pos: [-1.88, 0, 0] }, { el: 'H', pos: [-2.88, 0.24, 0] },
              { el: 'O', pos: [1.88, 0, 0] },  { el: 'H', pos: [2.88, -0.24, 0] }
            ],
            bonds: [[0, 1, 0], [1, 2, 1], [0, 3, 0], [3, 4, 1]]
          };
        }
        return {
          atoms: [
            { el: m, pos: [0, 0, 0] },
            { el: 'O', pos: [0, 1.78, 0] },       { el: 'H', pos: [0.68, 2.52, 0.30] },
            { el: 'O', pos: [-1.54, -0.89, 0] },  { el: 'H', pos: [-2.42, -0.85, -0.40] },
            { el: 'O', pos: [1.54, -0.89, 0] },   { el: 'H', pos: [1.76, -1.81, 0.35] }
          ],
          bonds: [[0, 1, 0], [1, 2, 1], [0, 3, 0], [3, 4, 1], [0, 5, 0], [5, 6, 1]]
        };
      }

      default:
        return null;
    }
  }

  function hydrateChemistryPayload(raw) {
    if (!raw || !raw.elements || !Array.isArray(raw.topics)) {
      throw new Error('Formato inválido en data/compuestos.json (faltan "elements" o "topics").');
    }

    const topics = raw.topics.map((topic) => ({
      ...topic,
      compounds: (topic.compounds || []).map((c) => {
        const compound = { ...c };

        if (!compound.formulaHtml && compound.formula) {
          compound.formulaHtml = formatFormulaHtml(compound.formula);
        }

        if ((!compound.atoms || !compound.atoms.length) && compound.geometryPreset) {
          const generated = expandGeometryPreset(compound.geometryPreset);
          if (generated) {
            compound.atoms = generated.atoms;
            compound.bonds = generated.bonds;
          }
        }

        if (Array.isArray(compound.distractors)) {
          compound.distractors = compound.distractors.map((d) => ({
            ...d,
            formulaHtml: d.formulaHtml || (d.formula ? formatFormulaHtml(d.formula) : undefined)
          }));
        }

        return compound;
      })
    }));

    window.CHEM_ELEMENTS = raw.elements;
    window.CHEM_TOPICS = topics;
    window.CHEM_META = raw.meta || {};
    return { elements: raw.elements, topics, meta: raw.meta || {} };
  }

  async function loadChemistryData(url = 'data/compuestos.json') {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`No se pudo cargar ${url} (HTTP ${response.status}).`);
    }
    const raw = await response.json();
    return hydrateChemistryPayload(raw);
  }

  window.ChemDataLoader = {
    formatFormulaHtml,
    parseFormulaComposition,
    computeMolarMass,
    hydrateChemistryPayload,
    loadChemistryData
  };
})();
