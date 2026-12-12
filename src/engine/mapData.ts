import type { FacilityMap, Rect, Vec2 } from '../types/game';

const WALL_T = 32;

const walls: Rect[] = [
  // Outer facility perimeter
  { x: 0, y: 0, w: 2200, h: WALL_T },
  { x: 0, y: 1500 - WALL_T, w: 2200, h: WALL_T },
  { x: 0, y: 0, w: WALL_T, h: 1500 },
  { x: 2200 - WALL_T, y: 0, w: WALL_T, h: 1500 },

  // Left Wing Divider (between Server Vault & Bio-Lab corridor)
  { x: 32, y: 620, w: 680, h: WALL_T },
  { x: 32, y: 820, w: 680, h: WALL_T },

  // Server Vault East Wall (doorway y: 260..420)
  { x: 680, y: 32, w: WALL_T, h: 228 },
  { x: 680, y: 420, w: WALL_T, h: 200 },
  // Server Vault Racks (obstacles for stealth shadows)
  { x: 185, y: 170, w: 84, h: 170 },
  { x: 420, y: 170, w: 84, h: 170 },

  // Bio-Lab East Wall (doorway y: 1060..1220)
  { x: 680, y: 852, w: WALL_T, h: 208 },
  { x: 680, y: 1220, w: WALL_T, h: 248 },
  // Bio-Lab Center Containment Table
  { x: 270, y: 1090, w: 170, h: 86 },

  // Right Wing Divider
  { x: 1488, y: 620, w: 680, h: WALL_T },
  { x: 1488, y: 820, w: 680, h: WALL_T },

  // Security Control West Wall (doorway y: 260..420)
  { x: 1488, y: 32, w: WALL_T, h: 228 },
  { x: 1488, y: 420, w: WALL_T, h: 200 },
  // Security Desk
  { x: 1765, y: 230, w: 150, h: 78 },

  // Helipad Hangar West Wall (doorway y: 1060..1220)
  { x: 1488, y: 852, w: WALL_T, h: 208 },
  { x: 1488, y: 1220, w: WALL_T, h: 248 },
  // Hangar Crates
  { x: 1830, y: 1000, w: 84, h: 84 },
  { x: 1830, y: 1225, w: 84, h: 84 },

  // Briefing Hub (Center Spawn) Walls
  // North wall doorway x: 1020..1180
  { x: 808, y: 348, w: 212, h: WALL_T },
  { x: 1180, y: 348, w: 212, h: WALL_T },
  // South wall doorway x: 1020..1180
  { x: 808, y: 860, w: 212, h: WALL_T },
  { x: 1180, y: 860, w: 212, h: WALL_T },
  // West wall doorway y: 540..700
  { x: 808, y: 380, w: WALL_T, h: 160 },
  { x: 808, y: 700, w: WALL_T, h: 160 },
  // East wall doorway y: 540..700
  { x: 1360, y: 380, w: WALL_T, h: 160 },
  { x: 1360, y: 700, w: WALL_T, h: 160 },
  // Holographic Briefing Table
  { x: 1035, y: 575, w: 130, h: 90 },

  // Power Core (South-Center) Walls
  // North wall doorway x: 1020..1180
  { x: 840, y: 1020, w: 180, h: WALL_T },
  { x: 1180, y: 1020, w: 180, h: WALL_T },
  { x: 840, y: 1052, w: WALL_T, h: 416 },
  { x: 1328, y: 1052, w: WALL_T, h: 416 },
  // Reactor Pillar
  { x: 1050, y: 1235, w: 100, h: 96 }
];

export const FACILITY_MAP: FacilityMap = {
  width: 2200,
  height: 1500,
  spawnPoint: { x: 1100, y: 620 },
  emergencyConsole: { x: 1100, y: 545 },
  cctvTerminal: { x: 1840, y: 185 },
  walls,
  rooms: [
    {
      id: 'briefing_hub',
      name: 'Briefing Hub',
      bounds: { x: 840, y: 380, w: 520, h: 480 },
      accentColor: '#F5A623'
    },
    {
      id: 'server_vault',
      name: 'Server Vault',
      bounds: { x: 32, y: 32, w: 648, h: 588 },
      accentColor: '#2EC4B6'
    },
    {
      id: 'security_control',
      name: 'Security Control',
      bounds: { x: 1520, y: 32, w: 648, h: 588 },
      accentColor: '#3B82F6'
    },
    {
      id: 'bio_lab',
      name: 'Bio-Lab',
      bounds: { x: 32, y: 852, w: 648, h: 616 },
      accentColor: '#10B981'
    },
    {
      id: 'power_core',
      name: 'Power Core',
      bounds: { x: 872, y: 1052, w: 456, h: 416 },
      accentColor: '#F97316'
    },
    {
      id: 'helipad_hangar',
      name: 'Helipad Hangar',
      bounds: { x: 1520, y: 852, w: 648, h: 616 },
      accentColor: '#E63946'
    }
  ],
  tasks: [
    {
      id: 'task_vault_decrypt',
      roomId: 'server_vault',
      title: 'Server Decryption',
      type: 'server_decrypt',
      pos: { x: 120, y: 130 }
    },
    {
      id: 'task_vault_cipher',
      roomId: 'server_vault',
      title: 'Cipher Frequency Match',
      type: 'cipher_wave',
      pos: { x: 565, y: 495 }
    },
    {
      id: 'task_biolab_laser',
      roomId: 'bio_lab',
      title: 'Laser Grid Bypass',
      type: 'laser_grid',
      pos: { x: 145, y: 1350 }
    },
    {
      id: 'task_biolab_cryo',
      roomId: 'bio_lab',
      title: 'Cryo Coolant Purge',
      type: 'cryo_purge',
      pos: { x: 545, y: 960 }
    },
    {
      id: 'task_power_reroute',
      roomId: 'power_core',
      title: 'Grid Frequency Sync',
      type: 'cipher_wave',
      pos: { x: 1100, y: 1140 }
    },
    {
      id: 'task_hangar_keycard',
      roomId: 'helipad_hangar',
      title: 'Keycard Calibration',
      type: 'keycard_swipe',
      pos: { x: 2040, y: 970 }
    },
    {
      id: 'task_security_decrypt',
      roomId: 'security_control',
      title: 'Firewall Override',
      type: 'server_decrypt',
      pos: { x: 2040, y: 500 }
    }
  ],
  vents: [
    {
      id: 'vent_vault',
      roomId: 'server_vault',
      pos: { x: 125, y: 515 },
      linkedTo: ['vent_biolab', 'vent_security']
    },
    {
      id: 'vent_biolab',
      roomId: 'bio_lab',
      pos: { x: 135, y: 960 },
      linkedTo: ['vent_vault', 'vent_hangar']
    },
    {
      id: 'vent_security',
      roomId: 'security_control',
      pos: { x: 2040, y: 130 },
      linkedTo: ['vent_vault', 'vent_hangar']
    },
    {
      id: 'vent_hangar',
      roomId: 'helipad_hangar',
      pos: { x: 2040, y: 1360 },
      linkedTo: ['vent_biolab', 'vent_security']
    }
  ],
  cameras: [
    {
      id: 'cam_vault_hall',
      label: 'CAM-01 // NW HALL',
      roomId: 'corridor',
      pos: { x: 750, y: 80 },
      angleRad: Math.PI * 0.65,
      fovRad: Math.PI * 0.38,
      range: 340
    },
    {
      id: 'cam_east_hall',
      label: 'CAM-02 // NE SECURITY',
      roomId: 'corridor',
      pos: { x: 1450, y: 80 },
      angleRad: Math.PI * 0.35,
      fovRad: Math.PI * 0.38,
      range: 340
    },
    {
      id: 'cam_sw_hall',
      label: 'CAM-03 // SW BIO WING',
      roomId: 'corridor',
      pos: { x: 750, y: 900 },
      angleRad: Math.PI * 0.45,
      fovRad: Math.PI * 0.4,
      range: 340
    },
    {
      id: 'cam_se_hall',
      label: 'CAM-04 // SE HANGAR',
      roomId: 'corridor',
      pos: { x: 1450, y: 900 },
      angleRad: Math.PI * 0.55,
      fovRad: Math.PI * 0.4,
      range: 340
    }
  ],
  waypoints: [
    { id: 'wp_hub_n', pos: { x: 1100, y: 455 }, neighbors: ['wp_hub_w', 'wp_hub_e', 'wp_hall_n'], roomId: 'briefing_hub' },
    { id: 'wp_hub_s', pos: { x: 1100, y: 765 }, neighbors: ['wp_hub_w', 'wp_hub_e', 'wp_hall_s'], roomId: 'briefing_hub' },
    { id: 'wp_hub_w', pos: { x: 930, y: 620 }, neighbors: ['wp_hub_n', 'wp_hub_s', 'wp_cor_w'], roomId: 'briefing_hub' },
    { id: 'wp_hub_e', pos: { x: 1270, y: 620 }, neighbors: ['wp_hub_n', 'wp_hub_s', 'wp_cor_e'], roomId: 'briefing_hub' },

    { id: 'wp_hall_n', pos: { x: 1100, y: 200 }, neighbors: ['wp_hub_n', 'wp_cor_nw', 'wp_cor_ne'], roomId: 'corridor' },
    { id: 'wp_cor_nw', pos: { x: 760, y: 200 }, neighbors: ['wp_hall_n', 'wp_cor_w', 'wp_vault_door'], roomId: 'corridor' },
    { id: 'wp_cor_ne', pos: { x: 1440, y: 200 }, neighbors: ['wp_hall_n', 'wp_cor_e', 'wp_sec_door'], roomId: 'corridor' },

    { id: 'wp_cor_w', pos: { x: 760, y: 620 }, neighbors: ['wp_hub_w', 'wp_cor_nw', 'wp_vault_door', 'wp_cor_sw'], roomId: 'corridor' },
    { id: 'wp_cor_e', pos: { x: 1440, y: 620 }, neighbors: ['wp_hub_e', 'wp_cor_ne', 'wp_sec_door', 'wp_cor_se'], roomId: 'corridor' },

    { id: 'wp_hall_s', pos: { x: 1100, y: 950 }, neighbors: ['wp_hub_s', 'wp_cor_sw', 'wp_cor_se', 'wp_power_door'], roomId: 'corridor' },
    { id: 'wp_cor_sw', pos: { x: 760, y: 960 }, neighbors: ['wp_cor_w', 'wp_hall_s', 'wp_bio_door'], roomId: 'corridor' },
    { id: 'wp_cor_se', pos: { x: 1440, y: 960 }, neighbors: ['wp_cor_e', 'wp_hall_s', 'wp_hangar_door'], roomId: 'corridor' },

    { id: 'wp_vault_door', pos: { x: 640, y: 340 }, neighbors: ['wp_cor_nw', 'wp_cor_w', 'wp_vault_in'], roomId: 'server_vault' },
    { id: 'wp_vault_in', pos: { x: 350, y: 460 }, neighbors: ['wp_vault_door', 'wp_vault_top'], roomId: 'server_vault' },
    { id: 'wp_vault_top', pos: { x: 130, y: 140 }, neighbors: ['wp_vault_in'], roomId: 'server_vault' },

    { id: 'wp_sec_door', pos: { x: 1560, y: 340 }, neighbors: ['wp_cor_ne', 'wp_cor_e', 'wp_sec_in'], roomId: 'security_control' },
    { id: 'wp_sec_in', pos: { x: 1840, y: 430 }, neighbors: ['wp_sec_door'], roomId: 'security_control' },

    { id: 'wp_bio_door', pos: { x: 640, y: 1140 }, neighbors: ['wp_cor_sw', 'wp_bio_in'], roomId: 'bio_lab' },
    { id: 'wp_bio_in', pos: { x: 360, y: 980 }, neighbors: ['wp_bio_door', 'wp_bio_low'], roomId: 'bio_lab' },
    { id: 'wp_bio_low', pos: { x: 160, y: 1320 }, neighbors: ['wp_bio_in'], roomId: 'bio_lab' },

    { id: 'wp_power_door', pos: { x: 1100, y: 1140 }, neighbors: ['wp_hall_s', 'wp_power_l', 'wp_power_r'], roomId: 'power_core' },
    { id: 'wp_power_l', pos: { x: 960, y: 1290 }, neighbors: ['wp_power_door'], roomId: 'power_core' },
    { id: 'wp_power_r', pos: { x: 1240, y: 1290 }, neighbors: ['wp_power_door'], roomId: 'power_core' },

    { id: 'wp_hangar_door', pos: { x: 1560, y: 1140 }, neighbors: ['wp_cor_se', 'wp_hangar_in'], roomId: 'helipad_hangar' },
    { id: 'wp_hangar_in', pos: { x: 1960, y: 1140 }, neighbors: ['wp_hangar_door'], roomId: 'helipad_hangar' }
  ]
};

export function findRoomAt(pos: Vec2, map: FacilityMap): string {
  for (const room of map.rooms) {
    const b = room.bounds;
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      return room.id;
    }
  }
  return 'corridor';
}

export function getRoomDisplayName(roomId: string, map: FacilityMap): string {
  const found = map.rooms.find((r) => r.id === roomId);
  return found ? found.name : 'Facility Corridor';
}
