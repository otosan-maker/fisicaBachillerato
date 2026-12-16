/**
 * Controlador de la página molaridad.html
 * - Gestiona dos matraces paralelos (A y B) con sliders acoplados en tiempo real:
 *   Molaridad (M), Porcentaje en masa (% m/m), Masa de soluto (g),
 *   Masa de disolvente (g) y Volumen (L), además de molalidad, g/L, fracción molar y moles.
 * - Muestra la molécula 3D giratoria dentro de cada matraz Erlenmeyer con nivel de líquido dinámico.
 * - Al pulsar «Mezclar y hacer reaccionar», calcula la reacción ajustada, reactivo limitante y sobrante.
 */

(function () {
  const WATER_MOLAR_MASS = 18.015;

  function fmtNum(val, decimals = 2) {
    if (!Number.isFinite(val)) return '0';
    return val.toFixed(decimals).replace('.', ',');
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  // Color visual aproximado de la disolución acuosa según el compuesto
  function getSolutionColor(compound) {
    if (!compound) return { r: 56, g: 189, b: 248 };
    const id = compound.id;
    if (id === 'cuso4' || id === 'cucl2' || id === 'cuoh2') return { r: 14, g: 165, b: 233 };
    if (id === 'kmno4' || id === 'hmno4') return { r: 192, g: 38, b: 211 };
    if (id === 'k2cr2o7' || id === 'h2cr2o7') return { r: 249, g: 115, b: 22 };
    if (id === 'h2cro4') return { r: 234, g: 179, b: 8 };
    if (id === 'fecl3' || id === 'feoh3' || id === 'fe2o3') return { r: 217, g: 119, b: 6 };
    if (id === 'h2mno4') return { r: 16, g: 185, b: 129 };
    if (compound.formula.startsWith('H') && id !== 'h2o') return { r: 245, g: 158, b: 11 };
    if (compound.formula.includes('OH')) return { r: 168, g: 85, b: 247 };
    return { r: 56, g: 189, b: 248 };
  }

  class SolutionFlaskPanel {
    constructor(slotKey, catalogById, topics, elements, onChange) {
      this.slot = slotKey; // 'A' | 'B'
      this.catalogById = catalogById;
      this.topics = topics;
      this.elements = elements;
      this.onChange = onChange || (() => {});

      // Estado físico-químico de la disolución
      this.compound = null;
      this.molarMass = 36.46;
      this.molarMassBreakdown = [];
      this.volume = 1.0;        // L (0.10 – 2.50 L)
      this.molarity = 1.0;      // mol/L (0.05 – 5.00 M)
      this.moles = 1.0;         // mol
      this.soluteGrams = 36.46; // g
      this.solventGrams = 1000; // g (aprox. 1000 g/L de agua)
      this.percentMass = 3.52;  // % m/m
      this.lockedGroup = 'solute'; // 'concentration' | 'solute' | 'volume'

      this._cacheDom();
      this._populateSelect();
      this.viewer = new window.MoleculeViewer3D(this.dom.viewer3d);
      this.viewer.setAutoRotate(true);
      this._bindEvents();
      this.setLockedGroup(this.lockedGroup);
    }

    _cacheDom() {
      const s = this.slot;
      const slidersPanel = document.getElementById(`slidersPanel${s}`);
      this.dom = {
        select: document.getElementById(`selectCompound${s}`),
        formulaBadge: document.getElementById(`flaskFormula${s}`),
        molarMassVal: document.getElementById(`molarMassVal${s}`),
        molarMassBreak: document.getElementById(`molarMassBreak${s}`),
        viewer3d: document.getElementById(`flaskViewer${s}`),
        liquidRect: document.getElementById(`flaskLiquidRect${s}`),
        liquidWave: document.getElementById(`flaskLiquidWave${s}`),
        volBadge: document.getElementById(`flaskVolBadge${s}`),
        molarityBadge: document.getElementById(`flaskMolarityBadge${s}`),

        slidersPanel,
        lockStatus: document.getElementById(`lockStatus${s}`),
        lockRadios: Array.from(document.querySelectorAll(`input[name="lockGroup${s}"]`)),
        lockPairBtns: slidersPanel ? Array.from(slidersPanel.querySelectorAll('.lock-pair-badge')) : [],
        sliderRows: slidersPanel ? Array.from(slidersPanel.querySelectorAll('.slider-row[data-lock-group]')) : [],

        sliderMolarity: document.getElementById(`sliderMolarity${s}`),
        valMolarity: document.getElementById(`valMolarity${s}`),

        sliderPercent: document.getElementById(`sliderPercent${s}`),
        valPercent: document.getElementById(`valPercent${s}`),

        sliderMoles: document.getElementById(`sliderMoles${s}`),
        valMoles: document.getElementById(`valMoles${s}`),

        sliderSolute: document.getElementById(`sliderSolute${s}`),
        valSolute: document.getElementById(`valSolute${s}`),

        sliderSolvent: document.getElementById(`sliderSolvent${s}`),
        valSolvent: document.getElementById(`valSolvent${s}`),

        sliderVolume: document.getElementById(`sliderVolume${s}`),
        valVolume: document.getElementById(`valVolume${s}`),

        metricTotalMass: document.getElementById(`metricTotalMass${s}`),
        metricGL: document.getElementById(`metricGL${s}`),
        metricMolality: document.getElementById(`metricMolality${s}`),
        metricX: document.getElementById(`metricX${s}`),
        metricDensity: document.getElementById(`metricDensity${s}`)
      };
    }

    _populateSelect() {
      this.dom.select.innerHTML = '';
      this.topics.forEach((topic) => {
        const group = document.createElement('optgroup');
        group.label = topic.title;
        topic.compounds.forEach((c) => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.textContent = `${c.formula} — ${c.name}`;
          group.appendChild(opt);
        });
        this.dom.select.appendChild(group);
      });
    }

    _bindEvents() {
      this.dom.select.addEventListener('change', (e) => {
        this.setCompound(e.target.value, { keepMolarityAndVolume: true });
      });

      this.dom.lockRadios.forEach((radio) => {
        radio.addEventListener('change', (e) => {
          if (e.target.checked) {
            this.setLockedGroup(e.target.value);
          }
        });
      });

      this.dom.lockPairBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-lock-target');
          if (target) this.setLockedGroup(target);
        });
      });

      this.dom.sliderMolarity.addEventListener('input', (e) => {
        this.updateFromMolarity(parseFloat(e.target.value));
      });

      this.dom.sliderPercent.addEventListener('input', (e) => {
        this.updateFromPercent(parseFloat(e.target.value));
      });

      this.dom.sliderMoles.addEventListener('input', (e) => {
        this.updateFromMoles(parseFloat(e.target.value));
      });

      this.dom.sliderSolute.addEventListener('input', (e) => {
        this.updateFromSoluteGrams(parseFloat(e.target.value));
      });

      this.dom.sliderSolvent.addEventListener('input', (e) => {
        this.updateFromSolventGrams(parseFloat(e.target.value));
      });

      this.dom.sliderVolume.addEventListener('input', (e) => {
        this.updateFromVolume(parseFloat(e.target.value));
      });
    }

    setLockedGroup(group) {
      if (!['concentration', 'solute', 'volume'].includes(group)) return;
      this.lockedGroup = group;

      this.dom.lockRadios.forEach((radio) => {
        radio.checked = radio.value === group;
      });

      const statusLabels = {
        concentration: 'Fijo: Concentración (M, %)',
        solute: 'Fijo: Soluto (n, m)',
        volume: 'Fijo: Volumen (V, agua)'
      };
      if (this.dom.lockStatus) {
        this.dom.lockStatus.textContent = statusLabels[group];
      }

      this.dom.sliderRows.forEach((row) => {
        const isLocked = row.getAttribute('data-lock-group') === group;
        row.classList.toggle('is-locked', isLocked);
        const slider = row.querySelector('input[type="range"]');
        if (slider) {
          slider.disabled = isLocked;
          slider.title = isLocked
            ? 'Parámetro fijado: selecciona otro parámetro para poder modificar este'
            : '';
        }
      });
    }

    setCompound(compoundId, options = {}) {
      const { keepMolarityAndVolume = true, molarity = null, volume = null } = options;
      const comp = this.catalogById.get(compoundId);
      if (!comp) return;

      this.compound = comp;
      this.dom.select.value = comp.id;

      const calc = window.ChemDataLoader.computeMolarMass(comp.formula, this.elements);
      this.molarMass = calc.total > 0 ? calc.total : 50;
      this.molarMassBreakdown = calc.breakdown;

      // Ajustar rango dinámico del slider de masa de soluto según la masa molar del compuesto
      const maxSolute = Math.max(200, Math.ceil((5.0 * 2.5 * this.molarMass) / 50) * 50);
      this.dom.sliderSolute.max = String(maxSolute);

      if (volume !== null) this.volume = clamp(volume, 0.1, 2.5);
      if (molarity !== null) this.molarity = clamp(molarity, 0.05, 5.0);

      if (keepMolarityAndVolume) {
        this.solventGrams = this.volume * 1000;
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
        this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      }

      this.viewer.loadCompound(comp);
      this.render();
      this.onChange();
    }

    // 1) Cambia Molaridad (M)
    updateFromMolarity(M) {
      if (this.lockedGroup === 'concentration') return;
      const targetM = clamp(M, 0.05, 5.0);
      if (this.lockedGroup === 'solute') {
        // Soluto fijo: ajustar volumen y agua para alcanzar la molaridad deseada
        this.volume = clamp(this.moles / targetM, 0.1, 2.5);
        this.solventGrams = this.volume * 1000;
        this.molarity = this.moles / this.volume;
      } else {
        // Volumen fijo: ajustar moles y masa de soluto
        this.molarity = targetM;
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
      }
      this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      this.render();
      this.onChange();
    }

    // 2) Cambia % en masa (% m/m)
    updateFromPercent(pct) {
      if (this.lockedGroup === 'concentration') return;
      const p = clamp(pct, 0.2, 60);
      if (this.lockedGroup === 'solute') {
        // Soluto fijo: m_disolv = m_soluto * (100 - p) / p
        const targetSolvent = this.soluteGrams * ((100 - p) / p);
        this.solventGrams = clamp(targetSolvent, 100, 2500);
        this.volume = this.solventGrams / 1000;
        this.molarity = this.moles / this.volume;
        this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      } else {
        // Volumen fijo: m_soluto = m_disolv * p / (100 - p)
        this.percentMass = p;
        this.soluteGrams = this.solventGrams * (p / (100 - p));
        this.moles = this.soluteGrams / this.molarMass;
        this.molarity = this.moles / this.volume;
      }
      this.render();
      this.onChange();
    }

    // 3) Cambia Número de moles (n)
    updateFromMoles(moles) {
      if (this.lockedGroup === 'solute') return;
      const targetMoles = Math.max(0.01, moles);
      if (this.lockedGroup === 'concentration') {
        // Concentración fija: ajustar volumen y agua manteniendo M constante
        const safeM = Math.max(this.molarity, 0.05);
        this.volume = clamp(targetMoles / safeM, 0.1, 2.5);
        this.solventGrams = this.volume * 1000;
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
      } else {
        // Volumen fijo: ajustar M y %
        this.moles = targetMoles;
        this.soluteGrams = this.moles * this.molarMass;
        this.molarity = this.moles / this.volume;
      }
      this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      this.render();
      this.onChange();
    }

    // 4) Cambia Masa de soluto (g)
    updateFromSoluteGrams(grams) {
      if (this.lockedGroup === 'solute') return;
      const targetGrams = Math.max(0.5, grams);
      if (this.lockedGroup === 'concentration') {
        // Concentración fija: ajustar volumen y agua manteniendo M constante
        const targetMoles = targetGrams / this.molarMass;
        const safeM = Math.max(this.molarity, 0.05);
        this.volume = clamp(targetMoles / safeM, 0.1, 2.5);
        this.solventGrams = this.volume * 1000;
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
      } else {
        // Volumen fijo: ajustar moles, M y %
        this.soluteGrams = targetGrams;
        this.moles = this.soluteGrams / this.molarMass;
        this.molarity = this.moles / this.volume;
      }
      this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      this.render();
      this.onChange();
    }

    // 5) Cambia Masa de disolvente (g)
    updateFromSolventGrams(grams) {
      if (this.lockedGroup === 'volume') return;
      this.solventGrams = clamp(grams, 100, 2500);
      this.volume = this.solventGrams / 1000;
      if (this.lockedGroup === 'concentration') {
        // Concentración fija: ajustar moles y masa de soluto proporcionalmente al volumen
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
      } else {
        // Soluto fijo (dilución/concentración): recalcular M
        this.molarity = this.moles / this.volume;
      }
      this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      this.render();
      this.onChange();
    }

    // 6) Cambia Volumen (L)
    updateFromVolume(volL) {
      if (this.lockedGroup === 'volume') return;
      this.volume = clamp(volL, 0.1, 2.5);
      this.solventGrams = this.volume * 1000;
      if (this.lockedGroup === 'concentration') {
        // Concentración fija: ajustar moles y masa de soluto proporcionalmente al volumen
        this.moles = this.molarity * this.volume;
        this.soluteGrams = this.moles * this.molarMass;
      } else {
        // Soluto fijo (dilución/concentración): recalcular M
        this.molarity = this.moles / this.volume;
      }
      this.percentMass = (this.soluteGrams / (this.soluteGrams + this.solventGrams)) * 100;
      this.render();
      this.onChange();
    }

    render() {
      if (!this.compound) return;

      // Encabezado y masa molar desglosada
      this.dom.formulaBadge.innerHTML = `${this.compound.formulaHtml} <span>· ${this.compound.name}</span>`;
      this.dom.molarMassVal.textContent = `${fmtNum(this.molarMass, 2)} g/mol`;

      const breakText = this.molarMassBreakdown
        .map((b) => `${b.count > 1 ? b.count + '×' : ''}${b.symbol} (${fmtNum(b.atomicMass, 2)})`)
        .join(' + ');
      this.dom.molarMassBreak.textContent = breakText;

      // Sincronizar sliders y valores numéricos
      this.dom.sliderMolarity.value = String(clamp(this.molarity, 0.05, 5.0));
      this.dom.valMolarity.textContent = `${fmtNum(this.molarity, 2)} mol/L`;

      this.dom.sliderPercent.value = String(clamp(this.percentMass, 0.2, 60));
      this.dom.valPercent.textContent = `${fmtNum(this.percentMass, 2)} %`;

      const maxMoles = parseFloat(this.dom.sliderMoles.max) || 12.5;
      if (this.moles > maxMoles) {
        this.dom.sliderMoles.max = String(Math.ceil(this.moles));
      }
      this.dom.sliderMoles.value = String(this.moles);
      this.dom.valMoles.textContent = `${fmtNum(this.moles, 3)} mol`;

      const maxSol = parseFloat(this.dom.sliderSolute.max) || 500;
      if (this.soluteGrams > maxSol) {
        this.dom.sliderSolute.max = String(Math.ceil(this.soluteGrams / 50) * 50);
      }
      this.dom.sliderSolute.value = String(this.soluteGrams);
      this.dom.valSolute.textContent = `${fmtNum(this.soluteGrams, 1)} g`;

      this.dom.sliderSolvent.value = String(clamp(this.solventGrams, 100, 2500));
      this.dom.valSolvent.textContent = `${fmtNum(this.solventGrams, 0)} g`;

      this.dom.sliderVolume.value = String(clamp(this.volume, 0.1, 2.5));
      this.dom.valVolume.textContent = `${fmtNum(this.volume, 2)} L`;

      // Métricas adicionales de 1º de Bachillerato
      const totalMass = this.soluteGrams + this.solventGrams;
      const gPerL = this.soluteGrams / this.volume;
      const molality = this.moles / (this.solventGrams / 1000);
      const waterMoles = this.solventGrams / WATER_MOLAR_MASS;
      const molarFraction = this.moles / (this.moles + waterMoles);
      const density = totalMass / (this.volume * 1000);

      this.dom.metricTotalMass.textContent = `${fmtNum(totalMass, 1)} g`;
      this.dom.metricGL.textContent = `${fmtNum(gPerL, 1)} g/L`;
      this.dom.metricMolality.textContent = `${fmtNum(molality, 2)} m`;
      this.dom.metricX.textContent = fmtNum(molarFraction, 4);
      this.dom.metricDensity.textContent = `${fmtNum(density, 2)} g/mL`;

      // Actualizar aspecto visual del matraz Erlenmeyer (altura y opacidad del líquido)
      this._renderFlaskLiquid();
    }

    _renderFlaskLiquid() {
      // El cuerpo del matraz SVG va de y=75 (cuello) a y=250 (base); 0.1..2.5 L -> 14%..88% altura
      const fillFrac = clamp(0.14 + ((this.volume - 0.1) / 2.4) * 0.72, 0.14, 0.88);
      const liquidHeight = Math.round(170 * fillFrac);
      const liquidY = 250 - liquidHeight;

      const rgb = getSolutionColor(this.compound);
      const alpha = clamp(0.16 + (this.molarity / 4.5) * 0.42, 0.16, 0.58);

      if (this.dom.liquidRect) {
        this.dom.liquidRect.setAttribute('y', String(liquidY));
        this.dom.liquidRect.setAttribute('height', String(liquidHeight + 6));
        this.dom.liquidRect.setAttribute('fill', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha.toFixed(2)})`);
      }

      if (this.dom.liquidWave) {
        const wavePath = `M 20 ${liquidY} Q 80 ${liquidY - 6} 140 ${liquidY} T 260 ${liquidY} L 260 ${liquidY + 12} L 20 ${liquidY + 12} Z`;
        this.dom.liquidWave.setAttribute('d', wavePath);
        this.dom.liquidWave.setAttribute('fill', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(alpha + 0.18, 0.78).toFixed(2)})`);
      }

      if (this.dom.volBadge) {
        this.dom.volBadge.textContent = `${fmtNum(this.volume, 2)} L`;
      }
      if (this.dom.molarityBadge) {
        this.dom.molarityBadge.textContent = `${fmtNum(this.molarity, 2)} M`;
      }
    }

    getSnapshot() {
      return {
        compound: this.compound,
        molarMass: this.molarMass,
        volume: this.volume,
        molarity: this.molarity,
        moles: this.moles,
        soluteGrams: this.soluteGrams,
        solventGrams: this.solventGrams,
        percentMass: this.percentMass
      };
    }
  }

  function startMolaridadApp() {
    const topics = window.CHEM_TOPICS || [];
    const elements = window.CHEM_ELEMENTS || {};

    const catalogById = new Map();
    const catalogByFormula = new Map();
    topics.forEach((t) => {
      t.compounds.forEach((c) => {
        catalogById.set(c.id, c);
        catalogByFormula.set(c.formula.toLowerCase(), c);
      });
    });

    const reactionSection = document.getElementById('reactionResultCard');
    const mixBtn = document.getElementById('mixReactBtn');
    const presetsContainer = document.getElementById('reactionPresets');
    const mixPreviewEl = document.getElementById('mixPreviewFormula');
    const resultViewerEl = document.getElementById('resultViewer3d');
    let resultViewer = null;
    let hasMixedOnce = false;

    const updateMixPreview = () => {
      if (!flaskA.compound || !flaskB.compound) return;
      mixPreviewEl.innerHTML = `${flaskA.compound.formulaHtml} (${fmtNum(flaskA.moles, 2)} mol) + ${flaskB.compound.formulaHtml} (${fmtNum(flaskB.moles, 2)} mol)`;
      // Si ya se pulsó mezclar, actualizar el resultado automáticamente al mover sliders
      if (hasMixedOnce) {
        runReaction({ scrollIntoView: false });
      }
    };

    const flaskA = new SolutionFlaskPanel('A', catalogById, topics, elements, updateMixPreview);
    const flaskB = new SolutionFlaskPanel('B', catalogById, topics, elements, updateMixPreview);

    // Valores iniciales didácticos: HCl 1,0 M (1 L) + NaOH 0,6 M (1 L) -> NaOH limitante, sobra 0,4 mol de HCl
    flaskA.setCompound('hcl',  { molarity: 1.0, volume: 1.0 });
    flaskB.setCompound('naoh', { molarity: 0.6, volume: 1.0 });

    // Botones rápidos de mezclas típicas de 1º de Bachillerato
    window.ChemReactions.EXAMPLE_PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-pill';
      btn.textContent = preset.label;
      btn.addEventListener('click', () => {
        flaskA.setCompound(preset.idA, { molarity: preset.mA, volume: preset.vA });
        flaskB.setCompound(preset.idB, { molarity: preset.mB, volume: preset.vB });
        runReaction({ scrollIntoView: false });
      });
      presetsContainer.appendChild(btn);
    });

    function runReaction(options = { scrollIntoView: true }) {
      hasMixedOnce = true;
      const result = window.ChemReactions.simulateMixture(
        flaskA.getSnapshot(),
        flaskB.getSnapshot(),
        catalogById,
        catalogByFormula,
        elements
      );

      reactionSection.hidden = false;

      document.getElementById('resultTypeBadge').textContent = result.type;
      document.getElementById('resultEquation').innerHTML = result.equationHtml;
      document.getElementById('resultExplanation').textContent = result.explanation;
      document.getElementById('resultTotalVol').textContent = `${fmtNum(result.totalVolume, 2)} L`;

      const summaryCardsEl = document.getElementById('resultSummaryCards');
      const iceWrapEl = document.getElementById('resultIceWrap');
      const iceBodyEl = document.getElementById('resultIceBody');
      const resultMolTitle = document.getElementById('resultMolTitle');
      const resultLiquid = document.getElementById('resultLiquidRect');

      if (resultLiquid) {
        resultLiquid.setAttribute('fill', result.liquidTint || 'rgba(56, 189, 248, 0.30)');
      }

      // Efectos visuales en el matraz resultante (precipitado o burbujas)
      const precipEl = document.getElementById('resultPrecipitate');
      const bubblesEl = document.getElementById('resultBubbles');
      if (precipEl) {
        precipEl.style.display = result.visualEffect === 'precipitate' ? 'block' : 'none';
        if (result.precipitateColor) precipEl.setAttribute('fill', result.precipitateColor);
      }
      if (bubblesEl) {
        bubblesEl.style.display = result.visualEffect === 'gas' ? 'block' : 'none';
      }

      summaryCardsEl.innerHTML = '';

      if (result.kind === 'same-solute') {
        iceWrapEl.hidden = true;
        summaryCardsEl.innerHTML = `
          <div class="rx-stat-card accent-blue">
            <span class="spec-label">Molaridad resultante</span>
            <strong class="rx-stat-big">${fmtNum(result.finalMolarity, 2)} M</strong>
            <span class="rx-stat-sub">${fmtNum(result.totalMoles, 3)} mol en ${fmtNum(result.totalVolume, 2)} L</span>
          </div>
          <div class="rx-stat-card">
            <span class="spec-label">Masa total de soluto</span>
            <strong class="rx-stat-big">${fmtNum(result.totalGrams, 1)} g</strong>
            <span class="rx-stat-sub">${fmtNum(result.finalPercent, 2)} % en masa</span>
          </div>
        `;
      } else if (result.kind === 'no-reaction') {
        iceWrapEl.hidden = true;
        result.species.forEach((sp) => {
          const card = document.createElement('div');
          card.className = 'rx-stat-card';
          card.innerHTML = `
            <span class="spec-label">Sin reaccionar (diluido)</span>
            <strong class="rx-stat-big">${sp.formulaHtml} · ${fmtNum(sp.molarity, 2)} M</strong>
            <span class="rx-stat-sub">${sp.name}: ${fmtNum(sp.moles, 3)} mol (${fmtNum(sp.grams, 1)} g)</span>
          `;
          summaryCardsEl.appendChild(card);
        });
      } else {
        // Reacción química completa con tabla ICE
        iceWrapEl.hidden = false;

        // Tarjeta 1: Reactivo limitante
        const limCard = document.createElement('div');
        limCard.className = 'rx-stat-card accent-amber';
        if (result.limiting === 'exact') {
          limCard.innerHTML = `
            <span class="spec-label">Relación estequiométrica</span>
            <strong class="rx-stat-big">Proporción exacta</strong>
            <span class="rx-stat-sub">Se consumen ambos reactivos por completo (0,000 mol sobrantes).</span>
          `;
        } else {
          const limR = result.limiting === 'A' ? result.reactantA : result.reactantB;
          limCard.innerHTML = `
            <span class="spec-label">Reactivo limitante (se agota)</span>
            <strong class="rx-stat-big">${limR.compound.formulaHtml} · ${limR.compound.name}</strong>
            <span class="rx-stat-sub">Se consumen los ${fmtNum(limR.initMoles, 3)} mol iniciales (${fmtNum(limR.initGrams, 1)} g).</span>
          `;
        }
        summaryCardsEl.appendChild(limCard);

        // Tarjeta 2: Reactivo sobrante (sin reaccionar)
        const exCard = document.createElement('div');
        exCard.className = 'rx-stat-card ' + (result.limiting === 'exact' ? 'accent-green' : 'accent-purple');
        if (result.limiting === 'exact') {
          exCard.innerHTML = `
            <span class="spec-label">Reactivo sin reaccionar</span>
            <strong class="rx-stat-big">Ninguno (0 g)</strong>
            <span class="rx-stat-sub">No queda exceso de ninguno de los dos matraces.</span>
          `;
        } else {
          const exR = result.limiting === 'A' ? result.reactantB : result.reactantA;
          exCard.innerHTML = `
            <span class="spec-label">Queda sin reaccionar (exceso)</span>
            <strong class="rx-stat-big">${exR.compound.formulaHtml} · ${fmtNum(exR.remMoles, 3)} mol</strong>
            <span class="rx-stat-sub">${fmtNum(exR.remGrams, 1)} g de ${exR.compound.name} · Conc. final: ${fmtNum(exR.finalMolarity, 2)} M</span>
          `;
        }
        summaryCardsEl.appendChild(exCard);

        // Tarjetas de productos formados
        result.products.forEach((p) => {
          const pCard = document.createElement('div');
          pCard.className = 'rx-stat-card accent-green';
          let extra = '';
          if (p.state === 's') extra = `Precipitado sólido ↓ (${fmtNum(p.grams, 1)} g)`;
          else if (p.state === 'g') extra = `Gas desprendido ↑ · ${fmtNum(p.gasLitersCN, 2)} L en CN (${fmtNum(p.grams, 1)} g)`;
          else if (p.state === 'ac') extra = `${fmtNum(p.grams, 1)} g · Conc. final: ${fmtNum(p.molarity, 2)} M`;
          else extra = `Líquido formado (${fmtNum(p.grams, 1)} g)`;

          pCard.innerHTML = `
            <span class="spec-label">Producto formado</span>
            <strong class="rx-stat-big">${p.formulaHtml} · ${fmtNum(p.moles, 3)} mol</strong>
            <span class="rx-stat-sub">${p.name} — ${extra}</span>
          `;
          summaryCardsEl.appendChild(pCard);
        });

        // Rellenar Tabla Estequiométrica (Inicio / Reacciona / Final)
        iceBodyEl.innerHTML = '';
        const rows = [
          {
            role: result.reactantA.isLimiting ? 'Reactivo A (limitante)' : (result.limiting === 'exact' ? 'Reactivo A' : 'Reactivo A (exceso)'),
            formulaHtml: result.reactantA.compound.formulaHtml,
            name: result.reactantA.compound.name,
            init: `${fmtNum(result.reactantA.initMoles, 3)} mol`,
            delta: `−${fmtNum(result.reactantA.reactedMoles, 3)} mol`,
            fin: `${fmtNum(result.reactantA.remMoles, 3)} mol (${fmtNum(result.reactantA.remGrams, 1)} g)`,
            highlight: result.reactantA.remMoles > 1e-5 ? 'row-excess' : 'row-limit'
          },
          {
            role: result.reactantB.isLimiting ? 'Reactivo B (limitante)' : (result.limiting === 'exact' ? 'Reactivo B' : 'Reactivo B (exceso)'),
            formulaHtml: result.reactantB.compound.formulaHtml,
            name: result.reactantB.compound.name,
            init: `${fmtNum(result.reactantB.initMoles, 3)} mol`,
            delta: `−${fmtNum(result.reactantB.reactedMoles, 3)} mol`,
            fin: `${fmtNum(result.reactantB.remMoles, 3)} mol (${fmtNum(result.reactantB.remGrams, 1)} g)`,
            highlight: result.reactantB.remMoles > 1e-5 ? 'row-excess' : 'row-limit'
          },
          ...result.products.map((p) => ({
            role: p.state === 's' ? 'Producto (precipitado ↓)' : (p.state === 'g' ? 'Producto (gas ↑)' : 'Producto'),
            formulaHtml: p.formulaHtml,
            name: p.name,
            init: '0,000 mol',
            delta: `+${fmtNum(p.moles, 3)} mol`,
            fin: `${fmtNum(p.moles, 3)} mol (${fmtNum(p.grams, 1)} g)`,
            highlight: 'row-product'
          }))
        ];

        rows.forEach((r) => {
          const tr = document.createElement('tr');
          tr.className = r.highlight;
          tr.innerHTML = `
            <td><span class="ice-role">${r.role}</span></td>
            <td><strong class="ice-formula">${r.formulaHtml}</strong> <span class="ice-name">${r.name}</span></td>
            <td class="mono">${r.init}</td>
            <td class="mono">${r.delta}</td>
            <td class="mono"><strong>${r.fin}</strong></td>
          `;
          iceBodyEl.appendChild(tr);
        });
      }

      // Mostrar molécula 3D del producto principal dentro del matraz resultante
      if (result.mainProductCompound && resultViewerEl) {
        resultMolTitle.innerHTML = `Producto en 3D: ${result.mainProductCompound.formulaHtml} (${result.mainProductCompound.name})`;
        requestAnimationFrame(() => {
          if (!resultViewer) {
            resultViewer = new window.MoleculeViewer3D(resultViewerEl);
            resultViewer.setAutoRotate(true);
          } else {
            resultViewer.resize();
          }
          resultViewer.loadCompound(result.mainProductCompound);
        });
      } else if (resultMolTitle) {
        resultMolTitle.textContent = result.kind === 'no-reaction'
          ? 'Mezcla física de ambos solutos'
          : 'Producto formado en disolución';
      }

      if (options.scrollIntoView) {
        reactionSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    mixBtn.addEventListener('click', () => runReaction({ scrollIntoView: true }));
    updateMixPreview();
  }

  async function bootstrap() {
    const fallbackOverlay = document.getElementById('dataFallbackOverlay');
    const fallbackMessage = document.getElementById('dataFallbackMessage');
    const fileInput = document.getElementById('jsonFileInput');

    try {
      await window.ChemDataLoader.loadChemistryData('data/compuestos.json');
      startMolaridadApp();
    } catch (err) {
      console.error('Error cargando data/compuestos.json:', err);
      if (fallbackOverlay) fallbackOverlay.hidden = false;
      if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            const text = await file.text();
            window.ChemDataLoader.hydrateChemistryPayload(JSON.parse(text));
            fallbackOverlay.hidden = true;
            startMolaridadApp();
          } catch (parseErr) {
            if (fallbackMessage) {
              fallbackMessage.textContent = `Error al leer el JSON seleccionado: ${parseErr.message}`;
            }
          }
        });
      }
    }
  }

  bootstrap();
})();
