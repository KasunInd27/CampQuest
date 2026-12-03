// components/home/heroAmbience.js
//
// Canvas renderer for the homepage hero's "living campsite":
//   • sky canvas  (hero-sized, above the shade, CSS-masked away from the copy)
//       twinkling stars, shooting stars, layered moonlit clouds
//   • fire canvas (a box around the campfire, in photo coordinates)
//       additive flame particles, rising embers, occasional spark bursts
//   • CSS firelight / tent light layers, driven by inline opacity
//   • desktop pointer parallax (sky + clouds with the pointer, photo against it)
//
// Everything is positioned in *photo* coordinates (fractions of the image
// width/height) mapped through the live box of the photo stage, so effects stay
// locked to the photograph at every breakpoint and crop.
//
// One requestAnimationFrame loop drives everything. It stops while the hero is
// off-screen or the tab is hidden. Under prefers-reduced-motion a single static
// sky frame is drawn, the fire canvas stays empty and parallax is off.

const TAU = Math.PI * 2;

// Photo landmarks (fractions of image width / height).
const FIRE = { x: 0.491, base: 0.778, width: 0.066, height: 0.056 };
// The fire canvas box (must match .cq-hero__fire-canvas in HomeHero.css).
const FIRE_BOX = { left: 0.4, top: 0.54, width: 0.18, height: 0.26 };
// Stars/clouds fade out above the ridge (≈0.53), tent top (≈0.55), heads (≈0.59).
const SKY_FADE = { from: 0.38, to: 0.52 };
// Shooting stars must stay above this line (photo fraction) — clear of the fade.
const METEOR_FLOOR = 0.37;
// Clearance (px) kept between shooting-star paths and the copy block. Above
// the copy it scales with the space available (phones only have a thin strip
// of open sky above the headline), capped at the side/bottom clearance.
const COPY_CLEARANCE = 40;
const COPY_CLEARANCE_TOP_MIN = 14;

// Parallax travel in px at the edge of the hero (pointer at ±1).
const PARALLAX = { stars: 8, photo: { x: 7, y: 4 }, photoScale: 1.015 };

function seeded(seed) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = (a, b) => a + Math.random() * (b - a);
// Roughly normal in [-1, 1].
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

function radialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// A soft, moonlit cloud formation: overlapping translucent puffs lit slightly
// from above, mixed with stretched wisps. `density` and `wispy` vary per sprite
// so no two formations look alike.
function cloudSprite(rng, w, h, density, wispy) {
  const pad = h * 0.9;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w + pad * 2);
  c.height = Math.ceil(h + pad * 2);
  const g = c.getContext('2d');
  const puffs = Math.round((38 + rng() * 26) * density);
  for (let i = 0; i < puffs; i++) {
    const t = rng();
    const bulge = Math.sin(t * Math.PI); // thicker in the middle, wispy ends
    const x = pad + w * (0.03 + 0.94 * t);
    const y = pad + h * (0.66 - 0.5 * bulge * rng());
    const r = h * (0.12 + 0.34 * bulge * (0.3 + 0.7 * rng()));
    const a = (0.05 + 0.12 * rng() * (0.4 + bulge * 0.6)) * (0.7 + 0.3 * density);
    const stretch = rng() < wispy ? 0.35 + rng() * 0.25 : 1;
    g.save();
    g.translate(x, y);
    g.scale(1, stretch);
    // Light from above: the bright core sits on the upper side of each puff.
    const grad = g.createRadialGradient(0, -r * 0.3, r * 0.05, 0, 0, r);
    grad.addColorStop(0, `rgba(214, 225, 242, ${a})`);
    grad.addColorStop(0.5, `rgba(176, 192, 216, ${a * 0.55})`);
    grad.addColorStop(1, 'rgba(150, 170, 198, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.restore();
  }
  return c;
}

export function createHeroAmbience({ section, media, stage, copy, skyCanvas, fireCanvas }) {
  const sky = skyCanvas.getContext('2d');
  const fire = fireCanvas.getContext('2d');
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
  const rng = seeded(20260412);
  // Lighting layers, updated directly (inline opacity) rather than through
  // inherited custom properties, so a change restyles only that element.
  const glows = {
    core: stage.querySelector('.cq-hero__glow--core'),
    ground: stage.querySelector('.cq-hero__glow--ground'),
    ambient: stage.querySelector('.cq-hero__glow--ambient'),
    people: stage.querySelector('.cq-hero__glow--people'),
    tent: stage.querySelector('.cq-hero__glow--tent'),
  };

  // ---------- assets ----------
  const starGlow = radialSprite(32, [
    [0, 'rgba(225, 235, 255, 0.9)'],
    [0.25, 'rgba(200, 220, 255, 0.35)'],
    [1, 'rgba(200, 220, 255, 0)'],
  ]);
  const meteorHead = radialSprite(48, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.18, 'rgba(225, 238, 255, 0.75)'],
    [0.5, 'rgba(170, 200, 255, 0.18)'],
    [1, 'rgba(170, 200, 255, 0)'],
  ]);
  const heat = [
    radialSprite(64, [[0, 'rgba(255, 250, 225, 1)'], [0.45, 'rgba(255, 214, 140, 0.55)'], [1, 'rgba(255, 170, 60, 0)']]),
    radialSprite(64, [[0, 'rgba(255, 222, 130, 1)'], [0.45, 'rgba(255, 170, 60, 0.5)'], [1, 'rgba(255, 120, 30, 0)']]),
    radialSprite(64, [[0, 'rgba(255, 150, 50, 1)'], [0.45, 'rgba(240, 100, 25, 0.45)'], [1, 'rgba(200, 60, 15, 0)']]),
    radialSprite(64, [[0, 'rgba(210, 70, 20, 0.9)'], [0.5, 'rgba(150, 40, 10, 0.35)'], [1, 'rgba(120, 30, 10, 0)']]),
  ];
  const emberGlow = radialSprite(32, [
    [0, 'rgba(255, 230, 160, 1)'],
    [0.3, 'rgba(255, 150, 50, 0.6)'],
    [1, 'rgba(255, 100, 20, 0)'],
  ]);
  // A varied pool of formations: wide/thin, compact/dense, wispy.
  const cloudSprites = Array.from({ length: 9 }, (_, i) =>
    cloudSprite(rng, 380 + rng() * 340, 70 + rng() * 80, 0.6 + rng() * 0.6, i % 3 === 0 ? 0.6 : 0.2),
  );

  // ---------- sky model ----------
  const stars = Array.from({ length: 120 }, () => {
    const bright = rng() < 0.1;
    return {
      x: rng(),
      y: 0.012 + Math.pow(rng(), 1.2) * 0.42,
      r: bright ? 1.1 + rng() * 0.6 : 0.5 + rng() * 0.6,
      base: bright ? 0.95 : 0.45 + rng() * 0.45,
      depth: 0.45 + rng() * 0.45,
      w: 0.7 + rng() * 2.3,
      ph: rng() * TAU,
      bright,
    };
  });

  // Depth layers: far clouds are smaller, fainter, slower and shift least.
  // `y` is a range within the *visible* sky band (0 = hero top, 1 = horizon).
  const CLOUD_LAYERS = [
    { n: 4, size: [0.12, 0.2], speed: [0.003, 0.0045], alpha: [0.32, 0.48], y: [0.02, 0.34], par: 10 },
    { n: 3, size: [0.2, 0.3], speed: [0.0058, 0.0078], alpha: [0.46, 0.62], y: [0.16, 0.56], par: 15 },
    { n: 2, size: [0.3, 0.42], speed: [0.0088, 0.0115], alpha: [0.52, 0.7], y: [0.36, 0.74], par: 22 },
  ];
  let clouds = [];
  let meteors = [];
  // Scheduled on the simulation clock (sum of the capped frame steps), not wall
  // time, so cadence matches animation speed even when frames are throttled.
  let simTime = 0;
  let nextMeteorAt = 0;

  // ---------- fire model (fire-canvas pixels) ----------
  const flames = [];
  const embers = [];
  let intensity = 0.85;
  let peopleLight = 0.85;
  let jitter = 0;
  let spawnAcc = 0;
  let emberAcc = 0;
  let nextPop = 1.5;

  // ---------- parallax ----------
  const par = { x: 0, y: 0, tx: 0, ty: 0, enabled: false };

  // ---------- geometry ----------
  const geo = {
    W: 0, H: 0, sx: 0, sy: 0, sw: 1, sh: 1,
    fw: 0, fh: 0, bx: 0, by: 0, fireW: 0, flameH: 0,
    copy: { l: 0, t: 0, r: 0, b: 0 },
  };

  function makeCloud(layer, x) {
    const sprite = cloudSprites[Math.floor(Math.random() * cloudSprites.length)];
    const w = rand(layer.size[0], layer.size[1]) * geo.sw;
    return {
      layer,
      sprite,
      w,
      h: (w * sprite.height) / sprite.width,
      x,
      y: rand(layer.y[0], layer.y[1]),
      speed: rand(layer.speed[0], layer.speed[1]),
      alpha: rand(layer.alpha[0], layer.alpha[1]),
      flip: Math.random() < 0.5,
    };
  }

  function layoutClouds() {
    clouds = [];
    // Narrow screens see only a slice of the sky: draw proportionally fewer
    // formations (each is drawn twice per frame — erase + paint).
    const density = Math.min(1, geo.W / 1100);
    CLOUD_LAYERS.forEach((layer) => {
      const n = Math.max(1, Math.round(layer.n * density));
      for (let i = 0; i < n; i++) {
        const w = layer.size[1] * geo.sw;
        const span = geo.W + w;
        clouds.push(makeCloud(layer, -w + ((i + 0.2 + rng() * 0.6) / n) * span));
      }
    });
  }

  function resize() {
    const s = section.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    const c = copy.getBoundingClientRect();
    geo.W = s.width;
    geo.H = s.height;
    geo.sx = st.left - s.left;
    geo.sy = st.top - s.top;
    geo.sw = st.width || 1;
    geo.sh = st.height || 1;
    geo.copy = { l: c.left - s.left, t: c.top - s.top, r: c.right - s.left, b: c.bottom - s.top };

    const small = geo.W < 768;
    const skyDpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    skyCanvas.width = Math.max(1, Math.round(geo.W * skyDpr));
    skyCanvas.height = Math.max(1, Math.round(geo.H * skyDpr));
    sky.setTransform(skyDpr, 0, 0, skyDpr, 0, 0);

    geo.fw = fireCanvas.clientWidth;
    geo.fh = fireCanvas.clientHeight;
    const fireDpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    fireCanvas.width = Math.max(1, Math.round(geo.fw * fireDpr));
    fireCanvas.height = Math.max(1, Math.round(geo.fh * fireDpr));
    fire.setTransform(fireDpr, 0, 0, fireDpr, 0, 0);

    geo.bx = ((FIRE.x - FIRE_BOX.left) / FIRE_BOX.width) * geo.fw;
    geo.by = ((FIRE.base - FIRE_BOX.top) / FIRE_BOX.height) * geo.fh;
    geo.fireW = (FIRE.width / FIRE_BOX.width) * geo.fw;
    geo.flameH = (FIRE.height / FIRE_BOX.height) * geo.fh;

    layoutClouds();
    meteors = [];
    flames.length = 0;
    embers.length = 0;
  }

  // ---------- shooting stars ----------
  // A path is valid only if every point along it (head travel + tail) is in the
  // visible sky, above the horizon and clear of the copy block.
  function pathIsClear(x0, y0, dx, dy, len) {
    const { W, sy, sh, copy: c } = geo;
    const floor = Math.min(geo.H, sy + METEOR_FLOOR * sh);
    const top = Math.min(COPY_CLEARANCE, Math.max(COPY_CLEARANCE_TOP_MIN, c.t * 0.3));
    for (let i = 0; i <= 16; i++) {
      const x = x0 + dx * len * (i / 16);
      const y = y0 + dy * len * (i / 16);
      if (x < 8 || x > W - 8 || y < 10 || y > floor) return false;
      if (
        x > c.l - COPY_CLEARANCE && x < c.r + COPY_CLEARANCE &&
        y > c.t - top && y < c.b + COPY_CLEARANCE
      ) {
        return false;
      }
    }
    return true;
  }

  function spawnMeteor() {
    const { W, sy, sh } = geo;
    const scale = Math.max(0.55, Math.min(1.15, Math.sqrt(W / 1440)));
    const floor = Math.min(geo.H, sy + METEOR_FLOOR * sh);
    const bright = Math.random() < 0.22;
    for (let attempt = 0; attempt < 40; attempt++) {
      // Mostly diagonal; later attempts try shallower paths to fit narrow skies.
      const angle = (rand(attempt < 20 ? 10 : 5, attempt < 20 ? 40 : 14) * Math.PI) / 180;
      const dirX = Math.random() < 0.5 ? -1 : 1;
      const dx = Math.cos(angle) * dirX;
      const dy = Math.sin(angle);
      const len = rand(attempt < 20 ? 170 : 110, 380) * scale * (bright ? 1.25 : 1);
      const x0 = rand(0.05, 0.95) * W;
      const y0 = rand(10, Math.max(12, floor - 10));
      if (!pathIsClear(x0, y0, dx, dy, len)) continue;
      const speed = rand(520, 900) * scale * (bright ? 1.1 : 1);
      meteors.push({
        x0, y0, dx, dy, len, speed,
        tail: rand(70, 150) * scale * (bright ? 1.5 : 1),
        width: bright ? rand(1.8, 2.4) : rand(1.1, 1.6),
        peak: bright ? 1 : rand(0.6, 0.85),
        bright,
        age: 0,
        dur: len / speed,
      });
      return true;
    }
    return false; // no clear sky large enough right now (e.g. narrow phones)
  }

  function stepMeteors(dt) {
    simTime += dt;
    if (simTime >= nextMeteorAt) {
      const ok = spawnMeteor();
      // Irregular cadence: usually 3–8 s apart, sometimes a quick second one.
      nextMeteorAt = simTime + (ok ? (Math.random() < 0.15 ? rand(0.5, 1.2) : rand(3, 8)) : 1.2);
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      meteors[i].age += dt;
      if (meteors[i].age > meteors[i].dur + 0.45) meteors.splice(i, 1);
    }
  }

  function drawMeteors(ox, oy) {
    sky.lineCap = 'round';
    for (const m of meteors) {
      const travelled = Math.min(m.age, m.dur) * m.speed;
      const hx = m.x0 + m.dx * travelled + ox;
      const hy = m.y0 + m.dy * travelled + oy;
      const tailLen = Math.min(travelled, m.tail);
      const after = Math.max(0, m.age - m.dur); // head has burnt out; tail lingers
      const fadeIn = Math.min(1, m.age / (m.dur * 0.2));
      const fadeOut = after > 0 ? Math.max(0, 1 - after / 0.45) : 1;
      // Brightness swells mid-flight like a real meteor, then fades.
      const swell = 0.75 + 0.25 * Math.sin(Math.min(1, m.age / m.dur) * Math.PI);
      const a = m.peak * fadeIn * fadeOut * swell;
      if (a <= 0.01 || tailLen < 2) continue;
      // Tail shrinks towards the head while it fades.
      const visibleTail = tailLen * (after > 0 ? fadeOut : 1);
      const tx = hx - m.dx * visibleTail;
      const ty = hy - m.dy * visibleTail;

      const grad = sky.createLinearGradient(tx, ty, hx, hy);
      grad.addColorStop(0, 'rgba(170, 200, 255, 0)');
      grad.addColorStop(0.65, `rgba(200, 220, 255, ${0.28 * a})`);
      grad.addColorStop(1, `rgba(255, 255, 255, ${0.95 * a})`);
      // Soft outer glow, then the bright core streak.
      sky.globalAlpha = 0.35;
      sky.strokeStyle = grad;
      sky.lineWidth = m.width * 3;
      sky.beginPath();
      sky.moveTo(tx, ty);
      sky.lineTo(hx, hy);
      sky.stroke();
      sky.globalAlpha = 1;
      sky.lineWidth = m.width;
      sky.beginPath();
      sky.moveTo(tx, ty);
      sky.lineTo(hx, hy);
      sky.stroke();

      if (after === 0) {
        const g = (m.bright ? 16 : 10) * (0.8 + 0.2 * swell);
        sky.globalAlpha = a;
        sky.drawImage(meteorHead, hx - g / 2, hy - g / 2, g, g);
        sky.globalAlpha = 1;
      }
    }
  }

  // ---------- sky ----------
  function drawSky(t, animated) {
    const { W, H, sx, sy, sw, sh } = geo;
    const ox = par.x * PARALLAX.stars;
    const oy = par.y * PARALLAX.stars * 0.5;
    sky.globalCompositeOperation = 'source-over';
    sky.clearRect(0, 0, W, H);

    // Stars
    for (const s of stars) {
      const x = sx + s.x * sw + ox;
      if (x < -6 || x > W + 6) continue;
      const y = sy + s.y * sh + oy;
      let a = s.base;
      if (animated) {
        const wave = 0.5 + 0.5 * Math.sin(t * s.w + s.ph);
        a *= 1 - s.depth * (1 - wave * wave);
        if (s.bright) a *= 0.85 + 0.15 * Math.sin(t * 9.1 + s.ph * 3);
      } else {
        a *= 1 - s.depth * 0.4;
      }
      if (s.bright) {
        const g = 9 * s.r;
        sky.globalAlpha = a * 0.7;
        sky.drawImage(starGlow, x - g / 2, y - g / 2, g, g);
      }
      sky.globalAlpha = a;
      sky.fillStyle = '#f2f6ff';
      sky.beginPath();
      sky.arc(x, y, s.r, 0, TAU);
      sky.fill();
    }
    sky.globalAlpha = 1;

    // Shooting stars (behind the clouds, like the stars)
    if (animated) drawMeteors(ox, oy);

    // Clouds: first erase what's behind them (they veil stars and meteors),
    // then paint them.
    const bandTop = Math.max(0, sy);
    const bandH = sy + SKY_FADE.to * sh - bandTop;
    for (const pass of ['destination-out', 'source-over']) {
      sky.globalCompositeOperation = pass;
      for (const c of clouds) {
        const cx = c.x + par.x * c.layer.par;
        if (cx > W || cx + c.w < 0) continue;
        const cy = bandTop + c.y * bandH - c.h / 2 + par.y * c.layer.par * 0.5;
        sky.globalAlpha = pass === 'destination-out' ? c.alpha * 0.85 : c.alpha;
        if (c.flip) {
          sky.save();
          sky.translate(cx + c.w, cy);
          sky.scale(-1, 1);
          sky.drawImage(c.sprite, 0, 0, c.w, c.h);
          sky.restore();
        } else {
          sky.drawImage(c.sprite, cx, cy, c.w, c.h);
        }
      }
    }
    sky.globalAlpha = 1;

    // Fade everything out above the ridge line / tent.
    const y0 = sy + SKY_FADE.from * sh;
    const y1 = sy + SKY_FADE.to * sh;
    const fade = sky.createLinearGradient(0, y0, 0, y1);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    sky.globalCompositeOperation = 'destination-in';
    sky.fillStyle = fade;
    sky.fillRect(0, 0, W, H);
    sky.globalCompositeOperation = 'source-over';
  }

  function stepClouds(dt) {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.x += c.speed * geo.sw * dt;
      // Recycle with a fresh formation, size, height and speed — no repeats.
      if (c.x > geo.W + 30) clouds[i] = makeCloud(c.layer, -c.w - rand(0, geo.W * 0.3));
    }
  }

  // ---------- fire ----------
  function spawnFlame(tall) {
    const { bx, by, fireW, flameH } = geo;
    const off = gauss() * fireW * (tall ? 0.26 : 0.4);
    const centered = 1 - Math.min(1, Math.abs(off) / (fireW * 0.65));
    const life = rand(0.35, 0.75) * (tall ? 1.3 : 1);
    const travel =
      flameH * (tall ? rand(1.7, 2.7) : rand(0.8, 1.6)) * (0.5 + 0.6 * centered) * intensity;
    flames.push({
      x: bx + off,
      y: by - rand(0, flameH * 0.3),
      vx: (-off * rand(0.35, 0.8)) / life, // tongues lean in towards the tip
      vy: -travel / life,
      r0: fireW * rand(0.065, 0.12) * (0.65 + 0.35 * centered),
      age: 0,
      life,
      ph: Math.random() * TAU,
    });
  }

  function spawnEmber(bright) {
    const { bx, by, fireW, flameH, fh } = geo;
    const life = bright ? rand(0.9, 1.7) : rand(1.4, 3.0);
    const x = bx + gauss() * fireW * (bright ? 0.2 : 0.3);
    embers.push({
      x,
      x0: x,
      y: by - flameH * rand(0.3, 0.8),
      vy: -(fh * (bright ? rand(0.5, 0.8) : rand(0.35, 0.75))) / life,
      drift: (bright ? rand(-0.4, 0.4) : rand(-0.12, 0.12)) * fireW,
      sway: rand(0.06, 0.16) * fireW,
      f: rand(1.6, 3.4),
      ph: Math.random() * TAU,
      size: bright ? rand(1.6, 2.4) : rand(1, 2),
      bright,
      age: 0,
      life,
    });
  }

  function stepFire(dt, t) {
    // Layered sines + smoothed noise: an irregular, never-repeating breath.
    jitter += (Math.random() - 0.5) * dt * 6;
    jitter *= 1 - Math.min(1, dt * 3);
    intensity =
      0.82 +
      0.1 * Math.sin(t * 6.3) +
      0.07 * Math.sin(t * 11.7 + 1.3) +
      0.06 * Math.sin(t * 2.9 + 0.4) +
      jitter * 0.25;
    intensity = Math.min(1.12, Math.max(0.6, intensity));
    // Light on the people lags the flames slightly, like real bounce light.
    peopleLight += (intensity - peopleLight) * Math.min(1, dt * 7);

    spawnAcc += dt * (geo.W < 768 ? 95 : 120) * intensity;
    while (spawnAcc >= 1) {
      spawnFlame(false);
      spawnAcc -= 1;
    }
    // Occasional tall licks rising above the photo's flames.
    if (Math.random() < dt * 3.2 * intensity) {
      const n = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) spawnFlame(true);
    }
    emberAcc += dt * 7 * intensity;
    while (emberAcc >= 1) {
      spawnEmber(false);
      emberAcc -= 1;
    }
    // Every few seconds a log "pops": a small burst of brighter, faster sparks.
    nextPop -= dt;
    if (nextPop <= 0) {
      const n = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) spawnEmber(true);
      nextPop = rand(1.6, 4.5);
    }

    for (let i = flames.length - 1; i >= 0; i--) {
      const p = flames[i];
      p.age += dt / p.life;
      if (p.age >= 1) {
        flames[i] = flames[flames.length - 1];
        flames.pop();
        continue;
      }
      p.x += p.vx * dt + Math.sin(t * 11 + p.ph) * geo.fireW * 0.25 * dt;
      p.y += p.vy * dt * (0.75 + p.age * 0.5); // accelerates as it rises
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i];
      e.age += dt / e.life;
      if (e.age >= 1) {
        embers[i] = embers[embers.length - 1];
        embers.pop();
        continue;
      }
      e.y += e.vy * dt;
      e.x = e.x0 + e.drift * e.age * 3 + Math.sin(t * e.f + e.ph) * e.sway * Math.min(1, e.age * 3);
    }
  }

  // Drive the CSS lighting (called at ~30 Hz: each write restyles the photo
  // stage, and light changes don't need 60 Hz).
  function applyLighting(t) {
    const k = (intensity - 0.6) / 0.52; // 0..1
    const kp = (peopleLight - 0.6) / 0.52;
    const set = (el, prop, v) => el && (el.style[prop] = v.toFixed(3));
    set(glows.core, 'opacity', 0.55 + 0.45 * k);
    set(glows.core, 'scale', 0.95 + 0.1 * k);
    set(glows.ground, 'opacity', 0.55 + 0.45 * k);
    set(glows.ambient, 'opacity', 0.65 + 0.35 * k);
    set(glows.people, 'opacity', 0.6 + 0.4 * kp);
    // Tent: a slow, shallow breath of warm light — never an on/off flicker.
    set(glows.tent, 'opacity', 0.82 + 0.1 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.9 + 1.1) + 0.03 * k);
  }

  function clearLighting() {
    Object.values(glows).forEach((el) => {
      if (!el) return;
      el.style.opacity = '';
      el.style.scale = '';
    });
  }

  function drawFire(t) {
    fire.globalCompositeOperation = 'source-over';
    fire.clearRect(0, 0, geo.fw, geo.fh);
    fire.globalCompositeOperation = 'lighter';

    for (const p of flames) {
      const r = p.r0 * (1 - 0.6 * p.age);
      if (r <= 0.2) continue;
      const sprite = p.age < 0.2 ? heat[0] : p.age < 0.45 ? heat[1] : p.age < 0.75 ? heat[2] : heat[3];
      // Fade in, then out: particles never pile up into a bright blob at the base.
      const env = Math.min(1, p.age / 0.18) * Math.pow(1 - p.age, 1.3);
      fire.globalAlpha = env * 0.34 * intensity;
      // Narrow and tall: each particle reads as a tongue of flame.
      const w = r * 1.5;
      const h = r * 4.2;
      fire.drawImage(sprite, p.x - w / 2, p.y - h * 0.62, w, h);
    }

    for (const e of embers) {
      const fadeIn = Math.min(1, e.age * 8);
      const fadeOut = e.age > 0.55 ? 1 - (e.age - 0.55) / 0.45 : 1;
      const sparkle = 0.7 + 0.3 * Math.sin(t * 17 + e.ph * 5);
      const a = fadeIn * fadeOut * sparkle;
      const g = e.size * (e.bright ? 11 : 8);
      fire.globalAlpha = Math.min(1, a * (e.bright ? 1.3 : 1.1));
      fire.drawImage(emberGlow, e.x - g / 2, e.y - g / 2, g, g);
      fire.globalAlpha = a;
      fire.fillStyle = e.bright ? '#fffbe6' : '#fff1c4';
      fire.fillRect(e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
    }
    fire.globalAlpha = 1;
    fire.globalCompositeOperation = 'source-over';
  }

  // ---------- parallax ----------
  function onPointerMove(e) {
    if (e.pointerType !== 'mouse') return;
    const r = section.getBoundingClientRect();
    par.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    par.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
  }

  function onPointerLeave() {
    par.tx = 0;
    par.ty = 0;
  }

  function applyPhotoParallax() {
    media.style.transform = `translate3d(${(-par.x * PARALLAX.photo.x).toFixed(2)}px, ${(
      -par.y * PARALLAX.photo.y
    ).toFixed(2)}px, 0) scale(${PARALLAX.photoScale})`;
  }

  function setParallaxEnabled(on) {
    if (on === par.enabled) return;
    par.enabled = on;
    if (on) {
      section.addEventListener('pointermove', onPointerMove, { passive: true });
      section.addEventListener('pointerleave', onPointerLeave, { passive: true });
      applyPhotoParallax();
    } else {
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      par.x = par.y = par.tx = par.ty = 0;
      media.style.transform = '';
    }
  }

  // ---------- loop ----------
  let raf = 0;
  let last = 0;
  let skyAcc = 1;
  let onScreen = true;
  let running = false;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const t = now / 1000;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;

    // Smoothly ease towards the pointer target (frame-rate independent).
    let parallaxMoving = false;
    if (par.enabled) {
      const ease = 1 - Math.exp(-dt * 3.5);
      const nx = par.x + (par.tx - par.x) * ease;
      const ny = par.y + (par.ty - par.y) * ease;
      parallaxMoving = Math.abs(nx - par.x) > 0.0004 || Math.abs(ny - par.y) > 0.0004;
      par.x = nx;
      par.y = ny;
      if (parallaxMoving) applyPhotoParallax();
    }

    stepFire(dt, t);
    drawFire(t);

    skyAcc += dt;
    stepMeteors(dt);
    // The sky normally renders at ~30 fps; it goes to full rate while a
    // shooting star is in flight or the parallax is easing, so motion is smooth.
    if (skyAcc >= 1 / 30 || meteors.length > 0 || parallaxMoving) {
      stepClouds(skyAcc);
      drawSky(t, true);
      applyLighting(t);
      skyAcc = 0;
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    // First shooting star soon after the hero appears, then irregularly.
    nextMeteorAt = simTime + rand(1.2, 2.6);
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function renderStatic() {
    stop();
    setParallaxEnabled(false);
    meteors = [];
    fire.clearRect(0, 0, geo.fw, geo.fh);
    clearLighting();
    drawSky(0, false);
  }

  function sync() {
    if (reduceMq.matches) {
      renderStatic();
      return;
    }
    setParallaxEnabled(finePointerMq.matches);
    if (onScreen && !document.hidden) start();
    else stop();
  }

  resize();
  sync();

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize();
          if (!running) drawSky(0, !reduceMq.matches);
        })
      : null;
  ro?.observe(section);
  ro?.observe(copy);

  const io =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting;
          sync();
        })
      : null;
  io?.observe(section);

  document.addEventListener('visibilitychange', sync);
  reduceMq.addEventListener?.('change', sync);
  finePointerMq.addEventListener?.('change', sync);

  return {
    destroy() {
      stop();
      setParallaxEnabled(false);
      clearLighting();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduceMq.removeEventListener?.('change', sync);
      finePointerMq.removeEventListener?.('change', sync);
    },
  };
}
