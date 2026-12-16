/**
 * Motor de reacciones químicas y estequiometría (1º de Bachillerato)
 * - Neutralizaciones ácido-base automáticas para cualquier ácido + hidróxido del catálogo
 * - Reacciones clásicas de precipitación, desprendimiento de gases e hidratación de óxidos
 * - Cálculo de reactivo limitante, reactivo sobrante (mol, g, M) y productos formados
 */

(function () {
  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  // Definición de ácidos del catálogo para neutralización automática
  const ACID_META = {
    hf:     { protons: 1, anion: 'F',     anionName: 'Fluoruro',          poly: false },
    hcl:    { protons: 1, anion: 'Cl',    anionName: 'Cloruro',           poly: false },
    hbr:    { protons: 1, anion: 'Br',    anionName: 'Bromuro',           poly: false },
    hi:     { protons: 1, anion: 'I',     anionName: 'Yoduro',            poly: false },
    h2s:    { protons: 2, anion: 'S',     anionName: 'Sulfuro',           poly: false },
    h2se:   { protons: 2, anion: 'Se',    anionName: 'Seleniuro',         poly: false },
    hclo:   { protons: 1, anion: 'ClO',   anionName: 'Hipoclorito',       poly: true },
    hclo2:  { protons: 1, anion: 'ClO2',  anionName: 'Clorito',           poly: true },
    hclo3:  { protons: 1, anion: 'ClO3',  anionName: 'Clorato',           poly: true },
    hclo4:  { protons: 1, anion: 'ClO4',  anionName: 'Perclorato',        poly: true },
    hbro:   { protons: 1, anion: 'BrO',   anionName: 'Hipobromito',       poly: true },
    hbro2:  { protons: 1, anion: 'BrO2',  anionName: 'Bromito',           poly: true },
    hbro3:  { protons: 1, anion: 'BrO3',  anionName: 'Bromato',           poly: true },
    hbro4:  { protons: 1, anion: 'BrO4',  anionName: 'Perbromato',        poly: true },
    hio:    { protons: 1, anion: 'IO',    anionName: 'Hipoyodito',        poly: true },
    hio2:   { protons: 1, anion: 'IO2',   anionName: 'Yodito',            poly: true },
    hio3:   { protons: 1, anion: 'IO3',   anionName: 'Yodato',            poly: true },
    hio4:   { protons: 1, anion: 'IO4',   anionName: 'Peryodato',         poly: true },
    h2so3:  { protons: 2, anion: 'SO3',   anionName: 'Sulfito',           poly: true },
    h2so4:  { protons: 2, anion: 'SO4',   anionName: 'Sulfato',           poly: true },
    h2s2o7: { protons: 2, anion: 'S2O7',  anionName: 'Disulfato',         poly: true },
    h2seo3: { protons: 2, anion: 'SeO3',  anionName: 'Selenito',          poly: true },
    h2seo4: { protons: 2, anion: 'SeO4',  anionName: 'Seleniato',         poly: true },
    hno2:   { protons: 1, anion: 'NO2',   anionName: 'Nitrito',           poly: true },
    hno3:   { protons: 1, anion: 'NO3',   anionName: 'Nitrato',           poly: true },
    h3po3:  { protons: 2, anion: 'HPO3',  anionName: 'Hidrogenofosfito',  poly: true },
    h3po4:  { protons: 3, anion: 'PO4',   anionName: 'Fosfato',           poly: true },
    hpo3:   { protons: 1, anion: 'PO3',   anionName: 'Metafosfato',       poly: true },
    h2co3:  { protons: 2, anion: 'CO3',   anionName: 'Carbonato',         poly: true },
    h4sio4: { protons: 4, anion: 'SiO4',  anionName: 'Ortosilicato',      poly: true },
    h3bo3:  { protons: 3, anion: 'BO3',   anionName: 'Borato',            poly: true },
    h2cro4: { protons: 2, anion: 'CrO4',  anionName: 'Cromato',           poly: true },
    h2cr2o7:{ protons: 2, anion: 'Cr2O7', anionName: 'Dicromato',         poly: true },
    h2mno4: { protons: 2, anion: 'MnO4',  anionName: 'Manganato',         poly: true },
    hmno4:  { protons: 1, anion: 'MnO4',  anionName: 'Permanganato',      poly: true }
  };

  // Definición de hidróxidos del catálogo para neutralización automática
  const BASE_META = {
    lioh:  { metal: 'Li', charge: 1, cationName: 'litio' },
    naoh:  { metal: 'Na', charge: 1, cationName: 'sodio' },
    koh:   { metal: 'K',  charge: 1, cationName: 'potasio' },
    mgoh2: { metal: 'Mg', charge: 2, cationName: 'magnesio' },
    caoh2: { metal: 'Ca', charge: 2, cationName: 'calcio' },
    baoh2: { metal: 'Ba', charge: 2, cationName: 'bario' },
    aloh3: { metal: 'Al', charge: 3, cationName: 'aluminio' },
    feoh2: { metal: 'Fe', charge: 2, cationName: 'hierro(II)' },
    feoh3: { metal: 'Fe', charge: 3, cationName: 'hierro(III)' },
    cuoh2: { metal: 'Cu', charge: 2, cationName: 'cobre(II)' },
    znoh2: { metal: 'Zn', charge: 2, cationName: 'cinc' }
  };

  // Reacciones destacadas adicionales (precipitación, gases, óxidos + agua)
  const CURATED_REACTIONS = [
    {
      reactants: [
        { id: 'agno3', coeff: 1 },
        { id: 'nacl',  coeff: 1 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(226, 232, 240, 0.34)',
      visualEffect: 'precipitate',
      precipitateColor: '#f8fafc',
      products: [
        { formula: 'AgCl', name: 'Cloruro de plata', coeff: 1, state: 's' },
        { formula: 'NaNO3', name: 'Nitrato de sodio', coeff: 1, state: 'ac' }
      ],
      explanation: 'Los iones Ag⁺ y Cl⁻ se combinan formando un precipitado blanco cuajoso e insoluble de cloruro de plata (AgCl↓), ensayo clásico para detectar cloruros.'
    },
    {
      reactants: [
        { id: 'agno3', coeff: 1 },
        { id: 'kcl',   coeff: 1 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(226, 232, 240, 0.34)',
      visualEffect: 'precipitate',
      precipitateColor: '#f8fafc',
      products: [
        { formula: 'AgCl', name: 'Cloruro de plata', coeff: 1, state: 's' },
        { formula: 'KNO3', name: 'Nitrato de potasio', coeff: 1, state: 'ac', catalogId: 'kno3' }
      ],
      explanation: 'Precipita cloruro de plata blanco (AgCl↓) mientras el nitrato de potasio permanece disuelto en fase acuosa.'
    },
    {
      reactants: [
        { id: 'agno3', coeff: 1 },
        { id: 'kbr',   coeff: 1 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(254, 243, 199, 0.30)',
      visualEffect: 'precipitate',
      precipitateColor: '#fef3c7',
      products: [
        { formula: 'AgBr', name: 'Bromuro de plata', coeff: 1, state: 's' },
        { formula: 'KNO3', name: 'Nitrato de potasio', coeff: 1, state: 'ac', catalogId: 'kno3' }
      ],
      explanation: 'Se forma un precipitado amarillo pálido insoluble de bromuro de plata (AgBr↓), compuesto fotosensible usado en fotografía tradicional.'
    },
    {
      reactants: [
        { id: 'agno3', coeff: 1 },
        { id: 'ki',    coeff: 1 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(253, 224, 71, 0.30)',
      visualEffect: 'precipitate',
      precipitateColor: '#fde047',
      products: [
        { formula: 'AgI', name: 'Yoduro de plata', coeff: 1, state: 's' },
        { formula: 'KNO3', name: 'Nitrato de potasio', coeff: 1, state: 'ac', catalogId: 'kno3' }
      ],
      explanation: 'Se forma un precipitado amarillo intenso de yoduro de plata (AgI↓), prácticamente insoluble en agua.'
    },
    {
      reactants: [
        { id: 'cuso4', coeff: 1 },
        { id: 'naoh',  coeff: 2 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(56, 189, 248, 0.38)',
      visualEffect: 'precipitate',
      precipitateColor: '#38bdf8',
      products: [
        { formula: 'Cu(OH)2', name: 'Hidróxido de cobre(II)', coeff: 1, state: 's', catalogId: 'cuoh2' },
        { formula: 'Na2SO4',  name: 'Sulfato de sodio', coeff: 1, state: 'ac', catalogId: 'na2so4' }
      ],
      explanation: 'El sulfato de cobre(II) reacciona con dos moles de NaOH generando un llamativo precipitado azul celeste de Cu(OH)₂↓.'
    },
    {
      reactants: [
        { id: 'cuso4', coeff: 1 },
        { id: 'koh',   coeff: 2 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(56, 189, 248, 0.38)',
      visualEffect: 'precipitate',
      precipitateColor: '#38bdf8',
      products: [
        { formula: 'Cu(OH)2', name: 'Hidróxido de cobre(II)', coeff: 1, state: 's', catalogId: 'cuoh2' },
        { formula: 'K2SO4',   name: 'Sulfato de potasio', coeff: 1, state: 'ac' }
      ],
      explanation: 'Se forma un precipitado gelatinoso azul de hidróxido de cobre(II) y sulfato de potasio disuelto.'
    },
    {
      reactants: [
        { id: 'cucl2', coeff: 1 },
        { id: 'naoh',  coeff: 2 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(56, 189, 248, 0.38)',
      visualEffect: 'precipitate',
      precipitateColor: '#38bdf8',
      products: [
        { formula: 'Cu(OH)2', name: 'Hidróxido de cobre(II)', coeff: 1, state: 's', catalogId: 'cuoh2' },
        { formula: 'NaCl',    name: 'Cloruro de sodio', coeff: 2, state: 'ac', catalogId: 'nacl' }
      ],
      explanation: 'Los cationes Cu²⁺ precipitan como hidróxido de cobre(II) azul celeste (Cu(OH)₂↓) al añadir hidróxido de sodio.'
    },
    {
      reactants: [
        { id: 'fecl3', coeff: 1 },
        { id: 'naoh',  coeff: 3 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(234, 88, 12, 0.36)',
      visualEffect: 'precipitate',
      precipitateColor: '#ea580c',
      products: [
        { formula: 'Fe(OH)3', name: 'Hidróxido de hierro(III)', coeff: 1, state: 's', catalogId: 'feoh3' },
        { formula: 'NaCl',    name: 'Cloruro de sodio', coeff: 3, state: 'ac', catalogId: 'nacl' }
      ],
      explanation: 'Se necesitan 3 moles de NaOH por cada mol de FeCl₃ para precipitar hidróxido de hierro(III) pardo-rojizo (Fe(OH)₃↓).'
    },
    {
      reactants: [
        { id: 'cacl2',  coeff: 1 },
        { id: 'na2co3', coeff: 1 }
      ],
      type: 'Reacción de precipitación',
      liquidTint: 'rgba(241, 245, 249, 0.32)',
      visualEffect: 'precipitate',
      precipitateColor: '#f1f5f9',
      products: [
        { formula: 'CaCO3', name: 'Carbonato de calcio', coeff: 1, state: 's', catalogId: 'caco3' },
        { formula: 'NaCl',  name: 'Cloruro de sodio', coeff: 2, state: 'ac', catalogId: 'nacl' }
      ],
      explanation: 'Intercambio iónico (doble desplazamiento) que precipita carbonato de calcio blanco insoluble (CaCO₃↓, caliza).'
    },
    {
      reactants: [
        { id: 'na2co3', coeff: 1 },
        { id: 'hcl',    coeff: 2 }
      ],
      type: 'Reacción ácido + carbonato (gas CO₂)',
      liquidTint: 'rgba(56, 189, 248, 0.28)',
      visualEffect: 'gas',
      products: [
        { formula: 'NaCl', name: 'Cloruro de sodio', coeff: 2, state: 'ac', catalogId: 'nacl' },
        { formula: 'H2O',  name: 'Agua', coeff: 1, state: 'l', catalogId: 'h2o' },
        { formula: 'CO2',  name: 'Dióxido de carbono', coeff: 1, state: 'g', catalogId: 'co2' }
      ],
      explanation: 'El ácido clorhídrico desplaza al ácido carbónico inestable, que se descompone inmediatamente con fuerte efervescencia desprendiendo gas CO₂↑.'
    },
    {
      reactants: [
        { id: 'nahco3', coeff: 1 },
        { id: 'hcl',    coeff: 1 }
      ],
      type: 'Reacción ácido + bicarbonato (gas CO₂)',
      liquidTint: 'rgba(56, 189, 248, 0.28)',
      visualEffect: 'gas',
      products: [
        { formula: 'NaCl', name: 'Cloruro de sodio', coeff: 1, state: 'ac', catalogId: 'nacl' },
        { formula: 'H2O',  name: 'Agua', coeff: 1, state: 'l', catalogId: 'h2o' },
        { formula: 'CO2',  name: 'Dióxido de carbono', coeff: 1, state: 'g', catalogId: 'co2' }
      ],
      explanation: 'Es la reacción antiácida clásica del bicarbonato sódico con el ácido clorhídrico del estómago: neutraliza el ácido liberando burbujas de CO₂↑.'
    },
    {
      reactants: [
        { id: 'caco3', coeff: 1 },
        { id: 'hcl',   coeff: 2 }
      ],
      type: 'Reacción ácido + carbonato (gas CO₂)',
      liquidTint: 'rgba(56, 189, 248, 0.28)',
      visualEffect: 'gas',
      products: [
        { formula: 'CaCl2', name: 'Cloruro de calcio', coeff: 1, state: 'ac', catalogId: 'cacl2' },
        { formula: 'H2O',   name: 'Agua', coeff: 1, state: 'l', catalogId: 'h2o' },
        { formula: 'CO2',   name: 'Dióxido de carbono', coeff: 1, state: 'g', catalogId: 'co2' }
      ],
      explanation: 'Reacción del mármol o la caliza con ácido clorhídrico: disuelve el carbonato de calcio con intensa efervescencia de CO₂↑.'
    },
    {
      reactants: [
        { id: 'fes', coeff: 1 },
        { id: 'hcl', coeff: 2 }
      ],
      type: 'Desprendimiento de gas (H₂S)',
      liquidTint: 'rgba(234, 179, 8, 0.28)',
      visualEffect: 'gas',
      products: [
        { formula: 'FeCl2', name: 'Cloruro de hierro(II)', coeff: 1, state: 'ac' },
        { formula: 'H2S',   name: 'Sulfuro de hidrógeno', coeff: 1, state: 'g', catalogId: 'h2s' }
      ],
      explanation: 'Método clásico de laboratorio para generar sulfuro de hidrógeno gaseoso (H₂S↑) haciendo reaccionar sulfuro de hierro(II) con HCl.'
    },
    {
      reactants: [
        { id: 'cao', coeff: 1 },
        { id: 'h2o', coeff: 1 }
      ],
      type: 'Hidratación de óxido básico',
      liquidTint: 'rgba(168, 85, 247, 0.30)',
      visualEffect: 'exothermic',
      products: [
        { formula: 'Ca(OH)2', name: 'Hidróxido de calcio', coeff: 1, state: 'ac', catalogId: 'caoh2' }
      ],
      explanation: 'Reacción muy exotérmica conocida como "apagado de la cal": el óxido de calcio (cal viva) absorbe agua formando hidróxido de calcio (cal apagada).'
    },
    {
      reactants: [
        { id: 'so3', coeff: 1 },
        { id: 'h2o', coeff: 1 }
      ],
      type: 'Hidratación de óxido ácido',
      liquidTint: 'rgba(245, 158, 11, 0.32)',
      visualEffect: 'exothermic',
      products: [
        { formula: 'H2SO4', name: 'Ácido sulfúrico', coeff: 1, state: 'ac', catalogId: 'h2so4' }
      ],
      explanation: 'El trióxido de azufre reacciona con el agua formando ácido sulfúrico (proceso clave tanto en la industria química como en la lluvia ácida).'
    }
  ];

  // Presets de ejemplo rápido para el usuario
  const EXAMPLE_PRESETS = [
    { label: 'HCl + NaOH (1:1)',            idA: 'hcl',    mA: 1.0, vA: 1.0, idB: 'naoh',   mB: 0.6, vB: 1.0 },
    { label: 'H₂SO₄ + NaOH (1:2)',          idA: 'h2so4',  mA: 0.8, vA: 1.0, idB: 'naoh',   mB: 1.0, vB: 1.0 },
    { label: 'AgNO₃ + NaCl (Precipitado)',  idA: 'agno3',  mA: 0.5, vA: 1.0, idB: 'nacl',   mB: 0.8, vB: 1.0 },
    { label: 'CuSO₄ + NaOH (Azul ↓)',       idA: 'cuso4',  mA: 0.6, vA: 1.0, idB: 'naoh',   mB: 1.0, vB: 1.0 },
    { label: 'Na₂CO₃ + HCl (Gas CO₂ ↑)',    idA: 'na2co3', mA: 0.5, vA: 1.0, idB: 'hcl',    mB: 1.4, vB: 1.0 },
    { label: 'FeCl₃ + NaOH (1:3 ↓)',        idA: 'fecl3',  mA: 0.4, vA: 1.0, idB: 'naoh',   mB: 1.2, vB: 1.0 }
  ];

  function buildNeutralizationReaction(acidId, baseId, catalogByFormula) {
    const acid = ACID_META[acidId];
    const base = BASE_META[baseId];
    if (!acid || !base) return null;

    const chargeM = base.charge;
    const chargeA = acid.protons;
    const g = gcd(chargeM, chargeA);
    const nM = chargeA / g;
    const nA = chargeM / g;

    const metalPart = `${base.metal}${nM > 1 ? nM : ''}`;
    const anionPart = nA > 1
      ? (acid.poly ? `(${acid.anion})${nA}` : `${acid.anion}${nA}`)
      : acid.anion;
    const saltFormula = `${metalPart}${anionPart}`;
    const saltName = `${acid.anionName} de ${base.cationName}`;

    const coeffAcid = nA;
    const coeffBase = nM;
    const coeffWater = nA * chargeA;

    const matchedCatalog = catalogByFormula.get(saltFormula.toLowerCase());

    return {
      reactants: [
        { id: acidId, coeff: coeffAcid },
        { id: baseId, coeff: coeffBase }
      ],
      type: 'Neutralización ácido-base',
      liquidTint: 'rgba(16, 185, 129, 0.30)',
      visualEffect: 'neutralization',
      products: [
        {
          formula: saltFormula,
          name: saltName,
          coeff: 1,
          state: 'ac',
          catalogId: matchedCatalog ? matchedCatalog.id : null
        },
        {
          formula: 'H2O',
          name: 'Agua',
          coeff: coeffWater,
          state: 'l',
          catalogId: 'h2o'
        }
      ],
      explanation: `Reacción de neutralización completa entre ácido y base: los protones H⁺ del ácido se combinan con los grupos OH⁻ del hidróxido formando agua y la sal ${saltName} (${saltFormula}).`
    };
  }

  function findReaction(compA, compB, catalogByFormula) {
    if (!compA || !compB) return null;

    // 1) Buscar en reacciones destacadas (en cualquier orden A+B o B+A)
    for (const rx of CURATED_REACTIONS) {
      const r0 = rx.reactants[0];
      const r1 = rx.reactants[1];
      if (r0.id === compA.id && r1.id === compB.id) {
        return { ...rx, coeffA: r0.coeff, coeffB: r1.coeff };
      }
      if (r0.id === compB.id && r1.id === compA.id) {
        return { ...rx, coeffA: r1.coeff, coeffB: r0.coeff };
      }
    }

    // 2) Neutralización ácido-base generalizada (A ácido + B base o viceversa)
    if (ACID_META[compA.id] && BASE_META[compB.id]) {
      const rx = buildNeutralizationReaction(compA.id, compB.id, catalogByFormula);
      return { ...rx, coeffA: rx.reactants[0].coeff, coeffB: rx.reactants[1].coeff };
    }
    if (BASE_META[compA.id] && ACID_META[compB.id]) {
      const rx = buildNeutralizationReaction(compB.id, compA.id, catalogByFormula);
      return { ...rx, coeffA: rx.reactants[1].coeff, coeffB: rx.reactants[0].coeff };
    }

    return null;
  }

  /**
   * Ejecuta la mezcla de dos matraces A y B y devuelve el balance estequiométrico completo.
   */
  function simulateMixture(flaskA, flaskB, catalogById, catalogByFormula, elements) {
    const compA = flaskA.compound;
    const compB = flaskB.compound;
    const totalVolume = flaskA.volume + flaskB.volume;
    const fmt = window.ChemDataLoader.formatFormulaHtml;
    const calcMass = (formula) => window.ChemDataLoader.computeMolarMass(formula, elements).total;

    // Caso especial: mismo compuesto en ambos matraces → mezcla/dilución de disoluciones
    if (compA.id === compB.id) {
      const totalMoles = flaskA.moles + flaskB.moles;
      const totalGrams = flaskA.soluteGrams + flaskB.soluteGrams;
      const totalSolventGrams = flaskA.solventGrams + flaskB.solventGrams;
      const finalMolarity = totalVolume > 0 ? totalMoles / totalVolume : 0;
      const finalPercent = (totalGrams + totalSolventGrams) > 0
        ? (totalGrams / (totalGrams + totalSolventGrams)) * 100
        : 0;

      return {
        kind: 'same-solute',
        type: 'Mezcla de disoluciones del mismo soluto',
        equationHtml: `${compA.formulaHtml} (Matraz A) + ${compB.formulaHtml} (Matraz B) → Disolución combinada`,
        totalVolume,
        finalMolarity,
        totalMoles,
        totalGrams,
        finalPercent,
        liquidTint: 'rgba(56, 189, 248, 0.34)',
        mainProductCompound: compA,
        explanation: `Al mezclar dos disoluciones del mismo soluto (${compA.name}) no hay reacción química: se suman los moles de soluto (${totalMoles.toFixed(3)} mol) y los volúmenes (${totalVolume.toFixed(2)} L), obteniéndose una concentración resultante de ${finalMolarity.toFixed(2)} M.`
      };
    }

    // Buscar reacción química
    const rx = findReaction(compA, compB, catalogByFormula);
    if (!rx) {
      return {
        kind: 'no-reaction',
        type: 'Mezcla física sin reacción apreciable',
        equationHtml: `${compA.formulaHtml} (ac) + ${compB.formulaHtml} (ac) → Mezcla de solutos sin reacción`,
        totalVolume,
        liquidTint: 'rgba(148, 163, 184, 0.25)',
        mainProductCompound: null,
        species: [
          {
            formulaHtml: compA.formulaHtml,
            name: compA.name,
            moles: flaskA.moles,
            grams: flaskA.soluteGrams,
            molarity: totalVolume > 0 ? flaskA.moles / totalVolume : 0
          },
          {
            formulaHtml: compB.formulaHtml,
            name: compB.name,
            moles: flaskB.moles,
            grams: flaskB.soluteGrams,
            molarity: totalVolume > 0 ? flaskB.moles / totalVolume : 0
          }
        ],
        explanation: `En disolución acuosa ordinaria, ${compA.name} y ${compB.name} no producen una reacción química completa (no forman precipitado, gas ni neutralización). Ambos solutos simplemente se diluyen en el volumen total de ${totalVolume.toFixed(2)} L.`
      };
    }

    // Balance estequiométrico exacto (Tabla ICE)
    const a = rx.coeffA;
    const b = rx.coeffB;
    const ratioA = flaskA.moles / a;
    const ratioB = flaskB.moles / b;
    const xi = Math.min(ratioA, ratioB); // avance de la reacción (mol)

    const eps = 1e-5;
    let limiting = 'exact'; // 'A' | 'B' | 'exact'
    if (ratioA < ratioB - eps) limiting = 'A';
    else if (ratioB < ratioA - eps) limiting = 'B';

    const reactedA = a * xi;
    const reactedB = b * xi;
    const remMolesA = Math.max(0, flaskA.moles - reactedA);
    const remMolesB = Math.max(0, flaskB.moles - reactedB);

    const remGramsA = remMolesA * flaskA.molarMass;
    const remGramsB = remMolesB * flaskB.molarMass;
    const finalMA = totalVolume > 0 ? remMolesA / totalVolume : 0;
    const finalMB = totalVolume > 0 ? remMolesB / totalVolume : 0;

    const products = rx.products.map((p) => {
      const moles = p.coeff * xi;
      const molarMass = calcMass(p.formula);
      const grams = moles * molarMass;
      const molarity = p.state === 'ac' && totalVolume > 0 ? moles / totalVolume : null;
      const gasLitersCN = p.state === 'g' ? moles * 22.4 : null;
      const catalogCompound = p.catalogId ? catalogById.get(p.catalogId) : catalogByFormula.get(p.formula.toLowerCase());

      return {
        ...p,
        formulaHtml: fmt(p.formula),
        moles,
        molarMass,
        grams,
        molarity,
        gasLitersCN,
        catalogCompound: catalogCompound || null
      };
    });

    // Ecuación química ajustada en HTML
    const coeffStr = (c) => (c > 1 ? `<span class="eq-coeff">${c}</span> ` : '');
    const stateTag = (s) => {
      if (s === 's') return '<span class="eq-state">↓</span>';
      if (s === 'g') return '<span class="eq-state">↑</span>';
      return '';
    };
    const leftEq = `${coeffStr(a)}${compA.formulaHtml} + ${coeffStr(b)}${compB.formulaHtml}`;
    const rightEq = products.map((p) => `${coeffStr(p.coeff)}${p.formulaHtml}${stateTag(p.state)}`).join(' + ');

    const mainProd = products.find((p) => p.catalogCompound && p.formula !== 'H2O') || products.find((p) => p.catalogCompound);

    return {
      kind: 'reaction',
      type: rx.type,
      equationHtml: `${leftEq} → ${rightEq}`,
      explanation: rx.explanation,
      liquidTint: rx.liquidTint || 'rgba(56, 189, 248, 0.30)',
      visualEffect: rx.visualEffect || null,
      precipitateColor: rx.precipitateColor || '#f8fafc',
      totalVolume,
      extent: xi,
      limiting,
      reactantA: {
        compound: compA,
        coeff: a,
        initMoles: flaskA.moles,
        initGrams: flaskA.soluteGrams,
        reactedMoles: reactedA,
        remMoles: remMolesA,
        remGrams: remGramsA,
        finalMolarity: finalMA,
        isLimiting: limiting === 'A'
      },
      reactantB: {
        compound: compB,
        coeff: b,
        initMoles: flaskB.moles,
        initGrams: flaskB.soluteGrams,
        reactedMoles: reactedB,
        remMoles: remMolesB,
        remGrams: remGramsB,
        finalMolarity: finalMB,
        isLimiting: limiting === 'B'
      },
      products,
      mainProductCompound: mainProd ? mainProd.catalogCompound : null
    };
  }

  window.ChemReactions = {
    EXAMPLE_PRESETS,
    simulateMixture
  };
})();
