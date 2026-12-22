/*
 * Background head render for the hero.
 * - Low-poly head with flat facets and a photo texture (assets/head/).
 * - The lower part of the screen breaks into halftone dots that shrink to nothing,
 *   so the head fades into the black page.
 * - Slow sway, follows the pointer a little. Played and paused by js/motion.js, which starts paused
 *   under prefers-reduced-motion; while paused the head holds its pose.
 */
(function () {
  "use strict";

  // ---- settings you might want to tweak ----
  const FADE_START = 0.48;   // fraction of screen height (from the top) where the dots begin
  const FADE_END = 0.90;     // fraction where the head is fully gone
  const DOT_SIZE = 6;        // halftone cell size in CSS pixels
  const BASE_YAW = -0.38;    // radians; negative turns the face toward the name
  // -------------------------------------------

  const hero = document.querySelector(".hero");
  const canvas = document.getElementById("head");
  if (!window.THREE || !canvas) { hero.classList.add("no-webgl"); return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  } catch (e) {
    hero.classList.add("no-webgl");
    return;
  }
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
  const head = new THREE.Group();
  scene.add(head);

  const vertexShader = `
    uniform vec3 uLight;
    varying vec2 vUv;
    varying float vShade;
    void main() {
      vUv = uv;
      vec3 n = normalize(normalMatrix * normal);
      vShade = 0.78 + 0.32 * max(dot(n, normalize(uLight)), 0.0) - 0.12 * max(-n.y, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;

  const fragmentShader = `
    uniform sampler2D map;
    uniform vec2 uView;      // drawing-buffer size in device pixels
    uniform vec2 uFade;      // start, end (0 = top of screen, 1 = bottom)
    uniform float uCell;     // halftone cell in device pixels
    varying vec2 vUv;
    varying float vShade;
    void main() {
      vec3 c = texture2D(map, vUv).rgb * vShade;
      float y = 1.0 - gl_FragCoord.y / uView.y;
      float f = smoothstep(uFade.x, uFade.y, y);
      // 45-degree halftone grid; dot radius shrinks as f goes from 0 to 1
      vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uCell;
      float d = length(fract(p) - 0.5);
      float r = (1.0 - f) * 0.75;
      float aa = 0.7 / uCell;
      float keep = 1.0 - smoothstep(r - aa, r + aa, d);
      c *= keep * mix(1.0, 0.75, f);
      gl_FragColor = vec4(c, 1.0);
    }`;

  const uniforms = {
    map: { value: null },
    uLight: { value: new THREE.Vector3(-0.5, 0.55, 0.8) },
    uView: { value: new THREE.Vector2(1, 1) },
    uFade: { value: new THREE.Vector2(FADE_START, FADE_END) },
    uCell: { value: DOT_SIZE }
  };
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms });

  // ---- layout: head to the right on wide screens, up top on tall ones ----
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uView.value.set(w * dpr, h * dpr);
    uniforms.uCell.value = DOT_SIZE * dpr;

    const aspect = w / h;
    camera.aspect = aspect;
    if (aspect >= 0.8) {
      camera.position.z = 3.15;
      camera.setViewOffset(w, h, -w * 0.14, h * 0.07, w, h);   // push the head right and up
    } else {
      camera.position.z = Math.max(3.15, 0.78 / (0.425 * aspect)); // head nearly as wide as the screen
      camera.setViewOffset(w, h, 0, h * 0.05, w, h);           // lift the head a little
    }
    camera.updateProjectionMatrix();
    if (head.children.length) renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(hero);
  resize();

  // ---- load the model ----
  Promise.all([
    fetch("assets/head/head.json").then(r => r.json()),
    new Promise((res, rej) => new THREE.TextureLoader().load("assets/head/head.png", res, undefined, rej))
  ]).then(([d, tex]) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    uniforms.map.value = tex;

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(d.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(d.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(d.uv, 2));
    g.computeBoundingBox();
    const bb = g.boundingBox, c = new THREE.Vector3();
    bb.getCenter(c);
    g.translate(-c.x, -c.y, -c.z);
    const s = 1 / (bb.max.y - bb.min.y);
    g.scale(s, s, s);

    head.add(new THREE.Mesh(g, material));
    canvas.classList.add("ready");
    start();
  }).catch(() => hero.classList.add("no-webgl"));

  // ---- motion ----
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", e => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function playing() {
    return window.Motion ? window.Motion.playing() : !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // the sway runs on its own clock, which stops while paused, so playing again carries on smoothly
  let clock = 0, last = 0, raf = 0, visible = true;
  function pose() {
    head.rotation.y = BASE_YAW + Math.sin(clock * 0.22) * 0.32 + pointer.x * 0.22;
    head.rotation.x = pointer.y * 0.08 + Math.sin(clock * 0.31) * 0.03;
    head.position.y = Math.sin(clock * 0.6) * 0.01;
    renderer.render(scene, camera);
  }
  function loop(t) {
    clock += last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    pose();
    if (visible && playing()) raf = requestAnimationFrame(loop);
    else { raf = 0; last = 0; }
  }
  function start() {
    if (raf || !head.children.length) return;
    if (visible && playing()) raf = requestAnimationFrame(loop);
    else pose();
  }
  // stop rendering when the hero is off screen or the tab is hidden
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; if (visible) start(); });
  document.addEventListener("motionchange", start);
})();
