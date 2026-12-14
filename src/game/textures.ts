import * as THREE from 'three';

export interface ProceduralTextures {
  cobble: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  brickTerracotta: THREE.CanvasTexture;
  brickApricot: THREE.CanvasTexture;
  brickCream: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createCobblestoneTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm stone mortar base (matches reference sidewalk)
  ctx.fillStyle = '#BFB3A5';
  ctx.fillRect(0, 0, size, size);

  const cols = 8;
  const rows = 8;
  const cellW = size / cols;
  const cellH = size / rows;
  const palettes = ['#E4DCD1', '#DDD3C6', '#EAE2D8', '#D7CCB9', '#E0D6CA'];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cellW + offset + 4;
      const y = row * cellH + 4;
      const w = cellW - 8;
      const h = cellH - 8;

      const baseColor = palettes[Math.floor(rand() * palettes.length)];
      // Soft shadow rim
      ctx.fillStyle = '#ABA092';
      drawRoundedRect(ctx, x, y + 2, w, h, 10);
      ctx.fill();

      // Main warm stone tile
      ctx.fillStyle = baseColor;
      drawRoundedRect(ctx, x, y, w, h - 1, 10);
      ctx.fill();

      // Soft cream top highlight
      ctx.fillStyle = 'rgba(255, 250, 242, 0.35)';
      drawRoundedRect(ctx, x + 4, y + 3, w - 8, h * 0.35, 6);
      ctx.fill();
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), aniso, 10, 10, true);
}

function createAsphaltTexture(aniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm charcoal-slate asphalt matching reference road
  ctx.fillStyle = '#6D727A';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle cozy matte speckle
  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 1.8;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(220, 224, 230, 0.06)' : 'rgba(42, 46, 52, 0.08)';
    ctx.fillRect(x, y, r, r);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), aniso, 8, 8, true);
}

function createBrickTexture(
  aniso: number,
  baseHex: string,
  altHex: string,
  mortarHex: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const bw = size / cols;
  const bh = size / rows;

  let seed = baseHex.charCodeAt(1) * 97 + altHex.charCodeAt(2) * 31;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset + 2.5;
      const y = r * bh + 2.5;
      const w = bw - 5;
      const h = bh - 5;
      ctx.fillStyle = rand() > 0.45 ? baseHex : altHex;
      drawRoundedRect(ctx, x, y, w, h, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 246, 236, 0.14)';
      ctx.fillRect(x + 2, y + 2, w - 4, 4);
    }
  }

  return configureTexture(new THREE.CanvasTexture(canvas), aniso, 2, 2, true);
}

function createWoodPlanksTexture(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C88952';
  ctx.fillRect(0, 0, size, size);

  // Subtle cozy wood grain streaks
  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(130, 74, 34, 0.14)' : 'rgba(248, 212, 166, 0.10)';
    ctx.fillRect(0, y, size, 3);
  }
  // Plank grooves
  ctx.fillStyle = 'rgba(92, 52, 24, 0.35)';
  for (let i = 1; i < 4; i++) {
    ctx.fillRect(0, (size / 4) * i, size, 3);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), aniso, 1, 1, true);
}

function createSnowRoughnessTexture(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C8C8C8';
  ctx.fillRect(0, 0, size, size);

  let seed = 8801;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Soft snow-crystal micro-glint variation
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.88 ? 70 : Math.floor(175 + rand() * 65);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), aniso, 12, 12, false);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(54, 42, 36, 0.42)');
  grad.addColorStop(0.55, 'rgba(54, 42, 36, 0.22)');
  grad.addColorStop(1, 'rgba(54, 42, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const cobble = createCobblestoneTexture(maxAnisotropy);
  const asphalt = createAsphaltTexture(maxAnisotropy);
  const brickTerracotta = createBrickTexture(maxAnisotropy, '#DF9676', '#D58766', '#EAD7C8');
  const brickApricot = createBrickTexture(maxAnisotropy, '#E8B088', '#DFA075', '#EFE1D3');
  const brickCream = createBrickTexture(maxAnisotropy, '#EADBC9', '#DFCCB7', '#F5ECE1');
  const woodPlanks = createWoodPlanksTexture(maxAnisotropy);
  const snowRoughness = createSnowRoughnessTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

  return {
    cobble,
    asphalt,
    brickTerracotta,
    brickApricot,
    brickCream,
    woodPlanks,
    snowRoughness,
    contactShadow,
    dispose: () => {
      cobble.dispose();
      asphalt.dispose();
      brickTerracotta.dispose();
      brickApricot.dispose();
      brickCream.dispose();
      woodPlanks.dispose();
      snowRoughness.dispose();
      contactShadow.dispose();
    },
  };
}
