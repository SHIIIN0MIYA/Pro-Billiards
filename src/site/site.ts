import { drawCollectionFelt } from '../game/graphics/CollectionArtwork';
import './site.css';
import * as THREE from 'three';
import { CUE_SKINS, CueSkin, FELT_THEMES, FeltTheme } from '../game/constants';
import { createArenaEnvMap, createBallTexture, createCuePatternTexture } from '../game/graphics/ProceduralTextures';

/* ==================== 1. REAL-TIME 3D STUDIO HERO ==================== */
function initHero3D(): void {
  const canvas = document.getElementById('hero-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.environment = createArenaEnvMap(renderer);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
  camera.position.set(0, 0.25, 6.2);

  // Dramatic Apple-style rim & key studio lights
  const hemi = new THREE.HemisphereLight('#dbeafe', '#0f172a', 0.9);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#ffffff', 2.4);
  keyLight.position.set(3.5, 4.5, 4.5);
  scene.add(keyLight);

  const cyanRim = new THREE.PointLight('#38bdf8', 5.5, 14, 1.5);
  cyanRim.position.set(-4.0, 1.8, -1.6);
  scene.add(cyanRim);

  const goldRim = new THREE.PointLight('#facc15', 3.4, 12, 1.6);
  goldRim.position.set(3.8, -1.6, 1.4);
  scene.add(goldRim);

  const stage = new THREE.Group();
  scene.add(stage);

  // Helper to create an ultra-glossy phenolic studio ball
  const makeBall = (id: number, r: number, pos: [number, number, number], rot: [number, number, number]) => {
    const tex = createBallTexture(id);
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.06,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 0.98,
      envMapIntensity: 1.6,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 36), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    stage.add(mesh);
    return mesh;
  };

  // Hero Black 8-Ball (right-center behind hero copy), Pro-Cup Red-Dot Cue Ball (left), 9-Ball & 1-Ball orbiting
  const eightBall = makeBall(8, 1.08, [2.35, 0.12, -0.35], [0.22, -1.12, 0.12]);
  const cueBall = makeBall(0, 0.78, [-2.45, -0.45, 0.25], [0.35, 0.65, -0.15]);
  const nineBall = makeBall(9, 0.52, [-1.55, 1.52, -1.75], [0.5, -0.4, 0.2]);
  const oneBall = makeBall(1, 0.44, [1.55, -1.48, -1.55], [-0.3, 0.9, 0.1]);

  // Diagonal metallic & maple championship cue stick sweeping cleanly across background
  const cueGroup = new THREE.Group();
  const addCueSeg = (r1: number, r2: number, len: number, xStart: number, color: string, metalness = 0.2, roughness = 0.25) => {
    const geo = new THREE.CylinderGeometry(r1, r2, len, 20);
    geo.rotateZ(-Math.PI / 2);
    const mat = new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.8 });
    const m = new THREE.Mesh(geo, mat);
    m.position.x = xStart - len * 0.5;
    cueGroup.add(m);
  };
  let cx = 3.2;
  addCueSeg(0.032, 0.034, 0.05, cx, '#2563eb', 0.1, 0.85); cx -= 0.05;
  addCueSeg(0.034, 0.036, 0.13, cx, '#f8fafc', 0.05, 0.2); cx -= 0.13;
  addCueSeg(0.036, 0.056, 3.0, cx, '#e8cda0', 0.05, 0.25); cx -= 3.0;
  addCueSeg(0.057, 0.059, 0.12, cx, '#d4af37', 0.92, 0.18); cx -= 0.12;
  addCueSeg(0.059, 0.072, 1.4, cx, '#171314', 0.15, 0.22); cx -= 1.4;
  addCueSeg(0.072, 0.074, 0.09, cx, '#38bdf8', 0.6, 0.2); cx -= 0.09;
  addCueSeg(0.074, 0.088, 2.2, cx, '#0f172a', 0.25, 0.55);

  cueGroup.position.set(0.15, -0.35, -1.25);
  cueGroup.rotation.set(0.12, -0.22, 0.34);
  stage.add(cueGroup);

  // Subtle floating studio light dust particles
  const pCount = 130;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 14;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.5;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: '#7dd3fc',
    size: 0.038,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const dust = new THREE.Points(pGeo, pMat);
  scene.add(dust);

  let baseCamZ = 6.2;
  const resize = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    // Pull back and bring balls inward on narrow portrait phones so they stay framed instead of clipped
    const isPortrait = aspect < 0.85;
    baseCamZ = isPortrait ? 8.4 : 6.2;
    eightBall.position.x = isPortrait ? 1.32 : 2.35;
    cueBall.position.x = isPortrait ? -1.38 : -2.45;
    nineBall.position.x = isPortrait ? -1.05 : -1.55;
    oneBall.position.x = isPortrait ? 1.05 : 1.55;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  let mouseX = 0;
  let mouseY = 0;
  let smoothMx = 0;
  let smoothMy = 0;
  window.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    mouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  });

  const clock = new THREE.Clock();
  const heroSection = document.getElementById('hero');

  const tick = () => {
    requestAnimationFrame(tick);
    const t = clock.getElapsedTime();

    // Pause heavy rendering once hero is scrolled completely off screen
    if (heroSection && heroSection.getBoundingClientRect().bottom < -120) return;

    const scrollFrac = Math.min(1, Math.max(0, window.scrollY / Math.max(1, window.innerHeight)));
    smoothMx += (mouseX - smoothMx) * 0.05;
    smoothMy += (mouseY - smoothMy) * 0.05;

    // Smooth cinematic floating + mouse parallax + scroll zoom
    eightBall.position.y = 0.12 + Math.sin(t * 0.9) * 0.14 - scrollFrac * 0.6;
    eightBall.rotation.y = -1.12 + Math.sin(t * 0.45) * 0.32 + smoothMx * 0.25;
    eightBall.rotation.x = 0.22 + Math.cos(t * 0.55) * 0.14 + smoothMy * 0.18;

    cueBall.position.y = -0.45 + Math.cos(t * 1.05) * 0.13 + scrollFrac * 0.45;
    cueBall.rotation.y = 0.65 + t * 0.28;
    cueBall.rotation.x = 0.35 + Math.sin(t * 0.6) * 0.2;

    nineBall.position.y = 1.52 + Math.sin(t * 0.8 + 1.4) * 0.12;
    nineBall.rotation.y = -0.4 - t * 0.22;

    oneBall.position.y = -1.48 + Math.cos(t * 0.85 + 0.8) * 0.11;
    oneBall.rotation.y = 0.9 + t * 0.25;

    cueGroup.position.y = -0.35 + Math.sin(t * 0.7) * 0.08;
    cueGroup.rotation.z = 0.34 + Math.sin(t * 0.4) * 0.03 - scrollFrac * 0.15;

    stage.rotation.y = smoothMx * 0.14 + scrollFrac * 0.25;
    stage.rotation.x = -smoothMy * 0.08;
    camera.position.z = baseCamZ - scrollFrac * 1.35;

    dust.rotation.y = t * 0.025;
    dust.position.y = -scrollFrac * 0.9;

    renderer.render(scene, camera);
  };
  tick();
}

/* ==================== 2. SCROLL PROGRESS, NAV & REVEALS ==================== */
function initScrollEffects(): void {
  const progressBar = document.getElementById('scroll-progress-bar');
  const nav = document.getElementById('site-nav');
  const words = Array.from(document.querySelectorAll<HTMLElement>('.m-word'));
  const manifesto = document.getElementById('manifesto-text');
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-links a'));
  const sectionIds = navLinks.map((a) => a.getAttribute('href')?.slice(1) || '').filter(Boolean);

  const onScroll = () => {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
    if (progressBar) progressBar.style.width = `${pct.toFixed(2)}%`;
    if (nav) nav.classList.toggle('scrolled', window.scrollY > 24);

    // Apple-style word-by-word illumination as manifesto moves through viewport
    if (manifesto && words.length) {
      const rect = manifesto.getBoundingClientRect();
      const start = window.innerHeight * 0.86;
      const end = window.innerHeight * 0.22;
      const prog = Math.min(1, Math.max(0, (start - rect.top) / Math.max(1, start - end)));
      const litCount = Math.floor(prog * (words.length + 0.5));
      words.forEach((w, idx) => {
        w.classList.toggle('lit', idx < litCount);
      });
    }

    // Highlight active section in sticky nav
    let activeId = '';
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 160) activeId = id;
    }
    navLinks.forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === `#${activeId}`);
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal observer + Count-up metrics
  const revealObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        revealObs.unobserve(entry.target);

        const counters = entry.target.querySelectorAll<HTMLElement>('.count-up');
        counters.forEach((el) => {
          const target = Number(el.dataset.target || '0');
          if (target === 0) {
            el.textContent = '0';
            return;
          }
          const duration = 1100;
          const t0 = performance.now();
          const step = (now: number) => {
            const p = Math.min(1, (now - t0) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = String(Math.round(target * eased));
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }
    },
    { threshold: 0.14 }
  );
  document.querySelectorAll('.reveal').forEach((el) => revealObs.observe(el));

  // Mouse-following spotlight glow on every .spotlight-card (desktop mouse only)
  document.querySelectorAll<HTMLElement>('.spotlight-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  // Subtle Apple magnetic pull on hero CTA buttons (desktop mouse only)
  document.querySelectorAll<HTMLElement>('.magnetic').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width * 0.5)) * 0.12;
      const dy = (e.clientY - (r.top + r.height * 0.5)) * 0.12;
      btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

/* ==================== 3. STICKY SCROLL-SCRUBBED CINEMA STAGE ==================== */
function initCinemaStage(): void {
  const wrapper = document.getElementById('cinema');
  const canvas = document.getElementById('cinema-canvas') as HTMLCanvasElement | null;
  const hudTag = document.getElementById('cinema-hud-tag');
  const chapters = Array.from(document.querySelectorAll<HTMLElement>('.cinema-chapter'));
  const dots = Array.from(document.querySelectorAll<HTMLButtonElement>('.c-dot'));
  const mobileTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.cinema-mobile-tab'));
  if (!wrapper || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const labels = [
    '01 / 04 · 480Hz 物理与三赛制内核',
    '02 / 04 · 扎杆弧线 · 跳球 · 15 关残局',
    '03 / 04 · 桌底电动机械回球系统',
    '04 / 04 · 9 款小游戏擂台 · 举牌与弹幕',
  ];

  let activeBeat = 0;
  let manualOverrideUntil = 0;

  const setActiveBeat = (beat: number) => {
    activeBeat = Math.max(0, Math.min(3, beat));
    if (hudTag) hudTag.textContent = labels[activeBeat];
    chapters.forEach((ch, idx) => ch.classList.toggle('active', idx === activeBeat));
    dots.forEach((d, idx) => d.classList.toggle('active', idx === activeBeat));
    mobileTabs.forEach((tab, idx) => tab.classList.toggle('active', idx === activeBeat));
  };

  const isCompactCinema = () =>
    window.innerWidth <= 720 || (window.innerWidth <= 1024 && window.innerHeight <= 560);

  const bindBeatTrigger = (btn: HTMLButtonElement) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.beat || '0');
      setActiveBeat(idx);
      manualOverrideUntil = performance.now() + 1800;
      if (!isCompactCinema()) {
        const rect = wrapper.getBoundingClientRect();
        const top = window.scrollY + rect.top;
        const maxScroll = Math.max(1, wrapper.offsetHeight - window.innerHeight);
        window.scrollTo({ top: top + (idx / 3.4) * maxScroll, behavior: 'smooth' });
      }
    });
  };
  dots.forEach(bindBeatTrigger);
  mobileTabs.forEach(bindBeatTrigger);

  // Horizontal touch swipe on the cinema canvas for mobile browsers
  let touchStartX = 0;
  let touchStartY = 0;
  const shell = canvas.parentElement;
  shell?.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );
  shell?.addEventListener(
    'touchend',
    (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        const next = dx < 0 ? (activeBeat + 1) % 4 : (activeBeat + 3) % 4;
        setActiveBeat(next);
        manualOverrideUntil = performance.now() + 1800;
      }
    },
    { passive: true }
  );

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, canvas.clientWidth);
    const h = Math.max(200, canvas.clientHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const drawBall2D = (x: number, y: number, r: number, color: string, num?: string) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y + 3, r * 1.05, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();

    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.24, color);
    g.addColorStop(1, '#080c14');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    if (num) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round(r * 0.62)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, x, y + 0.5);
    }
    ctx.restore();
  };

  const drawFrame = (nowMs: number) => {
    requestAnimationFrame(drawFrame);
    const rect = wrapper.getBoundingClientRect();
    if (rect.bottom < -120 || rect.top > window.innerHeight + 120) return;

    const t = nowMs * 0.001;
    if (!isCompactCinema() && nowMs > manualOverrideUntil) {
      const scrollable = Math.max(1, wrapper.offsetHeight - window.innerHeight);
      const frac = Math.min(0.999, Math.max(0, -rect.top / scrollable));
      const beat = Math.min(3, Math.floor(frac * 4));
      if (beat !== activeBeat) setActiveBeat(beat);
    }

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    // Subtle technical grid backdrop
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 36) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 36) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    if (activeBeat === 0) {
      // Beat 0: 240Hz Spin Physics & WPA Table Geometry
      const padX = w * 0.1;
      const padY = h * 0.2;
      const tw = w * 0.8;
      const th = h * 0.6;

      // Table frame + felt
      ctx.fillStyle = '#3b2416';
      ctx.beginPath(); ctx.roundRect(padX - 14, padY - 14, tw + 28, th + 28, 16); ctx.fill();
      const feltG = ctx.createLinearGradient(padX, padY, padX + tw, padY + th);
      feltG.addColorStop(0, '#1e6eb8');
      feltG.addColorStop(1, '#124a82');
      ctx.fillStyle = feltG;
      ctx.beginPath(); ctx.roundRect(padX, padY, tw, th, 8); ctx.fill();

      // 6 dark pockets
      const pockets = [
        [padX, padY], [padX + tw * 0.5, padY], [padX + tw, padY],
        [padX, padY + th], [padX + tw * 0.5, padY + th], [padX + tw, padY + th],
      ];
      for (const [px, py] of pockets) {
        ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fillStyle = '#050810'; ctx.fill();
      }

      // Animated strike cycle
      const cycle = (t * 0.45) % 1;
      const cx0 = padX + tw * 0.22;
      const cy0 = padY + th * 0.56;
      const tx0 = padX + tw * 0.58;
      const ty0 = padY + th * 0.42;

      // Dashed prediction path + tangent deflection
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(tx0 - 18, ty0 + 7); ctx.stroke();
      ctx.setLineDash([]);

      // Target ball pocket path
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(padX + tw - 8, padY + 8); ctx.stroke();

      // Cue ball post-contact follow arc
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx0 - 18, ty0 + 7);
      ctx.quadraticCurveTo(tx0 + 40, ty0 + 48, tx0 + 95, ty0 + 82);
      ctx.stroke();

      let curCueX = cx0;
      let curCueY = cy0;
      let curObjX = tx0;
      let curObjY = ty0;
      if (cycle < 0.45) {
        const p = cycle / 0.45;
        curCueX = cx0 + (tx0 - 18 - cx0) * p;
        curCueY = cy0 + (ty0 + 7 - cy0) * p;
      } else {
        const p = (cycle - 0.45) / 0.55;
        const ease = 1 - Math.pow(1 - p, 2);
        curObjX = tx0 + (padX + tw - 8 - tx0) * ease;
        curObjY = ty0 + (padY + 8 - ty0) * ease;
        curCueX = tx0 - 18 + (tx0 + 95 - (tx0 - 18)) * ease;
        curCueY = ty0 + 7 + (ty0 + 82 - (ty0 + 7)) * ease;
      }

      drawBall2D(curCueX, curCueY, 13, '#f8fafc');
      // Red spin dot rotating on cue ball
      ctx.beginPath();
      ctx.arc(curCueX + Math.cos(t * 7) * 5, curCueY + Math.sin(t * 7) * 5, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = '#e11d48';
      ctx.fill();

      drawBall2D(curObjX, curObjY, 13, '#eab308', '9');

      // Telemetry pills
      const compact = w < 460;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.font = compact ? '700 9.5px monospace' : '700 11px monospace';
      ctx.fillText(
        compact
          ? '480Hz  |  8/9-BALL & SNOOKER  |  JUMP & MASSE'
          : 'SUBSTEP: 480Hz  |  8-BALL / 9-BALL / SNOOKER  |  JUMP & MASSE',
        padX,
        padY + th + (compact ? 22 : 34)
      );
    } else if (activeBeat === 1) {
      // Beat 1: Elevated Masse Curve bypassing obstacle ball!
      const padX = w * 0.08;
      const padY = h * 0.18;
      const tw = w * 0.84;
      const th = h * 0.64;

      ctx.fillStyle = '#10243d';
      ctx.beginPath(); ctx.roundRect(padX, padY, tw, th, 14); ctx.fill();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const startX = padX + tw * 0.18;
      const startY = padY + th * 0.66;
      const obsX = padX + tw * 0.48;
      const obsY = padY + th * 0.56;
      const endX = padX + tw * 0.82;
      const endY = padY + th * 0.44;
      const ctrlX = padX + tw * 0.48;
      const ctrlY = padY + th * 0.12;

      // Glowing purple Masse arc
      ctx.save();
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([9, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();
      ctx.restore();

      // Target ball + obstacle ball
      drawBall2D(obsX, obsY, 14, '#ef4444', '3');
      drawBall2D(endX + 18, endY - 6, 14, '#111827', '8');

      // Animated cue ball traveling along purple quadratic curve
      const u = (t * 0.42) % 1;
      const bx = (1 - u) * (1 - u) * startX + 2 * (1 - u) * u * ctrlX + u * u * endX;
      const by = (1 - u) * (1 - u) * startY + 2 * (1 - u) * u * ctrlY + u * u * endY;
      drawBall2D(bx, by, 13, '#ffffff');

      // Exact resting ring
      ctx.beginPath();
      ctx.arc(endX, endY, 15 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Elevation angle gauge in corner
      const compact = w < 460;
      const elevAngle = 35 + Math.sin(t * 1.4) * 22;
      ctx.fillStyle = '#e9d5ff';
      ctx.font = compact ? '700 9.5px monospace' : '700 12px monospace';
      ctx.fillText(
        compact
          ? `ELEVATION: ${elevAngle.toFixed(0)}°  |  MASSE SWERVE  |  STOP RING`
          : `ELEVATION: ${elevAngle.toFixed(0)}°  |  MASSE SWERVE ACTIVE  |  EXACT STOP RING`,
        padX + (compact ? 10 : 14),
        padY + th - (compact ? 10 : 14)
      );
    } else if (activeBeat === 2) {
      // Beat 2: Under-Table Electromechanical Ball Return Cutaway Schematic
      const left = w * 0.08;
      const right = w * 0.92;
      const midY = h * 0.56;

      // Table top slate bar
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(left, h * 0.22, right - left, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(left, h * 0.22, right - left, 3);

      // Pocket funnels dropping into sloped gullies
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      const funnelXs = [left + 30, (left + right) * 0.45, right - 110];
      for (const fx of funnelXs) {
        ctx.beginPath();
        ctx.moveTo(fx - 14, h * 0.24);
        ctx.lineTo(fx - 8, h * 0.34);
        ctx.lineTo(fx + 8, h * 0.34);
        ctx.lineTo(fx + 14, h * 0.24);
        ctx.stroke();

        // Sloped gully to conveyor
        ctx.beginPath();
        ctx.moveTo(fx, h * 0.34);
        ctx.lineTo(fx + 38, midY - 12);
        ctx.stroke();
      }

      // Central horizontal conveyor gantry
      const beltL = left + 25;
      const beltR = right - 125;
      ctx.fillStyle = '#111827';
      ctx.fillRect(beltL, midY - 8, beltR - beltL, 26);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
      ctx.strokeRect(beltL, midY - 30, beltR - beltL, 22);

      // Animated conveyor cleats & spinning copper pulleys
      const offset = (t * 48) % 24;
      ctx.fillStyle = '#38bdf8';
      for (let rx = beltL + offset; rx < beltR; rx += 24) {
        ctx.fillRect(rx, midY - 10, 6, 3);
      }
      for (let i = 0; i < 6; i++) {
        const px = beltL + 16 + (i / 5) * (beltR - beltL - 32);
        ctx.save();
        ctx.translate(px, midY + 5);
        ctx.rotate(t * 4);
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fillStyle = '#d99b52'; ctx.fill();
        ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
        ctx.restore();
      }

      // Inclined elevator lifting up to front hollow acrylic return tray
      const trayY = h * 0.32;
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(beltR, midY); ctx.lineTo(right - 45, trayY + 12); ctx.stroke();

      // Translucent acrylic portal box
      ctx.fillStyle = 'rgba(147, 197, 253, 0.16)';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.5;
      ctx.fillRect(right - 68, trayY - 16, 48, 36);
      ctx.strokeRect(right - 68, trayY - 16, 48, 36);

      // Animated balls riding the full 4-stage route!
      const ballColors = ['#eab308', '#2563eb', '#dc2626', '#7c3aed'];
      for (let b = 0; b < 4; b++) {
        const p = (t * 0.16 + b * 0.25) % 1;
        let bx = beltL;
        let by = midY - 18;
        if (p < 0.18) {
          const f = p / 0.18;
          bx = left + 30 + f * 38;
          by = h * 0.28 + f * (midY - 18 - h * 0.28);
        } else if (p < 0.68) {
          const f = (p - 0.18) / 0.5;
          bx = left + 68 + f * (beltR - (left + 68));
          by = midY - 18;
        } else {
          const f = (p - 0.68) / 0.32;
          bx = beltR + f * (right - 46 - beltR);
          by = midY - 18 + f * (trayY - (midY - 18));
        }
        drawBall2D(bx, by, 10, ballColors[b], String(b + 1));
      }

      // Servo motor status LED
      const compact = w < 460;
      ctx.fillStyle = Math.sin(t * 8) > 0 ? '#22d3ee' : '#0284c7';
      ctx.fillRect(beltR - 42, midY + 26, 26, 6);
      ctx.fillStyle = '#93c5fd';
      ctx.font = compact ? '700 9.5px monospace' : '700 11px monospace';
      ctx.fillText(
        compact
          ? 'SERVO: ACTIVE  |  ~15s  |  HOLLOW PORTAL'
          : 'SERVO MOTOR: ACTIVE  |  TRANSIT: ~15s  |  HOLLOW ACRYLIC PORTAL',
        left,
        h - (compact ? 40 : 54)
      );
    } else {
      // Beat 3: Serverless LAN Topology + Floating 😃 Avatars
      const compact = w < 460;
      const sc = Math.min(1, w / 520);
      const cx = w * 0.5;
      const cy = h * 0.49;

      // Radar pulse rings from Host table
      const maxRad = 200 * sc;
      for (let r = 0; r < 3; r++) {
        const rad = ((t * 52 * sc + r * (maxRad / 3)) % maxRad) + 26 * sc;
        const alpha = Math.max(0, 1 - rad / (maxRad + 30 * sc)) * 0.45;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Miniature center pool table
      const tw = 176 * sc;
      const th = 96 * sc;
      ctx.fillStyle = '#1b5fa8';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(cx - tw * 0.5, cy - th * 0.5, tw, th, 10 * sc); ctx.fill(); ctx.stroke();

      // Draw floating 3D-style 😃 avatars (2 players + 2 roaming spectators)
      const drawSmileyNode = (x: number, y: number, ringColor: string, label: string) => {
        const ringR = 22 * sc;
        const faceR = 16 * sc;
        ctx.beginPath(); ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = ringColor; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, faceR, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15'; ctx.fill();
        // Eyes & grin
        ctx.fillStyle = '#1f160c';
        ctx.beginPath();
        ctx.arc(x - 5 * sc, y - 4 * sc, 2.3 * sc, 0, Math.PI * 2);
        ctx.arc(x + 5 * sc, y - 4 * sc, 2.3 * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath(); ctx.arc(x, y + 1 * sc, 7.5 * sc, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = compact ? '700 9.5px sans-serif' : '700 11px sans-serif';
        ctx.textAlign = 'center';
        const labelX = Math.max(48, Math.min(w - 48, x));
        ctx.fillText(label, labelX, y - ringR - 5);
      };

      // Player 1 poised behind cue stick
      drawSmileyNode(
        cx - 122 * sc,
        cy + Math.sin(t * 2) * 4,
        '#facc15',
        compact ? '选手 1 · 房主' : '选手 1 · 房主 (WS :8765)'
      );
      // Player 2 seated / ready
      drawSmileyNode(
        cx + 124 * sc,
        cy - 54 * sc,
        '#4ade80',
        compact ? '选手 2 · 直连' : '选手 2 · 局域网直连'
      );
      // Roaming Spectator 1 & 2 orbiting freely around table
      const s1x = cx + Math.cos(t * 0.7) * 140 * sc;
      const s1y = cy + Math.sin(t * 0.7) * 92 * sc;
      drawSmileyNode(s1x, s1y, '#38bdf8', compact ? '观战 · 漫游' : '观战 · 自由漫游');

      const s2x = cx + Math.cos(-t * 0.55 + 2.4) * 148 * sc;
      const s2y = cy + Math.sin(-t * 0.55 + 2.4) * 86 * sc;
      drawSmileyNode(s2x, s2y, '#38bdf8', compact ? '观战 · 漫游' : '观战 · 自由漫游');

      ctx.textAlign = 'left';
      ctx.fillStyle = '#bae6fd';
      ctx.font = compact ? '700 9.5px monospace' : '700 11px monospace';
      ctx.fillText(
        compact
          ? 'ZERO SERVER  |  UDP :41234  |  WS :8765'
          : 'ZERO SERVER  |  UDP :41234 DISCOVERY  |  WS :8765 SYNC  |  15Hz AVATAR POSE',
        w * 0.08,
        h - (compact ? 40 : 54)
      );
    }
  };
  requestAnimationFrame(drawFrame);
}

/* ==================== 4. INTERACTIVE PHYSICS & SPIN LAB ==================== */
function initPhysicsLab(): void {
  const canvas = document.getElementById('lab-physics-canvas') as HTMLCanvasElement | null;
  const spinPad = document.getElementById('lab-spin-pad');
  const spinDot = document.getElementById('lab-spin-dot') as HTMLElement | null;
  const spinLabel = document.getElementById('lab-spin-label');
  const spinReset = document.getElementById('lab-spin-reset');
  const elevSlider = document.getElementById('lab-elev-slider') as HTMLInputElement | null;
  const elevVal = document.getElementById('lab-elev-val');
  const powerSlider = document.getElementById('lab-power-slider') as HTMLInputElement | null;
  const powerVal = document.getElementById('lab-power-val');
  const telemetry = document.getElementById('sim-telemetry');
  const fireBtn = document.getElementById('lab-fire-btn');
  const assistBtns = document.querySelectorAll<HTMLButtonElement>('#lab-assist-switch button');
  const presetBtns = document.querySelectorAll<HTMLButtonElement>('.sim-chip');
  if (!canvas || !spinPad || !spinDot) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let spinX = 0; // -1..1
  let spinY = 0; // -1..1 (+ topspin, - backspin)
  let elev = 5;
  let power = 68;
  let assist: 'full' | 'line' | 'off' = 'full';
  let animT = -1; // >=0 when firing animation plays

  const updateLabels = () => {
    spinDot.style.left = `${50 + spinX * 38}%`;
    spinDot.style.top = `${50 - spinY * 38}%`;
    const vStr = spinY > 0.2 ? '高杆' : spinY < -0.2 ? '低杆' : '中杆';
    const hStr = spinX > 0.2 ? '右塞' : spinX < -0.2 ? '左塞' : '';
    const modeName = elev > 12 && Math.abs(spinX) > 0.15 ? '紫色弧线球 Masse' : `${vStr}${hStr || '直推'}`;
    if (spinLabel) spinLabel.textContent = `${vStr}${hStr} (${spinX.toFixed(1)}, ${spinY.toFixed(1)})`;
    if (elevVal) elevVal.textContent = `${elev}°`;
    if (powerVal) powerVal.textContent = `${power}%`;
    if (telemetry) telemetry.textContent = `${modeName} · 扎杆 ${elev}° · 力度 ${power}%`;
  };

  let draggingSpin = false;
  const setSpinFromEvent = (e: PointerEvent) => {
    const r = spinPad.getBoundingClientRect();
    let nx = ((e.clientX - r.left) / r.width - 0.5) * 2.4;
    let ny = -((e.clientY - r.top) / r.height - 0.5) * 2.4;
    const m = Math.hypot(nx, ny);
    if (m > 0.9) {
      nx = (nx / m) * 0.9;
      ny = (ny / m) * 0.9;
    }
    spinX = nx;
    spinY = ny;
    updateLabels();
  };

  spinPad.addEventListener('pointerdown', (e) => {
    draggingSpin = true;
    spinPad.setPointerCapture(e.pointerId);
    setSpinFromEvent(e);
  });
  spinPad.addEventListener('pointermove', (e) => {
    if (draggingSpin) setSpinFromEvent(e);
  });
  spinPad.addEventListener('pointerup', () => (draggingSpin = false));

  spinReset?.addEventListener('click', () => {
    spinX = 0;
    spinY = 0;
    elev = 5;
    if (elevSlider) elevSlider.value = '5';
    updateLabels();
  });

  elevSlider?.addEventListener('input', () => {
    elev = Number(elevSlider.value);
    updateLabels();
  });
  powerSlider?.addEventListener('input', () => {
    power = Number(powerSlider.value);
    updateLabels();
  });

  assistBtns.forEach((b) => {
    b.addEventListener('click', () => {
      assistBtns.forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      assist = (b.dataset.assist as 'full' | 'line' | 'off') || 'full';
    });
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.preset;
      if (p === 'follow') {
        spinX = 0; spinY = 0.8; elev = 5; power = 72;
      } else if (p === 'draw') {
        spinX = 0; spinY = -0.85; elev = 6; power = 76;
      } else if (p === 'masse') {
        spinX = 0.85; spinY = -0.2; elev = 52; power = 65;
      }
      if (elevSlider) elevSlider.value = String(elev);
      if (powerSlider) powerSlider.value = String(power);
      updateLabels();
      animT = 0;
    });
  });

  fireBtn?.addEventListener('click', () => {
    animT = 0;
  });

  updateLabels();

  const drawSim = () => {
    requestAnimationFrame(drawSim);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Sleek table surface
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#185c9e');
    g.addColorStop(1, '#0e3a66');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Table rails border
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 18;
    ctx.strokeRect(0, 0, w, h);

    // Subtle pocket corners
    ctx.fillStyle = '#04070e';
    for (const [px, py] of [[10, 10], [w / 2, 8], [w - 10, 10], [10, h - 10], [w / 2, h - 8], [w - 10, h - 10]]) {
      ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
    }

    const startX = 128;
    const startY = h * 0.56;
    const objX = 438;
    const objY = h * 0.45;
    const isMasse = elev > 10 && Math.abs(spinX) > 0.08;
    const curveStrength = isMasse ? spinX * ((elev - 8) / 57) * 145 : 0;

    // Curve control & contact point
    const ghostX = objX - 28;
    const ghostY = objY + 8;
    const ctrlX = (startX + ghostX) * 0.5;
    const ctrlY = (startY + ghostY) * 0.5 - curveStrength;

    // Obstacle ball shown clearly when Masse curve is active
    if (Math.abs(curveStrength) > 22) {
      ctx.beginPath(); ctx.arc(ctrlX, (startY + ghostY) * 0.5, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626'; ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('障碍', ctrlX, (startY + ghostY) * 0.5);
    }

    // Post-contact cue ball stop point (affected by follow/draw spinY & power)
    const pFactor = power / 100;
    const postCueX = ghostX + spinY * 145 * pFactor + 25 * pFactor;
    const postCueY = ghostY + (1 - Math.abs(spinY) * 0.4) * 58 * pFactor;

    // Target ball destination
    const tgtEndX = objX + 195 * pFactor;
    const tgtEndY = objY - 68 * pFactor;

    if (assist !== 'off') {
      // Main aim line (straight or curved purple Masse!)
      ctx.save();
      ctx.strokeStyle = isMasse ? '#c084fc' : '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, ghostX, ghostY);
      ctx.stroke();
      ctx.restore();

      // Ghost ball ring
      ctx.beginPath(); ctx.arc(ghostX, ghostY, 15, 0, Math.PI * 2);
      ctx.strokeStyle = isMasse ? '#c084fc' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (assist === 'full') {
        // Target trajectory + resting ring
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(objX, objY); ctx.lineTo(tgtEndX, tgtEndY); ctx.stroke();
        ctx.beginPath(); ctx.arc(tgtEndX, tgtEndY, 14, 0, Math.PI * 2);
        ctx.stroke();

        // Cue ball post-contact follow/draw trajectory + golden resting ring
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ghostX, ghostY); ctx.lineTo(postCueX, postCueY); ctx.stroke();
        ctx.beginPath(); ctx.arc(postCueX, postCueY, 13, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Animate shot if triggered
    let curCueX = startX;
    let curCueY = startY;
    let curObjX = objX;
    let curObjY = objY;
    if (animT >= 0) {
      animT += 0.016;
      if (animT < 0.55) {
        const u = animT / 0.55;
        curCueX = (1 - u) * (1 - u) * startX + 2 * (1 - u) * u * ctrlX + u * u * ghostX;
        curCueY = (1 - u) * (1 - u) * startY + 2 * (1 - u) * u * ctrlY + u * u * ghostY;
      } else if (animT < 1.35) {
        const u = 1 - Math.pow(1 - (animT - 0.55) / 0.8, 2);
        curCueX = ghostX + (postCueX - ghostX) * u;
        curCueY = ghostY + (postCueY - ghostY) * u;
        curObjX = objX + (tgtEndX - objX) * u;
        curObjY = objY + (tgtEndY - objY) * u;
      } else {
        animT = -1;
      }
    }

    // Draw Cue Ball & Target 8-Ball
    const drawB = (x: number, y: number, col: string, label?: string) => {
      const rg = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 16);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.28, col);
      rg.addColorStop(1, '#090d16');
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = rg; ctx.fill();
      if (label) {
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.font = '800 10px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + 0.5);
      }
    };
    drawB(curObjX, curObjY, '#111827', '8');
    drawB(curCueX, curCueY, '#f8fafc');
    ctx.beginPath(); ctx.arc(curCueX + spinX * 6, curCueY - spinY * 6, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#e11d48'; ctx.fill();
  };
  requestAnimationFrame(drawSim);
}

/* ==================== 5. LIVE FELT THEME & CUE SKIN STUDIO ==================== */
function initThemeStudio(): void {
  const canvas = document.getElementById('lab-studio-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let currentFelt: FeltTheme = 'tournament-blue';
  let currentCue: CueSkin = 'classic-maple';

  document.querySelectorAll<HTMLButtonElement>('#lab-felt-picker button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#lab-felt-picker button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFelt = (btn.dataset.felt as FeltTheme) || 'tournament-blue';
      render();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('#lab-cue-picker button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#lab-cue-picker button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentCue = (btn.dataset.cue as CueSkin) || 'classic-maple';
      render();
    });
  });

  const render = () => {
    const w = canvas.width;
    const h = canvas.height;
    const felt = FELT_THEMES[currentFelt];
    const cue = CUE_SKINS[currentCue];

    ctx.clearRect(0, 0, w, h);

    // Arena background + underglow floor reflection
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.5, h * 0.68, 20, w * 0.5, h * 0.68, 280);
    glow.addColorStop(0, `${felt.underglow}55`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Styled Championship Felt Slab
    const tx = 44;
    const ty = 44;
    const tw = w - 88;
    const th = h - 102;
    ctx.fillStyle = '#361f14';
    ctx.beginPath(); ctx.roundRect(tx - 14, ty - 14, tw + 28, th + 28, 18); ctx.fill();

    const fg = ctx.createRadialGradient(w * 0.5, ty + th * 0.45, 20, w * 0.5, ty + th * 0.5, tw * 0.7);
    fg.addColorStop(0, felt.railCloth);
    fg.addColorStop(0.55, felt.base);
    fg.addColorStop(1, felt.edge);
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 10); ctx.fill();

    // Subtle bespoke artwork overlay for premium table felts
    if (felt.pattern) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(tx, ty, tw, th, 10); ctx.clip();
      const midX = w * 0.5;
      const midY = ty + th * 0.48;
      if (felt.pattern === 'sakura-zen') {
        ctx.strokeStyle = 'rgba(251, 207, 232, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tx + 10, ty + 10, tw - 20, th - 20);
        for (let i = 0; i < 14; i++) {
          const px = tx + 26 + ((i * 73) % (tw - 52));
          const py = ty + 22 + ((i * 47) % (th - 44));
          ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 164, 175, 0.45)' : 'rgba(255, 241, 242, 0.35)';
          ctx.beginPath();
          ctx.ellipse(px, py, 6, 3.2, (i * 0.9) % Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (felt.pattern === 'ocean-wave') {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(midX, midY, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.38)';
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(midX, midY);
          ctx.lineTo(midX + Math.cos(ang) * (a % 2 === 0 ? 46 : 26), midY + Math.sin(ang) * (a % 2 === 0 ? 46 : 26));
          ctx.stroke();
        }
      } else if (felt.pattern === 'starlight-cosmos') {
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(midX, midY, 54, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(midX, midY, 108, 34, -0.22, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 24; i++) {
          const sx0 = tx + 16 + ((i * 89) % (tw - 32));
          const sy0 = ty + 14 + ((i * 53) % (th - 28));
          ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.7)' : 'rgba(224, 231, 255, 0.6)';
          ctx.beginPath(); ctx.arc(sx0, sy0, i % 4 === 0 ? 2 : 1.1, 0, Math.PI * 2); ctx.fill();
        }
      } else if (felt.pattern === 'obsidian-dragon') {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(tx + 9, ty + 9, tw - 18, th - 18);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 15, ty + 15, tw - 30, th - 30);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(midX, midY, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(midX, midY, 32, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.translate(tx, ty);
        drawCollectionFelt(ctx, felt.pattern, tw, th);
      }
      ctx.restore();
    }

    // Glowing LED strip beneath rail
    ctx.fillStyle = felt.underglow;
    ctx.shadowColor = felt.underglow;
    ctx.shadowBlur = 16;
    ctx.fillRect(tx + 24, ty + th + 16, tw - 48, 4);
    ctx.shadowBlur = 0;

    // Crisp Cue Ball & 8-Ball resting on felt
    const drawStudioBall = (x: number, y: number, r: number, col: string, isEight: boolean) => {
      ctx.beginPath(); ctx.arc(x, y + 6, r * 1.04, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
      const bg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 3, x, y, r);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.24, col);
      bg.addColorStop(1, '#090c14');
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = bg; ctx.fill();
      if (isEight) {
        ctx.beginPath(); ctx.arc(x, y, r * 0.44, 0, Math.PI * 2); ctx.fillStyle = '#f8fafc'; ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('8', x, y + 1);
      } else {
        ctx.beginPath(); ctx.arc(x + 9, y - 5, 3.8, 0, Math.PI * 2); ctx.fillStyle = '#dc2626'; ctx.fill();
      }
    };
    drawStudioBall(w * 0.35, ty + th * 0.44, 24, '#f8fafc', false);
    drawStudioBall(w * 0.66, ty + th * 0.44, 24, '#111827', true);

    // Multi-segment detailed Cue Stick showcase below the balls
    const cy = ty + th * 0.78;
    const segs: Array<[number, number, string]> = [
      [10, 8, cue.tip],
      [16, 8.5, cue.ferrule],
      [190, 10, cue.shaft],
      [14, 11, cue.collar],
      [88, 12.5, cue.forearm],
      [10, 13, cue.accent],
      [105, 14, cue.wrap],
      [10, 14.5, cue.collar],
      [52, 15.5, cue.butt],
    ];
    let sx = tx + 16;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 6;
    for (const [len, thick, color] of segs) {
      const sg = ctx.createLinearGradient(0, cy - thick * 0.5, 0, cy + thick * 0.5);
      sg.addColorStop(0, '#ffffff55');
      sg.addColorStop(0.32, color);
      sg.addColorStop(1, '#00000088');
      ctx.fillStyle = color;
      if (cue.emissiveGlow && color === cue.accent) {
        ctx.shadowColor = cue.accent;
        ctx.shadowBlur = 16;
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 10;
      }
      ctx.fillRect(sx, cy - thick * 0.5, len, thick);
      if (cue.pattern && (color === cue.forearm || color === cue.butt)) {
        const strip = createCuePatternTexture(cue.pattern).image;
        ctx.save();
        ctx.translate(sx, cy + thick / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.shadowColor = 'transparent';
        ctx.drawImage(strip, 0, 0, strip.width / 2, strip.height, 0, 0, thick, len);
        ctx.restore();
        ctx.globalAlpha = 0.28;
      }
      ctx.fillStyle = sg;
      ctx.fillRect(sx, cy - thick * 0.5, len, thick);
      ctx.globalAlpha = 1;
      sx += len;
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${felt.name}  ×  ${cue.name}`, w * 0.5, h - 18);
  };

  render();
}

/* ==================== 6. CONTROLS TABS, MOBILE PLAY GUARD & FOOTER EMAIL COPY ==================== */
function isMobileBrowser(): boolean {
  const inlineCheck = (window as unknown as { __pbIsMobileWeb?: () => boolean }).__pbIsMobileWeb;
  if (typeof inlineCheck === 'function') return inlineCheck();
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS|MicroMessenger|MQQBrowser|UCBrowser|Quark|Baidu/i.test(ua)) {
    return true;
  }
  const hasTouch =
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0;
  if (hasTouch && Math.min(window.screen.width, window.screen.height) <= 920) {
    return true;
  }
  return window.innerWidth <= 540 && window.innerHeight > window.innerWidth;
}

function initInteractiveUI(): void {
  const tabs = document.querySelectorAll<HTMLButtonElement>('#controls-tabs button');
  const panes = document.querySelectorAll<HTMLElement>('.controls-pane');
  const activateTab = (id: string) => {
    tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    panes.forEach((p) => p.classList.toggle('active', p.dataset.pane === id));
  };
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (tab.dataset.tab) activateTab(tab.dataset.tab);
    });
  });

  // Default to mobile controls tab when viewing the official site on a mobile browser
  if (isMobileBrowser()) {
    activateTab('mobile');
  }

  // Mobile browser guard: prompt users to play online on a PC browser when tapping any play link
  const mobileModal = document.getElementById('mobile-play-modal');
  const mobileBackdrop = document.getElementById('mobile-play-backdrop');
  const btnCloseMobile = document.getElementById('btn-close-mobile-play');
  const btnXMobile = document.getElementById('btn-x-mobile-play');
  const btnCopyPlayUrl = document.getElementById('btn-copy-play-url');
  let copyTimer = 0;

  const openMobilePlayModal = () => {
    if (!mobileModal) return;
    mobileModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  };
  const closeMobilePlayModal = () => {
    if (!mobileModal) return;
    mobileModal.classList.add('hidden');
    document.body.style.overflow = '';
  };

  mobileBackdrop?.addEventListener('click', closeMobilePlayModal);
  btnCloseMobile?.addEventListener('click', closeMobilePlayModal);
  btnXMobile?.addEventListener('click', closeMobilePlayModal);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileModal && !mobileModal.classList.contains('hidden')) {
      closeMobilePlayModal();
    }
  });

  btnCopyPlayUrl?.addEventListener('click', async () => {
    const playUrl = new URL('./play.html', window.location.href).href;
    let copied = false;
    try {
      await navigator.clipboard.writeText(playUrl);
      copied = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = playUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    const labelSpan = btnCopyPlayUrl.querySelector('span');
    if (labelSpan) {
      labelSpan.textContent = copied ? '✓ 已复制，请粘贴到电脑浏览器打开' : playUrl;
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        labelSpan.textContent = '📋 复制试玩链接（发到电脑打开）';
      }, 2800);
    }
  });

  document.querySelectorAll<HTMLAnchorElement>('a[href="./play.html"], a[href$="/play.html"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (!isMobileBrowser()) return;
      e.preventDefault();
      openMobilePlayModal();
    });
  });

  // If redirected back from play.html on a mobile browser, show the PC-play modal immediately
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mobilePlayHint') === '1') {
      openMobilePlayModal();
      params.delete('mobilePlayHint');
      const nextQs = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`);
    }
  } catch {}

  const copyBtn = document.getElementById('btn-copy-email') as HTMLButtonElement | null;
  copyBtn?.addEventListener('click', async () => {
    const email = copyBtn.dataset.email || 'crescentx@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
      copyBtn.textContent = '已复制 ✓';
      setTimeout(() => (copyBtn.textContent = '复制'), 2000);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  });
}

/* ==================== 6. OFFICIAL GAMEPLAY DEMO FILM PLAYER ==================== */
function initDemoFilm(): void {
  const video = document.getElementById('demo-video-player') as HTMLVideoElement | null;
  const overlay = document.getElementById('demo-play-overlay') as HTMLButtonElement | null;
  const chapterBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('#demo-chapters .demo-ch-btn'));
  const activeLabel = document.getElementById('demo-active-chapter');
  const liveDot = document.getElementById('demo-live-dot');
  if (!video) return;

  const setActiveChapter = (t: number) => {
    let matched = chapterBtns[0];
    for (const btn of chapterBtns) {
      const start = Number(btn.dataset.start || 0);
      const end = Number(btn.dataset.end || 9999);
      if (t >= start && t < end) {
        matched = btn;
        break;
      }
      if (t >= start) matched = btn;
    }
    for (const btn of chapterBtns) {
      btn.classList.toggle('active', btn === matched);
    }
    if (matched && activeLabel) {
      const title = matched.querySelector('.demo-ch-title')?.textContent || '';
      const timeText = matched.querySelector('.demo-ch-time')?.textContent || '0:00';
      activeLabel.textContent = `当前章节：${title}（${timeText}）`;
    }
  };

  overlay?.addEventListener('click', () => {
    overlay.classList.add('is-hidden');
    void video.play().catch(() => {});
  });

  video.addEventListener('play', () => {
    overlay?.classList.add('is-hidden');
    liveDot?.classList.add('playing');
  });

  video.addEventListener('pause', () => {
    liveDot?.classList.remove('playing');
  });

  video.addEventListener('ended', () => {
    liveDot?.classList.remove('playing');
    overlay?.classList.remove('is-hidden');
  });

  video.addEventListener('timeupdate', () => {
    setActiveChapter(video.currentTime);
  });

  chapterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetSec = Number(btn.dataset.start || 0);
      const jumpAndPlay = () => {
        try {
          video.currentTime = targetSec;
        } catch {}
        setActiveChapter(targetSec);
        overlay?.classList.add('is-hidden');
        void video.play().catch(() => {});
      };
      if (video.readyState >= 1) {
        jumpAndPlay();
      } else {
        video.addEventListener('loadedmetadata', jumpAndPlay, { once: true });
        video.load();
      }
    });
  });
}

/* ==================== BOOT ==================== */
function bootOfficialSite(): void {
  const safe = (fn: () => void) => {
    try {
      fn();
    } catch (err) {
      console.error('[Pro Billiards Site]', err);
    }
  };
  safe(initInteractiveUI);
  safe(initDemoFilm);
  safe(initHero3D);
  safe(initScrollEffects);
  safe(initCinemaStage);
  safe(initPhysicsLab);
  safe(initThemeStudio);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootOfficialSite);
} else {
  bootOfficialSite();
}
