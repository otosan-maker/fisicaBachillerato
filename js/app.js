/**
 * Lógica principal de la aplicación Química 1º Bachillerato — Visor Molecular 3D y Tests
 * Carga el catálogo desde data/compuestos.json de forma asíncrona (con respaldo manual en file://).
 */

(function () {
  const HALOGEN_SERIES = [
    { seriesId: 'oxo-cl', label: 'Cl', prefix: 'hclo' },
    { seriesId: 'oxo-br', label: 'Br', prefix: 'hbro' },
    { seriesId: 'oxo-i',  label: 'I',  prefix: 'hio'  }
  ];

  function startApplication() {
    const topics = window.CHEM_TOPICS || [];
    const elements = window.CHEM_ELEMENTS || {};

    const allEntries = [];
    topics.forEach((topic) => {
      topic.compounds.forEach((compound) => {
        allEntries.push({ topic, compound });
      });
    });

    const state = {
      activeView: 'explore', // 'explore' | 'quiz-n2f' | 'quiz-f2n'
      activeTopicId: topics[0] ? topics[0].id : null,
      activeCompoundId: topics[0] && topics[0].compounds[0] ? topics[0].compounds[0].id : null,
      searchQuery: ''
    };

    const dom = {
      modeTabs: document.querySelectorAll('.mode-tab'),
      exploreWorkspace: document.getElementById('exploreWorkspace'),
      quizWorkspace: document.getElementById('quizWorkspace'),

      totalStats: document.getElementById('totalStats'),
      searchInput: document.getElementById('searchInput'),
      topicsGrid: document.getElementById('topicsGrid'),
      topicBanner: document.getElementById('topicBanner'),
      topicTitle: document.getElementById('topicTitle'),
      topicCount: document.getElementById('topicCount'),
      topicSummary: document.getElementById('topicSummary'),
      compoundList: document.getElementById('compoundList'),

      viewer3d: document.getElementById('viewer3d'),
      atomTooltip: document.getElementById('atomTooltip'),
      compoundTopicTag: document.getElementById('compoundTopicTag'),
      compoundBondBadge: document.getElementById('compoundBondBadge'),
      compoundFormula: document.getElementById('compoundFormula'),
      compoundName: document.getElementById('compoundName'),
      atomLegend: document.getElementById('atomLegend'),

      navCounter: document.getElementById('navCounter'),
      prevBtn: document.getElementById('prevBtn'),
      nextBtn: document.getElementById('nextBtn'),

      modeBallStick: document.getElementById('modeBallStick'),
      modeSpaceFill: document.getElementById('modeSpaceFill'),
      toggleLabelsBtn: document.getElementById('toggleLabelsBtn'),
      toggleRotateBtn: document.getElementById('toggleRotateBtn'),
      resetViewBtn: document.getElementById('resetViewBtn'),

      seriesBar: document.getElementById('seriesBar'),
      seriesLabel: document.getElementById('seriesLabel'),
      seriesChips: document.getElementById('seriesChips'),

      specIupac: document.getElementById('specIupac'),
      specOther: document.getElementById('specOther'),
      specGeometry: document.getElementById('specGeometry'),
      specOxidation: document.getElementById('specOxidation'),
      specMass: document.getElementById('specMass'),
      compoundDescription: document.getElementById('compoundDescription')
    };

    const viewer = new window.MoleculeViewer3D(dom.viewer3d, {
      onAtomHover: handleAtomHover
    });

    const quizController = new window.FormulationQuizController({
      onOpenInExplorer: (topicId, compoundId) => {
        state.searchQuery = '';
        dom.searchInput.value = '';
        state.activeTopicId = topicId;
        state.activeCompoundId = compoundId;
        setActiveView('explore');
        renderAll({ scrollSelected: true });
      },
      onSwitchMode: (mode) => {
        setActiveView(mode);
      }
    });

    function setActiveView(view) {
      state.activeView = view;
      const isExplore = view === 'explore';

      dom.exploreWorkspace.hidden = !isExplore;
      dom.quizWorkspace.hidden = isExplore;

      dom.modeTabs.forEach((tab) => {
        const active = tab.dataset.view === view;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });

      if (isExplore) {
        quizController.deactivate();
        requestAnimationFrame(() => viewer.resize());
      } else {
        quizController.activate(view);
      }
    }

    dom.modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        setActiveView(tab.dataset.view);
      });
    });

    function normalizeText(str) {
      return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    }

    function getActiveTopic() {
      return topics.find((t) => t.id === state.activeTopicId) || topics[0];
    }

    function getVisibleEntries() {
      const q = normalizeText(state.searchQuery.trim());
      if (q) {
        return allEntries.filter(({ topic, compound }) => {
          const haystack = normalizeText(
            `${compound.formula} ${compound.name} ${compound.iupacComposition} ${compound.iupacOther} ${compound.geometry} ${compound.group || ''} ${compound.oxBadge || ''} ${compound.oxidationStates || ''} ${topic.title}`
          );
          return haystack.includes(q);
        });
      }
      const topic = getActiveTopic();
      if (!topic) return [];
      return topic.compounds.map((compound) => ({ topic, compound }));
    }

    function findEntryById(compoundId) {
      return allEntries.find((entry) => entry.compound.id === compoundId) || allEntries[0];
    }

    function renderStats() {
      dom.totalStats.textContent = `${allEntries.length} compuestos · ${topics.length} temas`;
    }

    function renderTopics() {
      dom.topicsGrid.innerHTML = '';
      const isSearching = state.searchQuery.trim().length > 0;

      topics.forEach((topic) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'topic-pill' + (!isSearching && topic.id === state.activeTopicId ? ' active' : '');
        btn.style.setProperty('--topic-accent', topic.accent);
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', String(!isSearching && topic.id === state.activeTopicId));

        btn.innerHTML = `
          <span class="topic-pill-left">
            <span class="topic-dot"></span>
            <span class="topic-pill-name">${topic.shortTitle}</span>
          </span>
          <span class="topic-pill-count">${topic.compounds.length}</span>
        `;

        btn.addEventListener('click', () => {
          state.searchQuery = '';
          dom.searchInput.value = '';
          state.activeTopicId = topic.id;
          if (topic.compounds.length > 0) {
            state.activeCompoundId = topic.compounds[0].id;
          }
          renderAll();
        });

        dom.topicsGrid.appendChild(btn);
      });
    }

    function renderTopicBanner(visibleEntries) {
      const isSearching = state.searchQuery.trim().length > 0;
      if (isSearching) {
        document.documentElement.style.setProperty('--current-topic-accent', '#38bdf8');
        dom.topicTitle.textContent = 'Resultados de búsqueda';
        dom.topicCount.textContent = `${visibleEntries.length}`;
        dom.topicSummary.textContent = `Coincidencias para «${state.searchQuery.trim()}» en todos los temas de Química Inorgánica.`;
        return;
      }

      const topic = getActiveTopic();
      if (!topic) return;
      document.documentElement.style.setProperty('--current-topic-accent', topic.accent);
      dom.topicTitle.textContent = topic.title;
      dom.topicCount.textContent = `${topic.compounds.length} compuestos`;
      dom.topicSummary.textContent = topic.summary;
    }

    function renderCompoundList(visibleEntries) {
      dom.compoundList.innerHTML = '';

      if (visibleEntries.length === 0) {
        dom.compoundList.innerHTML = `
          <div class="empty-search">
            No se encontró ningún compuesto para «${state.searchQuery.trim()}».<br />
            Prueba con fórmulas como <strong>HClO4</strong>, <strong>H2SO4</strong>, <strong>halogenos</strong> o <strong>NaCl</strong>.
          </div>
        `;
        return;
      }

      const isSearching = state.searchQuery.trim().length > 0;
      const groups = [];
      const groupMap = new Map();

      visibleEntries.forEach((entry) => {
        const groupName = isSearching
          ? entry.topic.title
          : (entry.compound.group || entry.topic.title);

        if (!groupMap.has(groupName)) {
          const bucket = { name: groupName, items: [] };
          groupMap.set(groupName, bucket);
          groups.push(bucket);
        }
        groupMap.get(groupName).items.push(entry);
      });

      const showGroupHeaders = groups.length > 1 || (!isSearching && groups.length === 1 && visibleEntries[0].compound.group);

      groups.forEach((group) => {
        if (showGroupHeaders) {
          const header = document.createElement('div');
          header.className = 'compound-group-header';
          header.innerHTML = `
            <span class="compound-group-title">${group.name}</span>
            <span class="compound-group-count">${group.items.length}</span>
          `;
          dom.compoundList.appendChild(header);
        }

        let prevSeries = null;

        group.items.forEach(({ topic, compound }) => {
          if (prevSeries && compound.series && compound.series !== prevSeries) {
            const divider = document.createElement('div');
            divider.className = 'compound-series-divider';
            dom.compoundList.appendChild(divider);
          }
          prevSeries = compound.series || null;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'compound-card' + (compound.id === state.activeCompoundId ? ' active' : '');
          btn.setAttribute('role', 'option');
          btn.setAttribute('aria-selected', String(compound.id === state.activeCompoundId));

          const oxHtml = compound.oxBadge
            ? `<span class="ox-badge">${compound.oxBadge}</span>`
            : '';

          btn.innerHTML = `
            <span class="compound-formula-chip">${compound.formulaHtml}</span>
            <span class="compound-card-info">
              <div class="compound-card-top">
                <div class="compound-card-name">${compound.name}</div>
                ${oxHtml}
              </div>
              <div class="compound-card-meta">${compound.geometry}</div>
            </span>
          `;

          btn.addEventListener('click', () => {
            state.activeTopicId = topic.id;
            state.activeCompoundId = compound.id;
            renderAll({ scrollSelected: false });
          });

          dom.compoundList.appendChild(btn);
        });
      });
    }

    function renderSeriesBar(compound) {
      if (!compound.series) {
        dom.seriesBar.hidden = true;
        dom.seriesChips.innerHTML = '';
        return;
      }

      const siblings = allEntries.filter((e) => e.compound.series === compound.series);
      if (siblings.length < 2) {
        dom.seriesBar.hidden = true;
        dom.seriesChips.innerHTML = '';
        return;
      }

      dom.seriesBar.hidden = false;
      dom.seriesLabel.textContent = 'Serie de oxidación';
      dom.seriesChips.innerHTML = '';

      siblings.forEach(({ topic, compound: item }) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'series-chip' + (item.id === compound.id ? ' active' : '');
        chip.innerHTML = `
          <span class="series-chip-formula">${item.formulaHtml}</span>
          ${item.oxBadge ? `<span class="series-chip-ox">${item.oxBadge}</span>` : ''}
        `;
        chip.title = `${item.name} (${item.oxidationStates})`;
        chip.addEventListener('click', () => {
          state.activeTopicId = topic.id;
          state.activeCompoundId = item.id;
          renderAll({ scrollSelected: true });
        });
        dom.seriesChips.appendChild(chip);
      });

      const isHalogenOxo = HALOGEN_SERIES.some((h) => h.seriesId === compound.series);
      if (isHalogenOxo) {
        const sep = document.createElement('span');
        sep.className = 'series-chip-sep';
        dom.seriesChips.appendChild(sep);

        const oxSuffixMatch = compound.id.match(/([234])$/);
        const oxSuffix = oxSuffixMatch ? oxSuffixMatch[1] : '';

        HALOGEN_SERIES.forEach((hal) => {
          const halBtn = document.createElement('button');
          halBtn.type = 'button';
          halBtn.className = 'series-halogen-btn' + (hal.seriesId === compound.series ? ' active' : '');
          halBtn.textContent = hal.label;
          halBtn.title = `Ver oxoácidos análogos de ${hal.label}`;
          halBtn.addEventListener('click', () => {
            const targetId = `${hal.prefix}${oxSuffix}`;
            const targetEntry = findEntryById(targetId);
            if (targetEntry) {
              state.activeTopicId = targetEntry.topic.id;
              state.activeCompoundId = targetEntry.compound.id;
              renderAll({ scrollSelected: true });
            }
          });
          dom.seriesChips.appendChild(halBtn);
        });
      }
    }

    function renderActiveCompound(visibleEntries) {
      const entry = findEntryById(state.activeCompoundId);
      if (!entry) return;

      const { topic, compound } = entry;
      document.documentElement.style.setProperty('--current-topic-accent', topic.accent);

      dom.compoundTopicTag.textContent = compound.group || topic.title;
      dom.compoundBondBadge.textContent = compound.bondType;
      dom.compoundFormula.innerHTML = compound.formulaHtml;
      dom.compoundName.textContent = compound.name;

      renderSeriesBar(compound);

      dom.specIupac.textContent = compound.iupacComposition;
      dom.specOther.textContent = compound.iupacOther;
      dom.specGeometry.textContent = compound.geometry;
      dom.specOxidation.textContent = compound.oxidationStates;
      dom.specMass.textContent = compound.molarMass;
      dom.compoundDescription.textContent = compound.description;

      const idx = visibleEntries.findIndex((item) => item.compound.id === compound.id);
      dom.navCounter.textContent = idx !== -1 ? `${idx + 1} / ${visibleEntries.length}` : '—';

      const counts = new Map();
      compound.atoms.forEach((a) => {
        counts.set(a.el, (counts.get(a.el) || 0) + 1);
      });

      dom.atomLegend.innerHTML = '';
      counts.forEach((count, sym) => {
        const info = elements[sym] || { symbol: sym, name: sym, color: '#cbd5e1' };
        const chip = document.createElement('div');
        chip.className = 'legend-chip';
        chip.innerHTML = `
          <span class="legend-swatch" style="background-color: ${info.color}"></span>
          <span class="legend-symbol">${info.symbol}</span>
          <span>${info.name}</span>
          <span class="legend-count">×${count}</span>
        `;
        dom.atomLegend.appendChild(chip);
      });

      viewer.loadCompound(compound);
    }

    function handleAtomHover(elementInfo, pos) {
      if (!elementInfo || !pos) {
        dom.atomTooltip.hidden = true;
        return;
      }

      dom.atomTooltip.innerHTML = `
        <span class="tooltip-swatch" style="background-color: ${elementInfo.color}"></span>
        <div>
          <div class="tooltip-main">${elementInfo.name} (${elementInfo.symbol})</div>
          <div class="tooltip-sub">Z = ${elementInfo.z} · ${elementInfo.mass} u</div>
        </div>
      `;

      const stageWidth = dom.viewer3d.clientWidth || 600;
      const flipLeft = pos.x > stageWidth - 210;
      dom.atomTooltip.style.left = `${pos.x}px`;
      dom.atomTooltip.style.top = `${pos.y}px`;
      dom.atomTooltip.style.transform = flipLeft ? 'translate(-108%, -50%)' : 'translate(14px, -50%)';
      dom.atomTooltip.hidden = false;
    }

    function navigateRelative(delta) {
      const visibleEntries = getVisibleEntries();
      if (visibleEntries.length === 0) return;

      const currentIdx = visibleEntries.findIndex((e) => e.compound.id === state.activeCompoundId);
      const nextIdx = currentIdx === -1
        ? 0
        : (currentIdx + delta + visibleEntries.length) % visibleEntries.length;

      const nextEntry = visibleEntries[nextIdx];
      state.activeTopicId = nextEntry.topic.id;
      state.activeCompoundId = nextEntry.compound.id;
      renderAll({ scrollSelected: true });
    }

    function renderAll(options = {}) {
      const { scrollSelected = false } = options;
      const visibleEntries = getVisibleEntries();

      renderTopics();
      renderTopicBanner(visibleEntries);
      renderCompoundList(visibleEntries);
      renderActiveCompound(visibleEntries);

      if (scrollSelected) {
        const activeCard = dom.compoundList.querySelector('.compound-card.active');
        if (activeCard) {
          activeCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    }

    dom.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      const visibleEntries = getVisibleEntries();
      renderTopics();
      renderTopicBanner(visibleEntries);
      renderCompoundList(visibleEntries);

      const idx = visibleEntries.findIndex((item) => item.compound.id === state.activeCompoundId);
      dom.navCounter.textContent = idx !== -1 ? `${idx + 1} / ${visibleEntries.length}` : '—';
    });

    dom.prevBtn.addEventListener('click', () => navigateRelative(-1));
    dom.nextBtn.addEventListener('click', () => navigateRelative(1));

    dom.modeBallStick.addEventListener('click', () => {
      dom.modeBallStick.classList.add('active');
      dom.modeSpaceFill.classList.remove('active');
      viewer.setMode('ball-stick');
    });

    dom.modeSpaceFill.addEventListener('click', () => {
      dom.modeSpaceFill.classList.add('active');
      dom.modeBallStick.classList.remove('active');
      viewer.setMode('space-fill');
    });

    dom.toggleLabelsBtn.addEventListener('click', () => {
      const next = !viewer.showLabels;
      viewer.setShowLabels(next);
      dom.toggleLabelsBtn.classList.toggle('active', next);
      dom.toggleLabelsBtn.setAttribute('aria-pressed', String(next));
    });

    dom.toggleRotateBtn.addEventListener('click', () => {
      const next = !viewer.autoRotate;
      viewer.setAutoRotate(next);
      dom.toggleRotateBtn.classList.toggle('active', next);
      dom.toggleRotateBtn.setAttribute('aria-pressed', String(next));
    });

    dom.resetViewBtn.addEventListener('click', () => {
      viewer.resetView();
    });

    window.addEventListener('keydown', (e) => {
      if (state.activeView !== 'explore') return;
      if (document.activeElement === dom.searchInput) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateRelative(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateRelative(-1);
      }
    });

    renderStats();
    renderAll();
  }

  async function bootstrap() {
    const fallbackOverlay = document.getElementById('dataFallbackOverlay');
    const fallbackMessage = document.getElementById('dataFallbackMessage');
    const fileInput = document.getElementById('jsonFileInput');

    try {
      await window.ChemDataLoader.loadChemistryData('data/compuestos.json');
      startApplication();
    } catch (err) {
      console.error('Error cargando data/compuestos.json:', err);
      if (fallbackOverlay) {
        fallbackOverlay.hidden = false;
      }
      if (fileInput) {
        fileInput.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            const text = await file.text();
            window.ChemDataLoader.hydrateChemistryPayload(JSON.parse(text));
            fallbackOverlay.hidden = true;
            startApplication();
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
