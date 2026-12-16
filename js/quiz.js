/**
 * Motor de Tests de Formulación Inorgánica (1º Bachillerato)
 * - Test 1 ('quiz-n2f'): 1 Nombre → elegir entre 4 Fórmulas
 * - Test 2 ('quiz-f2n'): 1 Fórmula → elegir entre 4 Nombres
 *
 * Incluye generación de distractores exigentes:
 *  1) Distractores específicos del compuesto definidos en data/compuestos.json
 *     (p. ej. sulfato ↔ sulfito, nitrato ↔ nitrito, clorato ↔ clorito, óxido ↔ peróxido)
 *  2) Generador automático de trampas químicas para cualquier compuesto nuevo del JSON
 *  3) Compuestos de la misma serie de oxidación, mismo subgrupo y mismo tema
 */

class FormulationQuizController {
  constructor(options = {}) {
    this.topics = window.CHEM_TOPICS || [];
    this.elements = window.CHEM_ELEMENTS || {};
    this.onOpenInExplorer = options.onOpenInExplorer || (() => {});
    this.onSwitchMode = options.onSwitchMode || (() => {});

    this.allEntries = [];
    this.topics.forEach((topic) => {
      topic.compounds.forEach((compound) => {
        this.allEntries.push({ topic, compound });
      });
    });

    this.mode = 'quiz-n2f'; // 'quiz-n2f' | 'quiz-f2n'
    this.topicFilter = 'all';
    this.questionLimit = 10;

    this.questions = [];
    this.currentIndex = 0;
    this.answered = false;
    this.hits = 0;
    this.misses = 0;
    this.streak = 0;
    this.history = [];
    this.isActive = false;

    this.quizViewer = null;
    this._cacheDom();
    this._populateTopicSelect();
    this._bindEvents();
  }

  _cacheDom() {
    this.dom = {
      workspace: document.getElementById('quizWorkspace'),
      modePill: document.getElementById('quizModePill'),
      headingTitle: document.getElementById('quizHeadingTitle'),
      topicSelect: document.getElementById('quizTopicSelect'),
      lengthSelect: document.getElementById('quizLengthSelect'),
      restartBtn: document.getElementById('quizRestartBtn'),

      progressText: document.getElementById('quizProgressText'),
      progressFill: document.getElementById('quizProgressFill'),
      hits: document.getElementById('quizHits'),
      misses: document.getElementById('quizMisses'),
      streak: document.getElementById('quizStreak'),

      activeGrid: document.getElementById('quizActiveGrid'),
      questionTopic: document.getElementById('quizQuestionTopic'),
      hintBtn: document.getElementById('quizHintBtn'),
      promptLabel: document.getElementById('quizPromptLabel'),
      promptValue: document.getElementById('quizPromptValue'),
      hintText: document.getElementById('quizHintText'),
      optionsGrid: document.getElementById('quizOptionsGrid'),

      feedback: document.getElementById('quizFeedback'),
      feedbackTitle: document.getElementById('quizFeedbackTitle'),
      feedbackDetail: document.getElementById('quizFeedbackDetail'),
      nextBtn: document.getElementById('quizNextBtn'),

      viewer3d: document.getElementById('quizViewer3d'),
      revealLock: document.getElementById('quizRevealLock'),
      revealBadge: document.getElementById('quizRevealBadge'),
      revealFormula: document.getElementById('quizRevealFormula'),
      revealName: document.getElementById('quizRevealName'),
      revealFooter: document.getElementById('quizRevealFooter'),
      revealIupac: document.getElementById('quizRevealIupac'),
      revealOx: document.getElementById('quizRevealOx'),
      revealLegend: document.getElementById('quizRevealLegend'),
      openInExplorerBtn: document.getElementById('quizOpenInExplorerBtn'),

      summaryCard: document.getElementById('quizSummaryCard'),
      summaryScoreRing: document.getElementById('summaryScoreRing'),
      summaryPercent: document.getElementById('summaryPercent'),
      summaryFraction: document.getElementById('summaryFraction'),
      summaryGradePill: document.getElementById('summaryGradePill'),
      summaryHeadline: document.getElementById('summaryHeadline'),
      summarySubtext: document.getElementById('summarySubtext'),
      summaryRetryBtn: document.getElementById('summaryRetryBtn'),
      summaryReviewMistakesBtn: document.getElementById('summaryReviewMistakesBtn'),
      summarySwitchModeBtn: document.getElementById('summarySwitchModeBtn'),
      summaryReviewList: document.getElementById('summaryReviewList')
    };
  }

  _populateTopicSelect() {
    this.dom.topicSelect.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = `Todos los temas (${this.allEntries.length})`;
    this.dom.topicSelect.appendChild(allOpt);

    this.topics.forEach((topic) => {
      const opt = document.createElement('option');
      opt.value = topic.id;
      opt.textContent = `${topic.title} (${topic.compounds.length})`;
      this.dom.topicSelect.appendChild(opt);
    });
  }

  _bindEvents() {
    this.dom.topicSelect.addEventListener('change', (e) => {
      this.topicFilter = e.target.value;
      this.startNewQuiz();
    });

    this.dom.lengthSelect.addEventListener('change', (e) => {
      this.questionLimit = parseInt(e.target.value, 10) || 10;
      this.startNewQuiz();
    });

    this.dom.restartBtn.addEventListener('click', () => {
      this.startNewQuiz();
    });

    this.dom.hintBtn.addEventListener('click', () => {
      this._showHint();
    });

    this.dom.nextBtn.addEventListener('click', () => {
      this._advance();
    });

    this.dom.openInExplorerBtn.addEventListener('click', () => {
      const q = this.questions[this.currentIndex];
      if (q) {
        this.onOpenInExplorer(q.target.topic.id, q.target.compound.id);
      }
    });

    this.dom.summaryRetryBtn.addEventListener('click', () => {
      this.startNewQuiz();
    });

    this.dom.summaryReviewMistakesBtn.addEventListener('click', () => {
      const missedEntries = this.history
        .filter((item) => !item.isCorrect)
        .map((item) => item.target);
      if (missedEntries.length > 0) {
        this.startNewQuiz(missedEntries);
      }
    });

    this.dom.summarySwitchModeBtn.addEventListener('click', () => {
      const otherMode = this.mode === 'quiz-n2f' ? 'quiz-f2n' : 'quiz-n2f';
      this.onSwitchMode(otherMode);
    });

    // Atajos de teclado (1-4 o A-D para responder, Enter para siguiente)
    window.addEventListener('keydown', (e) => {
      if (!this.isActive) return;
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (!this.dom.summaryCard.hidden) return;

      const key = e.key.toLowerCase();
      const idxMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };

      if (!this.answered && key in idxMap) {
        e.preventDefault();
        const buttons = this.dom.optionsGrid.querySelectorAll('.quiz-option-btn');
        if (buttons[idxMap[key]]) {
          buttons[idxMap[key]].click();
        }
      } else if (this.answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this._advance();
      }
    });
  }

  _ensureViewer() {
    if (!this.quizViewer && this.dom.viewer3d) {
      this.quizViewer = new window.MoleculeViewer3D(this.dom.viewer3d);
      this.quizViewer.setAutoRotate(true);
    } else if (this.quizViewer) {
      this.quizViewer.resize();
    }
  }

  activate(mode) {
    this.isActive = true;
    const modeChanged = this.mode !== mode;
    this.mode = mode;

    this._updateModeCopy();
    requestAnimationFrame(() => this._ensureViewer());

    if (modeChanged || this.questions.length === 0) {
      this.startNewQuiz();
    } else if (this.answered && this.questions[this.currentIndex]) {
      requestAnimationFrame(() => {
        if (this.quizViewer) this.quizViewer.resize();
      });
    }
  }

  deactivate() {
    this.isActive = false;
  }

  _updateModeCopy() {
    if (this.mode === 'quiz-n2f') {
      this.dom.modePill.textContent = 'Test 1 · Nombre → Fórmula';
      this.dom.headingTitle.textContent = 'Elige la fórmula correcta entre cuatro opciones';
      this.dom.summarySwitchModeBtn.textContent = 'Probar Test: Fórmula → Nombre';
    } else {
      this.dom.modePill.textContent = 'Test 2 · Fórmula → Nombre';
      this.dom.headingTitle.textContent = 'Elige el nombre correcto para cada fórmula';
      this.dom.summarySwitchModeBtn.textContent = 'Probar Test: Nombre → Fórmula';
    }
  }

  _shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  _formatFormulaHtml(formula) {
    if (window.ChemDataLoader && window.ChemDataLoader.formatFormulaHtml) {
      return window.ChemDataLoader.formatFormulaHtml(formula);
    }
    return String(formula || '').replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>');
  }

  /**
   * Genera automáticamente trampas químicas realistas si un compuesto nuevo en JSON
   * no define distractores manuales (p. ej. sulfato↔sulfito, nitrato↔nitrito,
   * clorato↔clorito, fosfato↔fosfito, óxido↔peróxido, (II)↔(III), -ico↔-oso).
   */
  _generateAutomaticTraps(compound) {
    const traps = [];
    const name = compound.name || '';
    const formula = compound.formula || '';

    const rules = [
      // Oxosales -ato ↔ -ito
      { nameRe: /\bSulfato\b/i, nameRep: 'Sulfito', formRe: /SO4/, formRep: 'SO3' },
      { nameRe: /\bSulfito\b/i, nameRep: 'Sulfato', formRe: /SO3/, formRep: 'SO4' },
      { nameRe: /\bHidrogenosulfato\b/i, nameRep: 'Hidrogenosulfito', formRe: /HSO4/, formRep: 'HSO3' },
      { nameRe: /\bNitrato\b/i, nameRep: 'Nitrito', formRe: /NO3/, formRep: 'NO2' },
      { nameRe: /\bNitrito\b/i, nameRep: 'Nitrato', formRe: /NO2/, formRep: 'NO3' },
      { nameRe: /\bFosfato\b/i, nameRep: 'Fosfito', formRe: /PO4/, formRep: 'PO3' },
      { nameRe: /\bDihidrogenofosfato\b/i, nameRep: 'Dihidrogenofosfito', formRe: /H2PO4/, formRep: 'H2PO3' },
      { nameRe: /\bPerclorato\b/i, nameRep: 'Clorato', formRe: /ClO4/, formRep: 'ClO3' },
      { nameRe: /\bClorato\b/i, nameRep: 'Clorito', formRe: /ClO3/, formRep: 'ClO2' },
      { nameRe: /\bHipoclorito\b/i, nameRep: 'Clorito', formRe: /ClO\b/, formRep: 'ClO2' },
      { nameRe: /\bPermanganato\b/i, nameRep: 'Manganato', formRe: /MnO4/, formRep: 'MnO3' },
      { nameRe: /\bDicromato\b/i, nameRep: 'Cromato', formRe: /Cr2O7/, formRep: 'CrO4' },
      { nameRe: /\bCarbonato\b/i, nameRep: 'Hidrogenocarbonato', formRe: /CO3/, formRep: 'HCO3' },
      // Óxidos ↔ Peróxidos
      { nameRe: /^Peróxido de\b/i, nameRep: 'Óxido de', formRe: /O2$/, formRep: 'O' },
      { nameRe: /^Óxido de\b/i, nameRep: 'Peróxido de', formRe: /O$/, formRep: 'O2' },
      // Números romanos de valencia
      { nameRe: /\(III\)/, nameRep: '(II)', formRe: /3$/, formRep: '2' },
      { nameRe: /\(II\)/, nameRep: '(III)', formRe: /2$/, formRep: '3' },
      { nameRe: /\(II\)/, nameRep: '(I)', formRe: /2$/, formRep: '' },
      // Oxoácidos -ico ↔ -oso
      { nameRe: /^(Ácido\s+\w+)ico$/i, nameRep: '$1oso', formRe: /O4$/, formRep: 'O3' },
      { nameRe: /^(Ácido\s+\w+)oso$/i, nameRep: '$1ico', formRe: /O3$/, formRep: 'O4' }
    ];

    rules.forEach((r) => {
      if (r.nameRe.test(name)) {
        const trapName = name.replace(r.nameRe, r.nameRep);
        const trapFormula = r.formRe.test(formula) ? formula.replace(r.formRe, r.formRep) : null;
        if (trapName !== name) {
          traps.push({
            formula: trapFormula && trapFormula !== formula ? trapFormula : undefined,
            name: trapName
          });
        }
      }
    });

    // En modo Nombre → Fórmula, si el compuesto tiene un subíndice numérico, añadir variación sutil de valencia
    if (this.mode === 'quiz-n2f') {
      const altMatch = formula.match(/^(.*?)([234])([^0-9]*)$/);
      if (altMatch) {
        const altDigit = altMatch[2] === '2' ? '3' : '2';
        const altFormula = `${altMatch[1]}${altDigit}${altMatch[3]}`;
        if (altFormula !== formula) {
          traps.push({ formula: altFormula });
        }
      }
    }

    return traps;
  }

  _buildOptionsForQuestion(targetEntry) {
    const target = targetEntry.compound;
    const isFormulaMode = this.mode === 'quiz-n2f';

    const targetOption = {
      id: target.id,
      isTarget: true,
      formula: target.formula,
      formulaHtml: target.formulaHtml,
      name: target.name
    };

    const usedFormulas = new Set([target.formula.toLowerCase()]);
    const usedNames = new Set([target.name.toLowerCase()]);
    const chosen = [];
    let trapCounter = 0;

    const tryAddOption = (opt) => {
      if (chosen.length >= 3) return false;
      if (isFormulaMode && !opt.formula) return false;
      if (!isFormulaMode && !opt.name) return false;

      const fKey = opt.formula ? opt.formula.toLowerCase() : null;
      const nKey = opt.name ? opt.name.toLowerCase() : null;

      if (isFormulaMode && usedFormulas.has(fKey)) return false;
      if (!isFormulaMode && usedNames.has(nKey)) return false;
      // Evitar también duplicados cruzados cuando ambos existen
      if (fKey && usedFormulas.has(fKey)) return false;
      if (nKey && usedNames.has(nKey)) return false;

      if (fKey) usedFormulas.add(fKey);
      if (nKey) usedNames.add(nKey);

      chosen.push({
        id: opt.id || `trap_${++trapCounter}`,
        isTarget: false,
        formula: opt.formula || '',
        formulaHtml: opt.formulaHtml || (opt.formula ? this._formatFormulaHtml(opt.formula) : ''),
        name: opt.name || ''
      });
      return true;
    };

    const addFromEntries = (entries, maxToAdd = 3) => {
      let added = 0;
      for (const entry of this._shuffle(entries)) {
        if (chosen.length >= 3 || added >= maxToAdd) break;
        const c = entry.compound;
        if (c.id === target.id) continue;
        if (tryAddOption({
          id: c.id,
          formula: c.formula,
          formulaHtml: c.formulaHtml,
          name: c.name
        })) {
          added++;
        }
      }
    };

    // 1) PRIORIDAD MÁXIMA: al menos 1–2 trampas químicas específicas del compuesto (JSON)
    //    Ejemplo: si pregunta por un sulfato, garantiza que aparezca su sulfito correspondiente.
    if (Array.isArray(target.distractors) && target.distractors.length > 0) {
      // Preservar el primer distractor clave (ej. sulfito para un sulfato) y barajar el resto
      const primary = target.distractors[0];
      const rest = this._shuffle(target.distractors.slice(1));
      tryAddOption(primary);
      for (const d of rest) {
        if (chosen.length >= 2) break;
        tryAddOption(d);
      }
    }

    // 2) Si el compuesto pertenece a una serie de oxidación (ej. HClO, HClO2, HClO3, HClO4),
    //    añadir hermanos de la misma serie para máxima exigencia
    if (chosen.length < 3 && target.series) {
      addFromEntries(this.allEntries.filter((e) => e.compound.series === target.series), 3);
    }

    // 3) Trampas químicas generadas por reglas automáticas (útil para compuestos añadidos manualmente al JSON)
    if (chosen.length < 2) {
      const autoTraps = this._shuffle(this._generateAutomaticTraps(target));
      for (const t of autoTraps) {
        if (chosen.length >= 2) break;
        tryAddOption(t);
      }
    }

    // 4) Si aún queda un hueco y había más distractores explícitos en JSON, aprovecharlos
    if (chosen.length < 3 && Array.isArray(target.distractors)) {
      for (const d of this._shuffle(target.distractors)) {
        if (chosen.length >= 3) break;
        tryAddOption(d);
      }
    }

    // 5) Mismo subgrupo didáctico (ej. otros halógenos, otras oxosales neutras, otros hidróxidos)
    if (chosen.length < 3 && target.group) {
      addFromEntries(this.allEntries.filter((e) => e.compound.group === target.group), 3);
    }

    // 6) Mismo tema
    if (chosen.length < 3) {
      addFromEntries(this.allEntries.filter((e) => e.topic.id === targetEntry.topic.id), 3);
    }

    // 7) Resto del catálogo como último recurso
    if (chosen.length < 3) {
      addFromEntries(this.allEntries, 3);
    }

    return this._shuffle([targetOption, ...chosen]);
  }

  startNewQuiz(customPool = null) {
    let pool;
    if (Array.isArray(customPool) && customPool.length > 0) {
      pool = customPool.slice();
    } else if (this.topicFilter === 'all') {
      pool = this.allEntries.slice();
    } else {
      pool = this.allEntries.filter((e) => e.topic.id === this.topicFilter);
    }

    const count = Math.min(this.questionLimit, pool.length);
    const selected = this._shuffle(pool).slice(0, count);

    this.questions = selected.map((target) => ({
      target,
      options: this._buildOptionsForQuestion(target)
    }));

    this.currentIndex = 0;
    this.answered = false;
    this.hits = 0;
    this.misses = 0;
    this.streak = 0;
    this.history = [];

    this.dom.summaryCard.hidden = true;
    this.dom.activeGrid.hidden = false;

    this._renderCurrentQuestion();
  }

  _renderStatus() {
    const total = this.questions.length || 1;
    const shownNum = Math.min(this.currentIndex + 1, total);
    const completed = this.answered ? this.currentIndex + 1 : this.currentIndex;
    const pct = Math.max(4, Math.round((completed / total) * 100));

    this.dom.progressText.textContent = `Pregunta ${shownNum} de ${total}`;
    this.dom.progressFill.style.width = `${pct}%`;
    this.dom.hits.textContent = String(this.hits);
    this.dom.misses.textContent = String(this.misses);
    this.dom.streak.textContent = String(this.streak);
  }

  _renderCurrentQuestion() {
    const q = this.questions[this.currentIndex];
    if (!q) return;

    this.answered = false;
    const { topic, compound } = q.target;

    document.documentElement.style.setProperty('--current-topic-accent', topic.accent);
    this.dom.questionTopic.textContent = compound.group || topic.title;

    this.dom.hintText.hidden = true;
    this.dom.hintText.textContent = '';
    this.dom.hintBtn.disabled = false;

    if (this.mode === 'quiz-n2f') {
      this.dom.promptLabel.textContent = '¿Cuál es la fórmula química de este compuesto?';
      this.dom.promptValue.classList.remove('is-formula');
      this.dom.promptValue.textContent = compound.name;
    } else {
      this.dom.promptLabel.textContent = '¿Qué nombre corresponde a esta fórmula?';
      this.dom.promptValue.classList.add('is-formula');
      this.dom.promptValue.innerHTML = compound.formulaHtml;
    }

    // Construir los 4 botones de opciones
    const letters = ['A', 'B', 'C', 'D'];
    this.dom.optionsGrid.innerHTML = '';

    q.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option-btn';
      btn.dataset.optionId = opt.id;
      btn.dataset.isTarget = String(opt.isTarget);

      const isFormulaOpt = this.mode === 'quiz-n2f';
      const contentHtml = isFormulaOpt ? opt.formulaHtml : opt.name;

      btn.innerHTML = `
        <span class="quiz-option-key">${letters[idx]}</span>
        <span class="quiz-option-content ${isFormulaOpt ? 'is-formula' : ''}">${contentHtml}</span>
        <span class="quiz-option-status" aria-hidden="true"></span>
      `;

      btn.addEventListener('click', () => this._handleAnswer(opt, btn));
      this.dom.optionsGrid.appendChild(btn);
    });

    // Ocultar feedback y bloquear visor 3D hasta responder
    this.dom.feedback.hidden = true;
    this.dom.feedback.classList.remove('is-wrong');

    this.dom.revealLock.hidden = false;
    this.dom.revealBadge.hidden = true;
    this.dom.revealFooter.hidden = true;

    this._renderStatus();
  }

  _showHint() {
    const q = this.questions[this.currentIndex];
    if (!q) return;
    const { compound } = q.target;

    if (this.mode === 'quiz-n2f') {
      const iupacPart = compound.iupacComposition && compound.iupacComposition !== compound.name
        ? `IUPAC: ${compound.iupacComposition} · `
        : '';
      this.dom.hintText.textContent = `Pista: ${iupacPart}Estados de oxidación: ${compound.oxidationStates}`;
    } else {
      this.dom.hintText.textContent = `Pista: ${compound.oxidationStates} · Geometría: ${compound.geometry}`;
    }

    this.dom.hintText.hidden = false;
    this.dom.hintBtn.disabled = true;
  }

  _handleAnswer(selectedOpt, clickedBtn) {
    if (this.answered) return;
    this.answered = true;

    const q = this.questions[this.currentIndex];
    const target = q.target.compound;
    const isCorrect = Boolean(selectedOpt.isTarget);

    if (isCorrect) {
      this.hits++;
      this.streak++;
    } else {
      this.misses++;
      this.streak = 0;
    }

    this.history.push({
      target: q.target,
      selected: selectedOpt,
      isCorrect
    });

    // Colorear opciones
    const buttons = this.dom.optionsGrid.querySelectorAll('.quiz-option-btn');
    buttons.forEach((btn) => {
      btn.disabled = true;
      const isOptTarget = btn.dataset.isTarget === 'true';
      const statusEl = btn.querySelector('.quiz-option-status');

      if (isOptTarget) {
        btn.classList.add('is-correct');
        statusEl.textContent = '✓';
      } else if (btn === clickedBtn && !isCorrect) {
        btn.classList.add('is-wrong');
        statusEl.textContent = '✗';
      } else {
        btn.classList.add('is-muted');
      }
    });

    // Mostrar feedback didáctico
    this.dom.feedback.hidden = false;
    this.dom.feedback.classList.toggle('is-wrong', !isCorrect);

    if (isCorrect) {
      this.dom.feedbackTitle.textContent = '¡Correcto!';
      this.dom.feedbackDetail.innerHTML = `${target.formulaHtml} es <strong>${target.name}</strong> (${target.iupacComposition}).`;
    } else {
      const extraPicked = selectedOpt.name && selectedOpt.formulaHtml && this.mode === 'quiz-n2f'
        ? ` (${selectedOpt.formulaHtml} corresponde a ${selectedOpt.name}).`
        : '.';
      this.dom.feedbackTitle.textContent = 'Respuesta incorrecta';
      this.dom.feedbackDetail.innerHTML = `La respuesta correcta es <strong>${target.formulaHtml} — ${target.name}</strong>${extraPicked}`;
    }

    const isLast = this.currentIndex >= this.questions.length - 1;
    this.dom.nextBtn.textContent = isLast ? 'Ver resultados →' : 'Siguiente pregunta →';

    this._revealMolecule3D(target);
    this._renderStatus();
  }

  _revealMolecule3D(compound) {
    this.dom.revealLock.hidden = true;
    this.dom.revealBadge.hidden = false;
    this.dom.revealFooter.hidden = false;

    this.dom.revealFormula.innerHTML = compound.formulaHtml;
    this.dom.revealName.textContent = compound.name;
    this.dom.revealIupac.textContent = compound.iupacComposition;
    this.dom.revealOx.textContent = compound.oxidationStates;

    const counts = new Map();
    compound.atoms.forEach((a) => counts.set(a.el, (counts.get(a.el) || 0) + 1));

    this.dom.revealLegend.innerHTML = '';
    counts.forEach((count, sym) => {
      const info = this.elements[sym] || { symbol: sym, color: '#cbd5e1' };
      const chip = document.createElement('div');
      chip.className = 'legend-chip';
      chip.innerHTML = `
        <span class="legend-swatch" style="background-color: ${info.color}"></span>
        <span class="legend-symbol">${info.symbol}</span>
        <span class="legend-count">×${count}</span>
      `;
      this.dom.revealLegend.appendChild(chip);
    });

    this._ensureViewer();
    if (this.quizViewer) {
      this.quizViewer.resize();
      this.quizViewer.loadCompound(compound);
    }
  }

  _advance() {
    if (this.currentIndex < this.questions.length - 1) {
      this.currentIndex++;
      this._renderCurrentQuestion();
    } else {
      this._renderSummary();
    }
  }

  _renderSummary() {
    this.dom.activeGrid.hidden = true;
    this.dom.summaryCard.hidden = false;

    const total = this.questions.length || 1;
    const pct = Math.round((this.hits / total) * 100);

    this.dom.progressFill.style.width = '100%';
    this.dom.progressText.textContent = `Test completado (${total} preguntas)`;

    this.dom.summaryPercent.textContent = `${pct}%`;
    this.dom.summaryFraction.textContent = `${this.hits} / ${total}`;

    this.dom.summaryScoreRing.classList.remove('grade-high', 'grade-mid', 'grade-low');
    if (pct >= 80) {
      this.dom.summaryScoreRing.classList.add('grade-high');
      this.dom.summaryGradePill.textContent = pct === 100 ? 'Matrícula de honor' : 'Sobresaliente';
      this.dom.summaryHeadline.textContent = '¡Dominas la formulación inorgánica!';
    } else if (pct >= 50) {
      this.dom.summaryScoreRing.classList.add('grade-mid');
      this.dom.summaryGradePill.textContent = pct >= 70 ? 'Notable' : 'Aprobado';
      this.dom.summaryHeadline.textContent = 'Buen resultado, vas por buen camino';
    } else {
      this.dom.summaryScoreRing.classList.add('grade-low');
      this.dom.summaryGradePill.textContent = 'Necesita repaso';
      this.dom.summaryHeadline.textContent = 'Sigue practicando para afianzar las fórmulas';
    }

    const modeName = this.mode === 'quiz-n2f' ? 'Nombre → Fórmula' : 'Fórmula → Nombre';
    this.dom.summarySubtext.textContent = `Has acertado ${this.hits} de ${total} preguntas en el test «${modeName}».`;

    const hasMistakes = this.misses > 0;
    this.dom.summaryReviewMistakesBtn.hidden = !hasMistakes;
    if (hasMistakes) {
      this.dom.summaryReviewMistakesBtn.textContent = `Repasar fallos (${this.misses})`;
    }

    this.dom.summaryReviewList.innerHTML = '';
    this.history.forEach((item) => {
      const target = item.target.compound;
      const selected = item.selected;
      const row = document.createElement('div');
      row.className = 'review-item' + (item.isCorrect ? '' : ' is-wrong');

      let yourAnswerHtml;
      if (item.isCorrect) {
        yourAnswerHtml = '<div class="review-your-answer is-ok">✓ Acertada</div>';
      } else if (this.mode === 'quiz-n2f') {
        const namePart = selected.name ? ` (${selected.name})` : '';
        yourAnswerHtml = `<div class="review-your-answer">✗ Elegiste: ${selected.formulaHtml}${namePart}</div>`;
      } else {
        const formPart = selected.formulaHtml ? ` (${selected.formulaHtml})` : '';
        yourAnswerHtml = `<div class="review-your-answer">✗ Elegiste: ${selected.name}${formPart}</div>`;
      }

      row.innerHTML = `
        <div class="review-item-main">
          <div class="review-item-title">
            <span class="review-formula">${target.formulaHtml}</span>
            <span class="review-name">${target.name}</span>
          </div>
          ${yourAnswerHtml}
        </div>
        <button type="button" class="ctrl-btn">Ver 3D</button>
      `;

      row.querySelector('button').addEventListener('click', () => {
        this.onOpenInExplorer(item.target.topic.id, target.id);
      });

      this.dom.summaryReviewList.appendChild(row);
    });
  }
}

window.FormulationQuizController = FormulationQuizController;
