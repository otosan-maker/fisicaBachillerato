/**
 * Motor 3D de visualización molecular basado en Three.js
 * Soporta rotación libre (OrbitControls), estilos Bolas y varillas / Espacio lleno,
 * enlaces simples/dobles/triples/iónicos, etiquetas 3D y detección de átomos al pasar el cursor.
 */

class MoleculeViewer3D {
  constructor(container, options = {}) {
    this.container = container;
    this.onAtomHover = options.onAtomHover || (() => {});

    this.mode = 'ball-stick'; // 'ball-stick' | 'space-fill'
    this.showLabels = false;
    this.autoRotate = true;
    this.currentCompound = null;

    this.atomMeshes = [];
    this.labelSprites = [];
    this.hoveredMesh = null;
    this.disposables = [];

    this.defaultCameraPos = new THREE.Vector3(0, 1.4, 7.5);
    this.entryProgress = 1;

    this._initScene();
    this._initEvents();
    this._animate();
  }

  _initScene() {
    const width = this.container.clientWidth || 640;
    const height = this.container.clientHeight || 480;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.copy(this.defaultCameraPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);

    // Iluminación de estudio científico para dar volumen y brillo a las esferas
    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 0.85);
    hemiLight.position.set(0, 12, 0);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(6, 9, 8);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    fillLight.position.set(-8, -4, 6);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.65);
    rimLight.position.set(-4, 6, -9);
    this.scene.add(rimLight);

    // Grupo contenedor de la molécula
    this.moleculeGroup = new THREE.Group();
    this.scene.add(this.moleculeGroup);

    // Controles orbitales
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.7;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 22;
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 1.4;

    // Raycaster para inspeccionar átomos
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-999, -999);
    this.isDragging = false;
  }

  _initEvents() {
    const dom = this.renderer.domElement;

    this._onPointerMove = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._lastClientPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (!this.isDragging) {
        this._checkHover();
      }
    };

    this._onPointerDown = () => {
      this.isDragging = true;
      this._clearHover();
    };

    this._onPointerUp = () => {
      this.isDragging = false;
    };

    this._onPointerLeave = () => {
      this.isDragging = false;
      this.pointer.set(-999, -999);
      this._clearHover();
    };

    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointerleave', this._onPointerLeave);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);
    } else {
      this._onWindowResize = () => this.resize();
      window.addEventListener('resize', this._onWindowResize);
    }
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  loadCompound(compound, options = {}) {
    const { preserveCamera = false } = options;
    this.currentCompound = compound;
    this._clearMolecule();

    if (!compound) return;

    const elements = window.CHEM_ELEMENTS;
    const rawPositions = compound.atoms.map((a) => new THREE.Vector3(a.pos[0], a.pos[1], a.pos[2]));

    // Centrar la molécula en su centro geométrico
    const box = new THREE.Box3();
    rawPositions.forEach((p) => box.expandByPoint(p));
    const center = new THREE.Vector3();
    box.getCenter(center);

    const centeredPositions = rawPositions.map((p) => p.clone().sub(center));

    // Construir átomos
    compound.atoms.forEach((atom, index) => {
      const elInfo = elements[atom.el] || {
        symbol: atom.el,
        name: atom.el,
        z: '?',
        mass: '?',
        color: '#cbd5e1',
        textColor: '#0f172a',
        radius: 0.45,
        vdw: 1.5
      };

      const radius = this.mode === 'space-fill' ? elInfo.vdw * 0.72 : elInfo.radius;
      const geo = new THREE.SphereGeometry(radius, 36, 28);
      const atomColor = new THREE.Color(elInfo.color).convertSRGBToLinear();
      const mat = new THREE.MeshStandardMaterial({
        color: atomColor,
        roughness: 0.26,
        metalness: 0.06,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0
      });

      this.disposables.push(geo, mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(centeredPositions[index]);
      mesh.userData = {
        atomIndex: index,
        element: elInfo,
        baseColor: new THREE.Color(elInfo.color)
      };

      this.moleculeGroup.add(mesh);
      this.atomMeshes.push(mesh);

      // Etiqueta sprite 3D (visible según toggle)
      const labelSprite = this._createLabelSprite(elInfo.symbol, elInfo.color, elInfo.textColor);
      labelSprite.position.copy(centeredPositions[index]);
      labelSprite.visible = this.showLabels;
      this.moleculeGroup.add(labelSprite);
      this.labelSprites.push(labelSprite);
    });

    // Construir enlaces (solo en modo Bolas y varillas)
    if (this.mode === 'ball-stick' && Array.isArray(compound.bonds)) {
      compound.bonds.forEach(([idxA, idxB, order = 1]) => {
        const posA = centeredPositions[idxA];
        const posB = centeredPositions[idxB];
        const elA = elements[compound.atoms[idxA].el] || { color: '#cbd5e1' };
        const elB = elements[compound.atoms[idxB].el] || { color: '#cbd5e1' };

        if (order === 0) {
          this._addIonicGuide(posA, posB);
        } else {
          this._addCovalentBond(posA, posB, elA.color, elB.color, order);
        }
      });
    }

    // Calcular distancia óptima de cámara
    if (!preserveCamera) {
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxRadius = Math.max(size.length() * 0.5, 1.35) + (this.mode === 'space-fill' ? 1.1 : 0.6);
      const fovRad = (this.camera.fov * Math.PI) / 180;
      const dist = Math.max((maxRadius / Math.sin(fovRad / 2)) * 1.18, 4.8);

      this.defaultCameraPos.set(dist * 0.24, dist * 0.22, dist);
      this.camera.position.copy(this.defaultCameraPos);
      this.controls.target.set(0, 0, 0);
      this.controls.update();

      // Animación suave de entrada
      this.entryProgress = 0;
      this.moleculeGroup.scale.setScalar(0.82);
    }
  }

  _addCovalentBond(posA, posB, colorA, colorB, order) {
    const dir = new THREE.Vector3().subVectors(posB, posA);
    const length = dir.length();
    if (length < 0.001) return;

    const unitDir = dir.clone().normalize();
    const mid = new THREE.Vector3().addVectors(posA, posB).multiplyScalar(0.5);

    // Vector perpendicular para separar enlaces dobles/triples
    let perp = new THREE.Vector3(0, 0, 1).cross(unitDir);
    if (perp.lengthSq() < 0.01) {
      perp = new THREE.Vector3(0, 1, 0).cross(unitDir);
    }
    perp.normalize();

    const perp2 = new THREE.Vector3().crossVectors(unitDir, perp).normalize();

    let offsets = [new THREE.Vector3(0, 0, 0)];
    let stickRadius = 0.095;

    if (order === 2) {
      stickRadius = 0.068;
      const sep = 0.115;
      offsets = [
        perp.clone().multiplyScalar(sep),
        perp.clone().multiplyScalar(-sep)
      ];
    } else if (order === 3) {
      stickRadius = 0.056;
      const sep = 0.125;
      offsets = [
        perp.clone().multiplyScalar(sep),
        perp.clone().multiplyScalar(-sep * 0.5).add(perp2.clone().multiplyScalar(sep * 0.866)),
        perp.clone().multiplyScalar(-sep * 0.5).add(perp2.clone().multiplyScalar(-sep * 0.866))
      ];
    }

    const halfLength = length * 0.5;
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, unitDir);

    const matA = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorA).convertSRGBToLinear(),
      roughness: 0.36,
      metalness: 0.05
    });
    const matB = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorB).convertSRGBToLinear(),
      roughness: 0.36,
      metalness: 0.05
    });
    const geo = new THREE.CylinderGeometry(stickRadius, stickRadius, halfLength, 16);
    this.disposables.push(geo, matA, matB);

    offsets.forEach((offset) => {
      const centerA = new THREE.Vector3().addVectors(posA, mid).multiplyScalar(0.5).add(offset);
      const centerB = new THREE.Vector3().addVectors(mid, posB).multiplyScalar(0.5).add(offset);

      const meshA = new THREE.Mesh(geo, matA);
      meshA.position.copy(centerA);
      meshA.quaternion.copy(quat);
      this.moleculeGroup.add(meshA);

      const meshB = new THREE.Mesh(geo, matB);
      meshB.position.copy(centerB);
      meshB.quaternion.copy(quat);
      this.moleculeGroup.add(meshB);
    });
  }

  _addIonicGuide(posA, posB) {
    // Representación discontinua de atracción electrostática / red iónica
    const dir = new THREE.Vector3().subVectors(posB, posA);
    const length = dir.length();
    if (length < 0.001) return;

    const unitDir = dir.clone().normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, unitDir);

    const segments = 5;
    const dashLen = (length / segments) * 0.45;
    const geo = new THREE.CylinderGeometry(0.042, 0.042, dashLen, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.5,
      transparent: true,
      opacity: 0.55
    });
    this.disposables.push(geo, mat);

    for (let i = 0; i < segments; i++) {
      const t = (i + 0.5) / segments;
      const pos = new THREE.Vector3().lerpVectors(posA, posB, t);
      const dash = new THREE.Mesh(geo, mat);
      dash.position.copy(pos);
      dash.quaternion.copy(quat);
      this.moleculeGroup.add(dash);
    }
  }

  _createLabelSprite(symbol, bgColor, textColor) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Círculo limpio de alto contraste
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = bgColor;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 44px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, size / 2, size / 2 + 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const material = new THREE.SpriteMaterial({
      map: texture,
      depthTest: false,
      depthWrite: false,
      transparent: true
    });
    this.disposables.push(texture, material);

    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.62, 0.62, 1);
    sprite.renderOrder = 999;
    return sprite;
  }

  _checkHover() {
    if (!this.atomMeshes.length) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.atomMeshes, false);

    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      if (this.hoveredMesh !== hitMesh) {
        this._clearHover();
        this.hoveredMesh = hitMesh;
        this.hoveredMesh.material.emissive.setHex(0x38bdf8);
        this.hoveredMesh.material.emissiveIntensity = 0.28;
      }
      this.renderer.domElement.style.cursor = 'pointer';
      this.onAtomHover(hitMesh.userData.element, this._lastClientPos);
    } else {
      this._clearHover();
    }
  }

  _clearHover() {
    if (this.hoveredMesh) {
      this.hoveredMesh.material.emissive.setHex(0x000000);
      this.hoveredMesh.material.emissiveIntensity = 0;
      this.hoveredMesh = null;
    }
    this.renderer.domElement.style.cursor = 'grab';
    this.onAtomHover(null, null);
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    if (this.currentCompound) {
      this.loadCompound(this.currentCompound, { preserveCamera: true });
    }
  }

  setShowLabels(show) {
    this.showLabels = Boolean(show);
    this.labelSprites.forEach((sprite) => {
      sprite.visible = this.showLabels;
    });
  }

  setAutoRotate(enabled) {
    this.autoRotate = Boolean(enabled);
    this.controls.autoRotate = this.autoRotate;
  }

  resetView() {
    this.camera.position.copy(this.defaultCameraPos);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  _clearMolecule() {
    this._clearHover();
    while (this.moleculeGroup.children.length > 0) {
      this.moleculeGroup.remove(this.moleculeGroup.children[0]);
    }
    this.disposables.forEach((item) => {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    });
    this.disposables = [];
    this.atomMeshes = [];
    this.labelSprites = [];
  }

  _animate() {
    this._rafId = requestAnimationFrame(() => this._animate());

    if (this.entryProgress < 1) {
      this.entryProgress = Math.min(1, this.entryProgress + 0.08);
      const eased = 1 - Math.pow(1 - this.entryProgress, 3);
      this.moleculeGroup.scale.setScalar(0.82 + 0.18 * eased);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this._clearMolecule();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._onWindowResize) window.removeEventListener('resize', this._onWindowResize);
    window.removeEventListener('pointerup', this._onPointerUp);
    this.renderer.dispose();
  }
}

window.MoleculeViewer3D = MoleculeViewer3D;
