// ⚔️ ARMAS E FERRAMENTAS DO JOGO
export const weapons = [
  { name: "Mão", range: 30, damage: 3, speed: 18, style: "hand" },
  { name: "Machado Madeira", range: 42, damage: 12.5, speed: 27, style: "axe" },
  { name: "Picareta Madeira", range: 46, damage: 12.5, speed: 27, style: "pickaxe" },
  { name: "Machado Pedra", range: 45, damage: 16.7, speed: 25, style: "axe" },
  { name: "Picareta Pedra", range: 50, damage: 16.7, speed: 25, style: "pickaxe" },
  { name: "Lança", range: 75, damage: 20, speed: 24, style: "spear" },
  { name: "Tocha", range: 40, damage: 5, speed: 21, style: "torch" },
  { name: "Vara de Pesca", range: 90, damage: 0, speed: 800, style: "fishing_rod" },
  { name: "Arco", range: 350, damage: 25, speed: 33, style: "bow" },
  { name: "Lança Pedra", range: 78, damage: 26, speed: 22, style: "spear" },
  { name: "Lança Ouro", range: 80, damage: 31, speed: 21, style: "spear" },
  { name: "Machado Ouro", range: 45, damage: 20, speed: 22, style: "axe" },
  { name: "Picareta Ouro", range: 52, damage: 20, speed: 22, style: "pickaxe" },
  { name: "Faca Ouro", range: 35, damage: 15, speed: 16, style: "knife" },
  { name: "Enxada", range: 40, damage: 4, speed: 22, style: "hoe" },
  { name: "Machado Ferro", range: 45, damage: 24, speed: 23, style: "axe" },
  { name: "Picareta Ferro", range: 51, damage: 24, speed: 23, style: "pickaxe" },
  { name: "Lança Ferro", range: 82, damage: 36, speed: 21, style: "spear" }
];

export function getWeaponIndexFromKey(key) {
  if (!key || key === "hand") return 0;
  const map = {
    "axe_wood": 1, "pickaxe_wood": 2, "axe_stone": 3, "pickaxe_stone": 4,
    "spear": 5, "torch": 6, "bow": 8, "spear_stone": 9, "spear_gold": 10,
    "axe_gold": 11, "pickaxe_gold": 12, "knife_gold": 13, "fishing_rod": 7,
    "hoe_wood": 14, "axe_iron": 15, "pickaxe_iron": 16, "spear_iron": 17,
  };
  return map[key] || 0;
}