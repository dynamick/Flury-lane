export interface RectZone {
  x: number; // center X
  z: number; // center Z
  w: number; // width along X
  d: number; // depth along Z
}

export interface BuildingPlacement {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  variant: 0 | 1 | 2;
  hasAwning?: boolean;
}

export interface PropPlacement {
  type: 'tree' | 'bench' | 'lamp' | 'planter' | 'drain';
  x: number;
  z: number;
  rotY?: number;
  scale?: number;
  radius: number; // collision radius (0 = non-colliding)
}

export interface DistrictLayout {
  index: number;
  name: string;
  subtitle: string;
  durationSec: number;
  goalPercent: number;
  spawn: { x: number; z: number; rotY: number };
  // Plowable road & plaza zones
  roadZones: RectZone[];
  // Elevated cobblestone sidewalk/plaza islands that are ALSO plowable or framing
  cobbleZones: Array<RectZone & { plowable: boolean }>;
  // Grass park patches
  grassZones: RectZone[];
  // Dashed lane stripe segments (x, z, len, axis)
  laneMarkings: Array<{ x: number; z: number; len: number; horizontal: boolean }>;
  buildings: BuildingPlacement[];
  props: PropPlacement[];
  driftPositions: Array<{ x: number; z: number }>;
  cocoaPositions: Array<{ x: number; z: number }>;
}

const DISTRICT_TEMPLATES: Omit<DistrictLayout, 'index'>[] = [
  {
    name: 'Maple Cobble Crossing',
    subtitle: 'Quiet morning flurries along the corner park',
    durationSec: 100,
    goalPercent: 85,
    spawn: { x: 0, z: 11.5, rotY: Math.PI },
    roadZones: [
      // Main North-South Avenue
      { x: 0, z: 0, w: 9.2, d: 31 },
      // East-West Cross Street
      { x: 0, z: 0, w: 31, d: 9.2 },
    ],
    cobbleZones: [
      // NW sidewalk around townhouse & park
      { x: -10.4, z: -10.4, w: 10.8, d: 10.8, plowable: false },
      // NE sidewalk
      { x: 10.4, z: -10.4, w: 10.8, d: 10.8, plowable: false },
      // SW cozy plaza (wide plowable cobblestone apron!)
      { x: -10.4, z: 10.4, w: 10.8, d: 10.8, plowable: false },
      // SE sidewalk
      { x: 10.4, z: 10.4, w: 10.8, d: 10.8, plowable: false },
      // Wide plowable pedestrian aprons along central corners
      { x: -5.4, z: -5.4, w: 2.2, d: 2.2, plowable: true },
      { x: 5.4, z: -5.4, w: 2.2, d: 2.2, plowable: true },
      { x: -5.4, z: 5.4, w: 2.2, d: 2.2, plowable: true },
      { x: 5.4, z: 5.4, w: 2.2, d: 2.2, plowable: true },
    ],
    grassZones: [
      { x: -9.5, z: -8.6, w: 6.4, d: 4.0 },
      { x: 9.5, z: 8.6, w: 6.4, d: 4.0 },
    ],
    laneMarkings: [
      { x: 0, z: -11.5, len: 2.2, horizontal: false },
      { x: 0, z: -7.5, len: 2.2, horizontal: false },
      { x: 0, z: 7.5, len: 2.2, horizontal: false },
      { x: 0, z: 11.5, len: 2.2, horizontal: false },
      { x: -11.5, z: 0, len: 2.2, horizontal: true },
      { x: -7.5, z: 0, len: 2.2, horizontal: true },
      { x: 7.5, z: 0, len: 2.2, horizontal: true },
      { x: 11.5, z: 0, len: 2.2, horizontal: true },
    ],
    buildings: [
      { x: -11.5, z: -12.8, w: 5.6, h: 4.2, d: 3.8, rotY: 0, variant: 0, hasAwning: true },
      { x: 11.4, z: -11.4, w: 5.2, h: 4.6, d: 4.4, rotY: -Math.PI / 2, variant: 1, hasAwning: true },
      { x: -11.6, z: 11.6, w: 5.4, h: 3.8, d: 4.2, rotY: Math.PI / 2, variant: 2, hasAwning: true },
      { x: 11.8, z: 12.6, w: 5.0, h: 4.1, d: 3.6, rotY: Math.PI, variant: 0, hasAwning: false },
    ],
    props: [
      // Park benches facing the cobblestone walks (reference image tribute!)
      { type: 'bench', x: -8.2, z: -6.8, rotY: 0, radius: 1.0 },
      { type: 'bench', x: 8.2, z: 6.8, rotY: Math.PI, radius: 1.0 },
      // Cozy street lamps at the 4 street corners
      { type: 'lamp', x: -5.6, z: -6.2, radius: 0.45 },
      { type: 'lamp', x: 5.6, z: -6.2, radius: 0.45 },
      { type: 'lamp', x: -5.6, z: 6.2, radius: 0.45 },
      { type: 'lamp', x: 5.6, z: 6.2, radius: 0.45 },
      // Puffy trees framing the grass parks
      { type: 'tree', x: -11.6, z: -8.2, scale: 1.08, radius: 0.75 },
      { type: 'tree', x: -6.8, z: -9.5, scale: 0.92, radius: 0.65 },
      { type: 'tree', x: 11.8, z: 8.4, scale: 1.05, radius: 0.75 },
      { type: 'tree', x: 6.9, z: 9.6, scale: 0.88, radius: 0.65 },
      { type: 'tree', x: 7.5, z: -13.2, scale: 0.96, radius: 0.7 },
      { type: 'tree', x: -7.5, z: 13.0, scale: 0.95, radius: 0.7 },
      // Planter boxes & storm drains
      { type: 'planter', x: 7.4, z: -7.6, rotY: 0, radius: 0.65 },
      { type: 'planter', x: -7.4, z: 7.6, rotY: 0, radius: 0.65 },
      { type: 'drain', x: -4.1, z: 7.5, rotY: Math.PI / 2, radius: 0 },
      { type: 'drain', x: 4.1, z: -7.5, rotY: Math.PI / 2, radius: 0 },
    ],
    driftPositions: [
      { x: 0, z: 0 },
      { x: -10.2, z: 0.4 },
      { x: 10.4, z: -0.5 },
      { x: 0.5, z: -9.8 },
      { x: -1.8, z: 5.2 },
      { x: 2.2, z: -4.8 },
    ],
    cocoaPositions: [
      { x: -12.5, z: -1.5 },
      { x: 12.2, z: 1.4 },
      { x: 1.2, z: -12.4 },
    ],
  },
  {
    name: 'Lantern Park Square',
    subtitle: 'Circular cobblestone loop around the central winter garden',
    durationSec: 105,
    goalPercent: 85,
    spawn: { x: 0, z: 12.5, rotY: Math.PI },
    roadZones: [
      // Outer loop perimeter streets (wide & super fun for continuous combos!)
      { x: 0, z: -10.2, w: 28, d: 6.8 },
      { x: 0, z: 10.2, w: 28, d: 6.8 },
      { x: -10.2, z: 0, w: 6.8, d: 27 },
      { x: 10.2, z: 0, w: 6.8, d: 27 },
    ],
    cobbleZones: [
      // Central park square island
      { x: 0, z: 0, w: 13.0, d: 13.0, plowable: false },
    ],
    grassZones: [
      { x: 0, z: 0, w: 9.2, d: 9.2 },
    ],
    laneMarkings: [
      { x: -5, z: -10.2, len: 2.4, horizontal: true },
      { x: 5, z: -10.2, len: 2.4, horizontal: true },
      { x: -5, z: 10.2, len: 2.4, horizontal: true },
      { x: 5, z: 10.2, len: 2.4, horizontal: true },
      { x: -10.2, z: -4.5, len: 2.4, horizontal: false },
      { x: -10.2, z: 4.5, len: 2.4, horizontal: false },
      { x: 10.2, z: -4.5, len: 2.4, horizontal: false },
      { x: 10.2, z: 4.5, len: 2.4, horizontal: false },
    ],
    buildings: [
      // Cozy gazebo/pavilion café in the very center of the square
      { x: 0, z: 0, w: 4.2, h: 3.4, d: 4.2, rotY: 0, variant: 1, hasAwning: true },
      // Framing outer corner townhouses
      { x: -16.8, z: -16.2, w: 5.4, h: 4.6, d: 4.4, rotY: 0, variant: 0, hasAwning: true },
      { x: 16.8, z: -16.2, w: 5.4, h: 4.2, d: 4.4, rotY: 0, variant: 2, hasAwning: true },
      { x: -16.8, z: 16.5, w: 5.2, h: 4.0, d: 4.2, rotY: Math.PI / 2, variant: 1, hasAwning: false },
      { x: 16.8, z: 16.5, w: 5.2, h: 4.4, d: 4.2, rotY: -Math.PI / 2, variant: 0, hasAwning: true },
    ],
    props: [
      { type: 'bench', x: 0, z: 5.0, rotY: 0, radius: 1.0 },
      { type: 'bench', x: 0, z: -5.0, rotY: Math.PI, radius: 1.0 },
      { type: 'bench', x: 5.0, z: 0, rotY: Math.PI / 2, radius: 1.0 },
      { type: 'bench', x: -5.0, z: 0, rotY: -Math.PI / 2, radius: 1.0 },
      { type: 'lamp', x: -5.4, z: -5.4, radius: 0.45 },
      { type: 'lamp', x: 5.4, z: -5.4, radius: 0.45 },
      { type: 'lamp', x: -5.4, z: 5.4, radius: 0.45 },
      { type: 'lamp', x: 5.4, z: 5.4, radius: 0.45 },
      { type: 'tree', x: -3.2, z: -3.2, scale: 0.96, radius: 0.65 },
      { type: 'tree', x: 3.2, z: -3.2, scale: 1.04, radius: 0.7 },
      { type: 'tree', x: -3.2, z: 3.2, scale: 1.02, radius: 0.7 },
      { type: 'tree', x: 3.2, z: 3.2, scale: 0.9, radius: 0.65 },
      { type: 'planter', x: -5.4, z: 2.2, rotY: Math.PI / 2, radius: 0.6 },
      { type: 'planter', x: 5.4, z: -2.2, rotY: Math.PI / 2, radius: 0.6 },
      { type: 'drain', x: -7.1, z: 9.8, rotY: 0, radius: 0 },
      { type: 'drain', x: 7.1, z: -9.8, rotY: 0, radius: 0 },
    ],
    driftPositions: [
      { x: -10.2, z: -10.2 },
      { x: 10.2, z: -10.2 },
      { x: -10.2, z: 10.2 },
      { x: 10.2, z: 10.2 },
      { x: 0, z: -10.2 },
      { x: -10.2, z: 0 },
      { x: 10.2, z: 0 },
    ],
    cocoaPositions: [
      { x: 0, z: -10.6 },
      { x: -10.5, z: -2.0 },
      { x: 10.5, z: 2.5 },
    ],
  },
  {
    name: 'Terracotta Promenade',
    subtitle: 'Wide cobblestone plaza and twin snow-laden avenues',
    durationSec: 110,
    goalPercent: 85,
    spawn: { x: -11.5, z: 0, rotY: Math.PI / 2 },
    roadZones: [
      // Broad central promenade plaza
      { x: 0, z: 0, w: 14.5, d: 14.5 },
      // Four connecting streets
      { x: 0, z: -11.0, w: 7.6, d: 9.5 },
      { x: 0, z: 11.0, w: 7.6, d: 9.5 },
      { x: -11.0, z: 0, w: 9.5, d: 7.6 },
      { x: 11.0, z: 0, w: 9.5, d: 7.6 },
    ],
    cobbleZones: [
      // Central decorative cobblestone carpet inside the promenade (plowable!)
      { x: 0, z: 0, w: 12.6, d: 12.6, plowable: true },
      // Four corner terrace islands
      { x: -11.4, z: -11.4, w: 8.6, d: 8.6, plowable: false },
      { x: 11.4, z: -11.4, w: 8.6, d: 8.6, plowable: false },
      { x: -11.4, z: 11.4, w: 8.6, d: 8.6, plowable: false },
      { x: 11.4, z: 11.4, w: 8.6, d: 8.6, plowable: false },
    ],
    grassZones: [
      { x: -11.2, z: -11.2, w: 5.4, d: 5.4 },
      { x: 11.2, z: 11.2, w: 5.4, d: 5.4 },
    ],
    laneMarkings: [
      { x: 0, z: -11.2, len: 2.4, horizontal: false },
      { x: 0, z: 11.2, len: 2.4, horizontal: false },
      { x: -11.2, z: 0, len: 2.4, horizontal: true },
      { x: 11.2, z: 0, len: 2.4, horizontal: true },
    ],
    buildings: [
      { x: -12.0, z: -12.2, w: 4.8, h: 4.6, d: 4.0, rotY: 0, variant: 0, hasAwning: true },
      { x: 12.0, z: -12.2, w: 4.8, h: 4.0, d: 4.0, rotY: -Math.PI / 2, variant: 2, hasAwning: true },
      { x: -12.0, z: 12.2, w: 4.8, h: 4.2, d: 4.0, rotY: Math.PI / 2, variant: 1, hasAwning: true },
      { x: 12.0, z: 12.2, w: 4.8, h: 4.8, d: 4.0, rotY: Math.PI, variant: 0, hasAwning: false },
    ],
    props: [
      // Central monument planter + twin lanterns in the promenade
      { type: 'lamp', x: -7.5, z: -7.5, radius: 0.45 },
      { type: 'lamp', x: 7.5, z: -7.5, radius: 0.45 },
      { type: 'lamp', x: -7.5, z: 7.5, radius: 0.45 },
      { type: 'lamp', x: 7.5, z: 7.5, radius: 0.45 },
      { type: 'bench', x: -8.6, z: -7.8, rotY: 0, radius: 1.0 },
      { type: 'bench', x: 8.6, z: 7.8, rotY: Math.PI, radius: 1.0 },
      { type: 'tree', x: -8.6, z: -11.6, scale: 1.05, radius: 0.7 },
      { type: 'tree', x: 8.6, z: 11.6, scale: 1.08, radius: 0.7 },
      { type: 'tree', x: 9.2, z: -8.8, scale: 0.92, radius: 0.65 },
      { type: 'tree', x: -9.2, z: 8.8, scale: 0.94, radius: 0.65 },
      { type: 'planter', x: 0, z: 0, rotY: 0, radius: 0.75 },
      { type: 'drain', x: -3.2, z: 9.2, rotY: Math.PI / 2, radius: 0 },
      { type: 'drain', x: 3.2, z: -9.2, rotY: Math.PI / 2, radius: 0 },
    ],
    driftPositions: [
      { x: -3.8, z: -3.8 },
      { x: 3.8, z: -3.8 },
      { x: -3.8, z: 3.8 },
      { x: 3.8, z: 3.8 },
      { x: 0, z: -10.4 },
      { x: 0, z: 10.4 },
      { x: 10.6, z: 0 },
      { x: -7.2, z: 0.8 },
    ],
    cocoaPositions: [
      { x: 0, z: -5.2 },
      { x: 5.2, z: 0 },
      { x: 0, z: 11.8 },
    ],
  },
];

export function getDistrictLayout(districtIndex: number): DistrictLayout {
  const safeIdx = Math.max(1, Math.floor(districtIndex));
  const template = DISTRICT_TEMPLATES[(safeIdx - 1) % DISTRICT_TEMPLATES.length];
  const cycle = Math.floor((safeIdx - 1) / DISTRICT_TEMPLATES.length);

  if (cycle === 0) {
    return {
      ...template,
      index: safeIdx,
    };
  }

  // Endless Cozy Snowfall Districts (District 4+): slightly deeper drifts & fresh naming
  const cycleNames = ['Deep Winter', 'Starlight', 'Fireside', 'Frostberry', 'Pinecone'];
  const prefix = cycleNames[(cycle - 1) % cycleNames.length];
  return {
    ...template,
    index: safeIdx,
    name: `${prefix} ${template.name}`,
    subtitle: `Heavy snowfall round ${safeIdx} · Bonus coin multiplier active`,
    durationSec: Math.max(92, template.durationSec - cycle * 3),
    goalPercent: Math.min(90, template.goalPercent + Math.min(5, cycle * 2)),
  };
}

export function isPointInRect(x: number, z: number, r: RectZone, pad = 0): boolean {
  return (
    x >= r.x - r.w / 2 - pad &&
    x <= r.x + r.w / 2 + pad &&
    z >= r.z - r.d / 2 - pad &&
    z <= r.z + r.d / 2 + pad
  );
}
