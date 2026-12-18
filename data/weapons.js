// ⚔️ ARMAS E FERRAMENTAS DO JOGO
export const weapons = [
  { name: "Mão", range: 30, damage: 1.5, speed: 16, style: "hand", tier: 0 },
  { name: "Machado Madeira", range: 42, damage: 12.5, speed: 25, style: "axe", tier: 1 },
  { name: "Picareta Madeira", range: 46, damage: 12.5, speed: 25, style: "pickaxe", tier: 1 },
  { name: "Machado Pedra", range: 45, damage: 17, speed: 24, style: "axe", tier: 2 },
  { name: "Picareta Pedra", range: 50, damage: 17, speed: 24, style: "pickaxe", tier: 2 },
  { name: "Lança", range: 75, damage: 20, speed: 23, style: "spear", tier: 1 },
  { name: "Tocha", range: 40, damage: 5, speed: 21, style: "torch", tier: 1 },
  { name: "Vara de Pesca", range: 90, damage: 0, speed: 800, style: "fishing_rod", tier: 1 },
  { name: "Arco", range: 350, damage: 25, speed: 33, style: "bow", tier: 1 },
  { name: "Lança Pedra", range: 78, damage: 26, speed: 22, style: "spear", tier: 2 },
  { name: "Lança Ouro", range: 82, damage: 31, speed: 18, style: "spear", tier: 3 },
  { name: "Machado Ouro", range: 46, damage: 21, speed: 19, style: "axe", tier: 3 },
  { name: "Picareta Ouro", range: 51, damage: 21, speed: 19, style: "pickaxe", tier: 3 },
  { name: "Faca Ouro", range: 38, damage: 18, speed: 15, style: "knife", tier: 3 },
  { name: "Enxada", range: 40, damage: 4, speed: 22, style: "hoe", tier: 1 },
  { name: "Machado Ferro", range: 46, damage: 26, speed: 23, style: "axe", tier: 4 },
  { name: "Picareta Ferro", range: 52, damage: 26, speed: 23, style: "pickaxe", tier: 4 },
  { name: "Lança Ferro", range: 84, damage: 38, speed: 21, style: "spear", tier: 4 },
  { name: "Martelo de Pedra", range: 48, damage: 2, speed: 24, repairAmount: 45, style: "hammer", tier: 2 },
  { name: "Martelo de Madeira", range: 45, damage: 1.5, speed: 25, repairAmount: 25, style: "hammer", tier: 1 },
  { name: "Martelo de Ferro", range: 52, damage: 4, speed: 23, repairAmount: 115, style: "hammer", tier: 4 },
  { name: "Martelo de Ouro", range: 50, damage: 3, speed: 18, repairAmount: 75, style: "hammer", tier: 3 },
  { name: "Machado Diamante", range: 48, damage: 34, speed: 21, style: "axe", tier: 5 },
  { name: "Picareta Diamante", range: 54, damage: 34, speed: 21, style: "pickaxe", tier: 5 },
  { name: "Lança Diamante", range: 88, damage: 48, speed: 20, style: "spear", tier: 5 },
  { name: "Martelo Diamante", range: 54, damage: 5, speed: 21, repairAmount: 160, style: "hammer", tier: 5 },
  { name: "Faca Diamante", range: 40, damage: 24, speed: 17, style: "knife", tier: 5 }
];

const WEAPON_KEY_MAP = {
  axe_wood: 1, pickaxe_wood: 2, axe_stone: 3, pickaxe_stone: 4,
  spear: 5, torch: 6, bow: 8, spear_stone: 9, spear_gold: 10,
  axe_gold: 11, pickaxe_gold: 12, knife_gold: 13, fishing_rod: 7,
  hoe_wood: 14, axe_iron: 15, pickaxe_iron: 16, spear_iron: 17,
  repair_hammer: 18, repair_hammer_wood: 19,
  repair_hammer_iron: 20, repair_hammer_gold: 21,
  axe_diamond: 22, pickaxe_diamond: 23, spear_diamond: 24,
  repair_hammer_diamond: 25, knife_diamond: 26,
};

export function getWeaponIndexFromKey(key) {
  return (key && WEAPON_KEY_MAP[key]) || 0;
}