// ⚔️ ARMAS E FERRAMENTAS DO JOGO
export const weapons = [
  { name: "Mão", range: 30, damage: 3, speed: 18, style: "hand" },
  { name: "Machado Madeira", range: 42, damage: 12.5, speed: 25, style: "axe" },
  { name: "Picareta Madeira", range: 46, damage: 12.5, speed: 25, style: "pickaxe" },
  { name: "Machado Pedra", range: 45, damage: 17, speed: 24, style: "axe" },
  { name: "Picareta Pedra", range: 50, damage: 17, speed: 24, style: "pickaxe" },
  { name: "Lança", range: 75, damage: 20, speed: 23, style: "spear" },
  { name: "Tocha", range: 40, damage: 5, speed: 21, style: "torch" },
  { name: "Vara de Pesca", range: 90, damage: 0, speed: 800, style: "fishing_rod" },
  { name: "Arco", range: 350, damage: 25, speed: 33, style: "bow" },
  { name: "Lança Pedra", range: 78, damage: 26, speed: 22, style: "spear" },
  { name: "Lança Ouro", range: 82, damage: 31, speed: 18, style: "spear" },
  { name: "Machado Ouro", range: 46, damage: 21, speed: 19, style: "axe" },
  { name: "Picareta Ouro", range: 51, damage: 21, speed: 19, style: "pickaxe" },
  { name: "Faca Ouro", range: 38, damage: 18, speed: 15, style: "knife" },
  { name: "Enxada", range: 40, damage: 4, speed: 22, style: "hoe" },
  { name: "Machado Ferro", range: 46, damage: 26, speed: 23, style: "axe" },
  { name: "Picareta Ferro", range: 52, damage: 26, speed: 23, style: "pickaxe" },
  { name: "Lança Ferro", range: 84, damage: 38, speed: 21, style: "spear" },
  { name: "Martelo de Pedra", range: 48, damage: 2, speed: 24, repairAmount: 45, style: "hammer" },
  { name: "Martelo de Madeira", range: 45, damage: 1.5, speed: 25, repairAmount: 25, style: "hammer" },
  { name: "Martelo de Ferro", range: 52, damage: 4, speed: 23, repairAmount: 115, style: "hammer" },
  { name: "Martelo de Ouro", range: 50, damage: 3, speed: 18, repairAmount: 75, style: "hammer" },
  { name: "Machado Diamante", range: 48, damage: 34, speed: 21, style: "axe" },
  { name: "Picareta Diamante", range: 54, damage: 34, speed: 21, style: "pickaxe" },
  { name: "Lança Diamante", range: 88, damage: 48, speed: 20, style: "spear" },
  { name: "Martelo Diamante", range: 54, damage: 5, speed: 21, repairAmount: 160, style: "hammer" },
  { name: "Faca Diamante", range: 40, damage: 24, speed: 17, style: "knife" }
];

export function getWeaponIndexFromKey(key) {
  if (!key || key === "hand") return 0;
  const map = {
    "axe_wood": 1, "pickaxe_wood": 2, "axe_stone": 3, "pickaxe_stone": 4,
    "spear": 5, "torch": 6, "bow": 8, "spear_stone": 9, "spear_gold": 10,
    "axe_gold": 11, "pickaxe_gold": 12, "knife_gold": 13, "fishing_rod": 7,
    "hoe_wood": 14, "axe_iron": 15, "pickaxe_iron": 16, "spear_iron": 17,
    "repair_hammer": 18, "repair_hammer_wood": 19,
    "repair_hammer_iron": 20, "repair_hammer_gold": 21,
    "axe_diamond": 22, "pickaxe_diamond": 23, "spear_diamond": 24,
    "repair_hammer_diamond": 25, "knife_diamond": 26,
  };
  return map[key] || 0;
}