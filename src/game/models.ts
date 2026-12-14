import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { UpgradeLevels } from './types';

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

export interface SnowplowTruckRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bladeGroup: THREE.Group;
  heatedStripMat: THREE.MeshStandardMaterial;
  beaconSpinner: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  exhaustGroup: THREE.Group;
  saltNozzleGlow: THREE.Mesh;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Mesh[];
  applyUpgrades: (upgrades: UpgradeLevels) => void;
}

export function createSnowplowTruck(textures: ProceduralTextures): SnowplowTruckRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow directly under truck
  const shadowGeo = new THREE.PlaneGeometry(3.1, 4.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.set(0, 0.025, 0.15);
  root.add(contactShadow);

  // Shared materials with varied roughness/metalness (>= 0.25 contrast between adjacent parts)
  const coralPaint = new THREE.MeshStandardMaterial({
    color: 0xe56b3e,
    roughness: 0.42,
    metalness: 0.08,
  });
  const creamTrim = new THREE.MeshStandardMaterial({
    color: 0xf5ede2,
    roughness: 0.62,
    metalness: 0.04,
  });
  const denimBedMat = new THREE.MeshStandardMaterial({
    color: 0x3b6f93,
    roughness: 0.52,
    metalness: 0.1,
  });
  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: 0x3f464f,
    roughness: 0.82,
    metalness: 0.18,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x739eb8,
    roughness: 0.12,
    metalness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee3,
    roughness: 0.2,
    metalness: 0.88,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c8,
    emissive: 0xffdf85,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd94b3d,
    emissive: 0xc9382a,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const bladeAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf2b544,
    roughness: 0.36,
    metalness: 0.22,
  });
  const heatedStripMat = new THREE.MeshStandardMaterial({
    color: 0xc46b3b,
    emissive: 0xff6a24,
    emissiveIntensity: 0.0,
    roughness: 0.3,
    metalness: 0.65,
  });

  // 1. Undercarriage chassis frame (y = 0.34)
  const chassisGeo = new THREE.BoxGeometry(1.48, 0.24, 2.75);
  const chassis = new THREE.Mesh(chassisGeo, darkChassisMat);
  chassis.position.set(0, 0.38, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Rounded Coral-Orange Cab (front half: +Z is forward!)
  const cabShape = makeRoundedRectShape(1.52, 1.15, 0.24);
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 1.05,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
  });
  cabGeo.center();
  const cab = new THREE.Mesh(cabGeo, coralPaint);
  cab.position.set(0, 1.06, 0.42);
  cab.castShadow = true;
  cab.receiveShadow = true;
  bodyGroup.add(cab);

  // Rounded front hood snout
  const hoodShape = makeRoundedRectShape(1.42, 0.52, 0.18);
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  hoodGeo.center();
  const hood = new THREE.Mesh(hoodGeo, coralPaint);
  hood.position.set(0, 0.78, 1.12);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  // Cream cozy roof cap
  const roofGeo = new THREE.BoxGeometry(1.38, 0.14, 1.02);
  const roof = new THREE.Mesh(roofGeo, creamTrim);
  roof.position.set(0, 1.76, 0.4);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Cream front grille + cute round headlights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.26, 0.1), chromeMat);
  grille.position.set(0, 0.74, 1.46);
  bodyGroup.add(grille);

  const hlGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16);
  hlGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.52, 0.52]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16).rotateX(Math.PI / 2), creamTrim);
    bezel.position.set(sx, 0.8, 1.44);
    bodyGroup.add(bezel);

    const lamp = new THREE.Mesh(hlGeo, headlightMat);
    lamp.position.set(sx, 0.8, 1.47);
    bodyGroup.add(lamp);
  }

  // Windshield + side windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.52, 0.08), glassMat);
  windshield.position.set(0, 1.34, 1.02);
  windshield.rotation.x = -0.18;
  bodyGroup.add(windshield);

  const sideWinGeo = new THREE.BoxGeometry(0.06, 0.44, 0.68);
  for (const sx of [-0.86, 0.86]) {
    const sw = new THREE.Mesh(sideWinGeo, glassMat);
    sw.position.set(sx, 1.32, 0.44);
    bodyGroup.add(sw);
  }

  // 3. Denim-Blue Utility Bed + Cozy Salt Hopper
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 1.32), denimBedMat);
  bedFloor.position.set(0, 0.62, -0.78);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  bodyGroup.add(bedFloor);

  const sideWallGeo = new THREE.BoxGeometry(0.14, 0.48, 1.32);
  for (const sx of [-0.72, 0.72]) {
    const wall = new THREE.Mesh(sideWallGeo, denimBedMat);
    wall.position.set(sx, 0.88, -0.78);
    wall.castShadow = true;
    bodyGroup.add(wall);
  }
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.14), denimBedMat);
  tailgate.position.set(0, 0.87, -1.38);
  tailgate.castShadow = true;
  bodyGroup.add(tailgate);

  // Cream stripe trim along bed
  const stripeGeo = new THREE.BoxGeometry(1.6, 0.08, 1.3);
  const bedStripe = new THREE.Mesh(stripeGeo, creamTrim);
  bedStripe.position.set(0, 0.72, -0.78);
  bodyGroup.add(bedStripe);

  // Taillights
  for (const sx of [-0.55, 0.55]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), taillightMat);
    tl.position.set(sx, 0.72, -1.46);
    bodyGroup.add(tl);
  }

  // Salt hopper crate & cozy salt bags in the truck bed
  const hopperGeo = new THREE.CylinderGeometry(0.46, 0.34, 0.56, 4);
  hopperGeo.rotateY(Math.PI / 4);
  const hopper = new THREE.Mesh(hopperGeo, bladeAmberMat);
  hopper.position.set(0, 0.98, -0.82);
  hopper.castShadow = true;
  bodyGroup.add(hopper);

  const saltMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xf9f6f0, roughness: 0.9 })
  );
  saltMound.scale.set(1.1, 0.5, 1.1);
  saltMound.position.set(0, 1.24, -0.82);
  bodyGroup.add(saltMound);

  // Rear salt spreader nozzle glow (lights up during Turbo)
  const saltNozzleGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffd570,
      emissive: 0xffa834,
      emissiveIntensity: 0.0,
      roughness: 0.3,
    })
  );
  saltNozzleGlow.position.set(0, 0.56, -1.52);
  bodyGroup.add(saltNozzleGlow);

  // 4. Roof Beacon Light (spins gently)
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 14), darkChassisMat);
  beaconBase.position.set(0, 1.86, 0.42);
  bodyGroup.add(beaconBase);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffc847,
    emissive: 0xffa929,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const beaconDome = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.12, 6, 14), beaconMat);
  beaconDome.position.set(0, 2.02, 0.42);
  bodyGroup.add(beaconDome);

  const beaconSpinner = new THREE.Group();
  beaconSpinner.position.set(0, 2.02, 0.42);
  const beaconBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.14, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xfff4c2 })
  );
  beaconSpinner.add(beaconBar);
  bodyGroup.add(beaconSpinner);

  // 5. Dual Upright Exhaust Pipes (visible & scaled by Engine upgrade)
  const exhaustGroup = new THREE.Group();
  for (const sx of [-0.78, 0.78]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 10), chromeMat);
    pipe.position.set(sx, 1.25, -0.14);
    pipe.castShadow = true;
    exhaustGroup.add(pipe);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.14, 10), chromeMat);
    tip.position.set(sx, 1.8, -0.14);
    tip.rotation.x = -0.25;
    exhaustGroup.add(tip);
  }
  exhaustGroup.visible = false;
  bodyGroup.add(exhaustGroup);

  // 6. Front Curved Plow Blade Assembly (dynamically scales wider with upgrades!)
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.0, 1.62);
  bodyGroup.add(bladeGroup);

  // Hydraulic mounting arms
  for (const sx of [-0.46, 0.46]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), darkChassisMat);
    arm.position.set(sx, 0.44, -0.12);
    arm.castShadow = true;
    bladeGroup.add(arm);
  }

  // Curved C-profile snowplow blade via ExtrudeGeometry along Y, rotated onto X axis
  const arcShape = new THREE.Shape();
  arcShape.moveTo(0, 0);
  arcShape.quadraticCurveTo(-0.22, 0.34, 0.05, 0.72);
  arcShape.lineTo(0.18, 0.68);
  arcShape.quadraticCurveTo(-0.07, 0.34, 0.12, 0);
  arcShape.closePath();

  const bladeWidthBase = 2.25;
  const bladeGeo = new THREE.ExtrudeGeometry(arcShape, {
    depth: bladeWidthBase,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  bladeGeo.center();
  bladeGeo.rotateY(Math.PI / 2);

  const bladeMesh = new THREE.Mesh(bladeGeo, bladeAmberMat);
  bladeMesh.position.set(0, 0.46, 0.2);
  bladeMesh.castShadow = true;
  bladeMesh.receiveShadow = true;
  bladeGroup.add(bladeMesh);

  // Top dark steel snow-deflector bar
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(bladeWidthBase + 0.08, 0.1, 0.14), darkChassisMat);
  topBar.position.set(0, 0.84, 0.18);
  bladeGroup.add(topBar);

  // Lower heated copper cutting edge
  const cuttingEdge = new THREE.Mesh(new THREE.BoxGeometry(bladeWidthBase + 0.06, 0.12, 0.14), heatedStripMat);
  cuttingEdge.position.set(0, 0.12, 0.24);
  bladeGroup.add(cuttingEdge);

  // 7. Chunky Stylized Wheels (4 wheels, front pair steers)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x383d45, roughness: 0.9, metalness: 0.05 });
  const wheelMeshes: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const createWheel = (): THREE.Mesh => {
    const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 18);
    tireGeo.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(tireGeo, tireMat);
    wheel.castShadow = true;

    const hubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.32, 14);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, creamTrim);
    wheel.add(hub);

    const lug = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), darkChassisMat);
    wheel.add(lug);
    return wheel;
  };

  const wheelPositions: Array<{ x: number; z: number; front: boolean }> = [
    { x: -0.84, z: 0.78, front: true },
    { x: 0.84, z: 0.78, front: true },
    { x: -0.84, z: -0.82, front: false },
    { x: 0.84, z: -0.82, front: false },
  ];

  for (const wp of wheelPositions) {
    const wheel = createWheel();
    wheelMeshes.push(wheel);
    if (wp.front) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, 0.38, wp.z);
      pivot.add(wheel);
      root.add(pivot);
      frontWheelPivots.push(pivot);
    } else {
      wheel.position.set(wp.x, 0.38, wp.z);
      root.add(wheel);
    }
  }

  const applyUpgrades = (upgrades: UpgradeLevels) => {
    // Blade physically widens with bladeWidth level
    const widthScale = 1 + upgrades.bladeWidth * 0.17;
    bladeGroup.scale.set(widthScale, 1 + upgrades.bladeWidth * 0.03, 1);

    // Exhaust pipes appear at engine >= 1 and grow taller/chunkier
    exhaustGroup.visible = upgrades.engine >= 1;
    const exScale = 0.8 + upgrades.engine * 0.1;
    exhaustGroup.scale.set(1, exScale, 1);

    // Heated blade emits warm copper glow
    heatedStripMat.emissiveIntensity = upgrades.heatedBlade > 0 ? 0.35 + upgrades.heatedBlade * 0.32 : 0.0;
    heatedStripMat.color.setHex(upgrades.heatedBlade > 0 ? 0xe87b35 : 0x505864);

    // Beacon brightness scales subtly with turbo
    beaconMat.emissiveIntensity = 0.75 + upgrades.turbo * 0.22;
  };

  return {
    root,
    bodyGroup,
    bladeGroup,
    heatedStripMat,
    beaconSpinner,
    beaconMat,
    exhaustGroup,
    saltNozzleGlow,
    frontWheelPivots,
    wheelMeshes,
    applyUpgrades,
  };
}

export interface TownhouseResult {
  group: THREE.Group;
  chimneyTipLocal: THREE.Vector3;
}

export function createTownhouse(
  textures: ProceduralTextures,
  width: number,
  height: number,
  depth: number,
  variant: 0 | 1 | 2,
  hasAwning: boolean
): TownhouseResult {
  const group = new THREE.Group();

  const brickTex =
    variant === 0 ? textures.brickTerracotta : variant === 1 ? textures.brickApricot : textures.brickCream;
  const wallMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8dc,
    roughness: 0.72,
    metalness: 0.02,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffc668,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.15,
  });
  const coolWinMat = new THREE.MeshStandardMaterial({
    color: 0x99b8cc,
    roughness: 0.14,
    metalness: 0.22,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xf7f9fc,
    roughness: 0.82,
    metalness: 0.0,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: variant === 0 ? 0x3b6e91 : variant === 1 ? 0x628c63 : 0xd8673e,
    roughness: 0.56,
    metalness: 0.06,
  });

  // Base stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.36, depth + 0.18), stoneTrimMat);
  plinth.position.y = 0.18;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main warm brick body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = 0.36 + height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Top stone cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.26, 0.28, depth + 0.26), stoneTrimMat);
  cornice.position.y = 0.36 + height + 0.12;
  cornice.castShadow = true;
  group.add(cornice);

  // Puffy rounded snow pillow blanket on roof
  const roofSnowShape = makeRoundedRectShape(width + 0.1, depth + 0.1, 0.32);
  const roofSnowGeo = new THREE.ExtrudeGeometry(roofSnowShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 3,
  });
  roofSnowGeo.rotateX(Math.PI / 2);
  roofSnowGeo.center();
  const roofSnow = new THREE.Mesh(roofSnowGeo, snowRoofMat);
  roofSnow.position.y = 0.36 + height + 0.38;
  roofSnow.castShadow = true;
  roofSnow.receiveShadow = true;
  group.add(roofSnow);

  // Cozy brick chimney with snow lip
  const chimneyX = width * 0.26;
  const chimneyZ = -depth * 0.22;
  const chimneyH = 1.05;
  const chimneyBaseY = 0.36 + height + 0.22;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, chimneyH, 0.68), wallMat);
  chimney.position.set(chimneyX, chimneyBaseY + chimneyH / 2, chimneyZ);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.82), stoneTrimMat);
  chimneyCap.position.set(chimneyX, chimneyBaseY + chimneyH + 0.06, chimneyZ);
  group.add(chimneyCap);

  // Windows on front (+Z) and side (+X) faces
  const addWindow = (wx: number, wy: number, wz: number, rotY: number, warm: boolean) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.12, 0.12), stoneTrimMat);
    wg.add(frame);

    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.92, 0.15), warm ? warmWinMat : coolWinMat);
    wg.add(pane);

    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.17), stoneTrimMat);
    wg.add(mullionH);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.94, 0.17), stoneTrimMat);
    wg.add(mullionV);

    // Protruding cream sill matching the reference image window
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.24), stoneTrimMat);
    sill.position.set(0, -0.58, 0.06);
    sill.castShadow = true;
    wg.add(sill);

    group.add(wg);
  };

  const cols = Math.max(1, Math.floor(width / 1.75));
  const floors = height > 3.6 ? 2 : 1;

  for (let f = 0; f < floors; f++) {
    const wy = f === 0 ? 1.55 : 3.25;
    for (let c = 0; c < cols; c++) {
      const wx = cols === 1 ? 0 : -width * 0.28 + (c / (cols - 1)) * (width * 0.56);
      // Leave space for front door on ground floor left/center
      if (f === 0 && c === 0 && cols > 1) continue;
      addWindow(wx, wy, depth / 2 + 0.02, 0, (f + c + variant) % 2 === 0);
    }
    // Side window on +X
    if (depth >= 2.8) {
      addWindow(width / 2 + 0.02, wy, 0, Math.PI / 2, f === 0);
    }
  }

  // Front doorway
  const doorX = cols > 1 ? -width * 0.28 : 0;
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.52, 0.14), stoneTrimMat);
  doorFrame.position.set(doorX, 1.12, depth / 2 + 0.02);
  group.add(doorFrame);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.17), doorMat);
  doorLeaf.position.set(doorX, 1.07, depth / 2 + 0.03);
  group.add(doorLeaf);

  // Optional cozy café awning
  if (hasAwning) {
    const awningMat = new THREE.MeshStandardMaterial({
      color: variant === 1 ? 0x3b7fa3 : 0xe36b42,
      roughness: 0.72,
    });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.16, 0.85), awningMat);
    awning.position.set(0, 2.24, depth / 2 + 0.36);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    group.add(awning);

    const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.7, 0.1, 0.65), snowRoofMat);
    awningSnow.position.set(0, 2.34, depth / 2 + 0.34);
    awningSnow.rotation.x = 0.28;
    group.add(awningSnow);
  }

  return {
    group,
    chimneyTipLocal: new THREE.Vector3(chimneyX, chimneyBaseY + chimneyH + 0.2, chimneyZ),
  };
}

export function createCozyTree(scale = 1, tintShift = 0): THREE.Group {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7a5239,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Soft muted winter-sage / moss green tones matching reference puffy trees
  const leafColor = new THREE.Color(0x6c9f5b);
  leafColor.offsetHSL(tintShift * 0.03, tintShift * 0.04, tintShift * 0.04);
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.78,
    metalness: 0.0,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf6f8fc,
    roughness: 0.82,
    metalness: 0.0,
  });

  // Tapered sculpted trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.55, 10), trunkMat);
  trunk.position.y = 0.78;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Two cozy angled branches
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.65, 8), trunkMat);
  b1.position.set(-0.24, 1.35, 0.1);
  b1.rotation.z = 0.58;
  group.add(b1);

  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.62, 8), trunkMat);
  b2.position.set(0.24, 1.42, -0.08);
  b2.rotation.z = -0.52;
  group.add(b2);

  // Multi-lobe puffy sculpted crown (signature look from reference image!)
  const lobes: Array<[number, number, number, number]> = [
    [0, 2.38, 0, 0.92],
    [-0.56, 1.98, 0.26, 0.64],
    [0.58, 2.02, 0.18, 0.62],
    [0.12, 1.96, -0.56, 0.65],
    [-0.22, 2.75, -0.1, 0.58],
  ];

  const sphereGeo = new THREE.SphereGeometry(1, 16, 14);
  for (const [lx, ly, lz, r] of lobes) {
    const puff = new THREE.Mesh(sphereGeo, leafMat);
    puff.position.set(lx, ly, lz);
    puff.scale.set(r, r * 0.92, r);
    puff.castShadow = true;
    puff.receiveShadow = true;
    group.add(puff);
  }

  // Soft snow hats perched atop upper lobes
  const snowCaps: Array<[number, number, number, number]> = [
    [-0.18, 3.16, -0.08, 0.44],
    [0.18, 2.95, 0.2, 0.42],
    [-0.55, 2.42, 0.24, 0.38],
    [0.56, 2.44, 0.16, 0.36],
  ];
  for (const [sx, sy, sz, sr] of snowCaps) {
    const cap = new THREE.Mesh(sphereGeo, snowCapMat);
    cap.position.set(sx, sy, sz);
    cap.scale.set(sr * 1.1, sr * 0.46, sr * 1.1);
    cap.receiveShadow = true;
    group.add(cap);
  }

  group.scale.setScalar(scale);
  return group;
}

export function createParkBench(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlanks,
    roughness: 0.72,
    metalness: 0.02,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x4b535d,
    roughness: 0.5,
    metalness: 0.55,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf7f9fc,
    roughness: 0.85,
  });

  // Iron frame legs
  for (const sx of [-0.72, 0.72]) {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), ironMat);
    frontLeg.position.set(sx, 0.23, 0.22);
    frontLeg.castShadow = true;
    group.add(frontLeg);

    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), ironMat);
    backLeg.position.set(sx, 0.46, -0.22);
    backLeg.rotation.x = -0.14;
    backLeg.castShadow = true;
    group.add(backLeg);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.52), ironMat);
    brace.position.set(sx, 0.42, 0);
    group.add(brace);
  }

  // Honey-wood seat slats
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.14), woodMat);
    slat.position.set(0, 0.46, -0.16 + i * 0.16);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  }

  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.13, 0.055), woodMat);
    slat.position.set(0, 0.64 + i * 0.16, -0.24 - i * 0.025);
    slat.rotation.x = -0.15;
    slat.castShadow = true;
    group.add(slat);
  }

  // Cute snow puff resting on bench corner
  const snowPuff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), snowMat);
  snowPuff.scale.set(1.5, 0.32, 0.85);
  snowPuff.position.set(0.45, 0.52, 0.02);
  group.add(snowPuff);

  return group;
}

export function createStreetLamp(): THREE.Group {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    roughness: 0.44,
    metalness: 0.62,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffd166,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  // Molded base pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.36, 12), ironMat);
  base1.position.y = 0.18;
  base1.castShadow = true;
  group.add(base1);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.26, 10), ironMat);
  collar.position.y = 0.48;
  group.add(collar);

  // Tapered pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 2.65, 10), ironMat);
  pole.position.y = 1.85;
  pole.castShadow = true;
  group.add(pole);

  // Lantern housing (hexagonal warm glowing head)
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.12, 6), ironMat);
  holder.position.y = 3.2;
  group.add(holder);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.46, 6), lanternGlowMat);
  glass.position.y = 3.48;
  group.add(glass);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), ironMat);
  roof.position.y = 3.82;
  roof.castShadow = true;
  group.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), ironMat);
  finial.position.y = 3.98;
  group.add(finial);

  return group;
}

export function createPlanterBush(): THREE.Group {
  const group = new THREE.Group();

  const boxMat = new THREE.MeshStandardMaterial({ color: 0xc27b52, roughness: 0.82 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb06a43, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x679a58, roughness: 0.78 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.84 });

  const pot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.72), boxMat);
  pot.position.y = 0.21;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.82), rimMat);
  rim.position.y = 0.42;
  group.add(rim);

  const sphereGeo = new THREE.SphereGeometry(0.32, 12, 10);
  for (const [bx, by, bz, sc] of [
    [-0.26, 0.56, 0, 0.92],
    [0.04, 0.64, 0.04, 1.05],
    [0.3, 0.54, -0.02, 0.86],
  ]) {
    const bush = new THREE.Mesh(sphereGeo, leafMat);
    bush.position.set(bx, by, bz);
    bush.scale.setScalar(sc);
    bush.castShadow = true;
    group.add(bush);
  }

  const cap = new THREE.Mesh(sphereGeo, snowMat);
  cap.position.set(0.02, 0.86, 0.02);
  cap.scale.set(1.15, 0.35, 0.75);
  group.add(cap);

  return group;
}

export function createStormDrain(): THREE.Group {
  const group = new THREE.Group();
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x454b54,
    roughness: 0.52,
    metalness: 0.5,
  });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.56), grateMat);
  frame.position.y = 0.02;
  group.add(frame);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.9 });
  for (let i = -2; i <= 2; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.38), darkMat);
    slot.position.set(i * 0.16, 0.023, 0);
    group.add(slot);
  }
  return group;
}

export function createSnowdriftCluster(): THREE.Group {
  const group = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    roughness: 0.76,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xe6eff8,
    roughness: 0.82,
  });

  const geo = new THREE.SphereGeometry(1, 14, 10);
  const mounds: Array<[number, number, number, number, number, number]> = [
    [0, 0.25, 0, 1.05, 0.62, 0.95],
    [-0.58, 0.18, 0.32, 0.68, 0.45, 0.64],
    [0.56, 0.16, -0.26, 0.74, 0.42, 0.68],
  ];
  mounds.forEach(([x, y, z, sx, sy, sz], i) => {
    const m = new THREE.Mesh(geo, i === 0 ? snowMat : accentMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });

  return group;
}

export function createCocoaPickup(): THREE.Group {
  const group = new THREE.Group();

  const mugMat = new THREE.MeshStandardMaterial({
    color: 0xe56b3e,
    roughness: 0.32,
    metalness: 0.08,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfaf3ea,
    roughness: 0.5,
  });
  const cocoaMat = new THREE.MeshStandardMaterial({
    color: 0x6b3f27,
    roughness: 0.25,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd260,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  // Soft golden ground ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.7, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  // Floating mug container
  const mugGroup = new THREE.Group();
  mugGroup.name = 'mugFloat';
  mugGroup.position.y = 0.85;

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.52, 16), mugMat);
  cup.castShadow = true;
  mugGroup.add(cup);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.04, 8, 18), creamMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.25;
  mugGroup.add(rim);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 14, Math.PI), mugMat);
  handle.position.set(0.3, 0, 0);
  handle.rotation.z = -Math.PI / 2;
  mugGroup.add(handle);

  const cocoa = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), cocoaMat);
  cocoa.rotation.x = -Math.PI / 2;
  cocoa.position.y = 0.21;
  mugGroup.add(cocoa);

  // Marshmallows!
  for (const [mx, mz] of [
    [-0.08, 0.06],
    [0.09, -0.05],
    [0.02, 0.11],
  ]) {
    const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), creamMat);
    mm.position.set(mx, 0.24, mz);
    mugGroup.add(mm);
  }

  group.add(mugGroup);
  return group;
}
