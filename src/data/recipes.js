// 📜 RECEITAS DE CRAFT E LIMITES DE ITENS

export const LIMITES = {
  recursos: 50,
  ferramentas: 1,
  flechas: 30,
  penas: 100
};

export const recipes = {
  axe_wood: { name: "Machado de Madeira", wood: 3, sticks: 2, weaponIndex: 1 },
  pickaxe_wood: { name: "Picareta de Madeira", wood: 3, sticks: 3, weaponIndex: 2 },
  axe_stone: { name: "Machado de Pedra", wood: 3, stone: 3, sticks: 2, weaponIndex: 3 },
  pickaxe_stone: { name: "Picareta de Pedra", wood: 3, stone: 4, sticks: 3, weaponIndex: 4 },
  axe_iron: { name: "Machado de Ferro", wood: 3, iron: 3, sticks: 2, weaponIndex: 15 },
  pickaxe_iron: { name: "Picareta de Ferro", wood: 3, iron: 4, sticks: 3, weaponIndex: 16 },
  spear_iron: { name: "Lança de Ferro", wood: 4, iron: 3, sticks: 2, weaponIndex: 17 },
  campfire: { name: "Fogueira", wood: 3, sticks: 6, isPlaceable: true },
  campfire_coal: { name: "Fogueira de Carvão", coal: 3, stone: 3, wood: 3, isPlaceable: true },
  wall_wood: { name: "Cercas de Madeira (x3)", wood: 4, sticks: 3, yield: 3, isPlaceable: true },
  gate_wood: { name: "Portão de Madeira", wood: 4, sticks: 4, isPlaceable: true },
  base_marker: { name: "Localizador de Terreno", wood: 4, stone: 3, isPlaceable: true },
  cabin: { name: "Cabana de Abrigo", wood: 12, sticks: 6, feather: 6, isPlaceable: true },
  bed: { name: "Cama de Madeira", wood: 6, feather: 8, isPlaceable: true },
  chest: { name: "Baú de Madeira", wood: 8, sticks: 4, isPlaceable: true },
  spear: { name: "Lança", wood: 4, sticks: 2, weaponIndex: 5 },
  torch: { name: "Tocha", coal: 2, wood: 1, sticks: 1, weaponIndex: 6 },
  fishing_rod: { name: "Vara de Pesca", wood: 5, sticks: 1, weaponIndex: 7 },
  wood_convert: { name: "Refinar Madeira", wood: 0, sticks: 2, yield: 1 },
  bow: { name: "Arco", wood: 5, sticks: 4, weaponIndex: 8 },
  arrow: { name: "Flechas (x3)", sticks: 1, feather: 2, yield: 3, isAmmo: true },
  spear_stone: { name: "Lança de Pedra", wood: 4, stone: 3, sticks: 2, weaponIndex: 9 },
  spear_gold: { name: "Lança de Ouro", wood: 4, gold: 3, sticks: 2, weaponIndex: 10 },
  axe_gold: { name: "Machado de Ouro", wood: 3, gold: 3, sticks: 2, weaponIndex: 11 },
  pickaxe_gold: { name: "Picareta de Ouro", wood: 3, gold: 4, sticks: 3, weaponIndex: 12 },
  knife_gold: { name: "Faca de Ouro", wood: 2, gold: 3, sticks: 1, weaponIndex: 13 },
  hoe_wood: { name: "Enxada", wood: 4, sticks: 3, weaponIndex: 14 },
  repair_hammer_wood: { name: "Martelo de Madeira", wood: 4, sticks: 3, weaponIndex: 19 },
  repair_hammer: { name: "Martelo de Pedra", wood: 3, stone: 3, sticks: 2, weaponIndex: 18 },
  repair_hammer_iron: { name: "Martelo de Ferro", wood: 3, iron: 3, sticks: 2, weaponIndex: 20 },
  repair_hammer_gold: { name: "Martelo de Ouro", wood: 3, gold: 3, sticks: 2, weaponIndex: 21 },
  axe_diamond: { name: "Machado de Diamante", wood: 3, diamond: 3, sticks: 2, weaponIndex: 22 },
  pickaxe_diamond: { name: "Picareta de Diamante", wood: 3, diamond: 4, sticks: 3, weaponIndex: 23 },
  spear_diamond: { name: "Lança de Diamante", wood: 4, diamond: 3, sticks: 2, weaponIndex: 24 },
  repair_hammer_diamond: { name: "Martelo de Diamante", wood: 3, diamond: 3, sticks: 2, weaponIndex: 25 },
  knife_diamond: { name: "Faca de Diamante", wood: 2, diamond: 3, sticks: 1, weaponIndex: 26 },
  winter_coat: { name: "Casaco de Onça", jaguar_pelt: 3, feather: 8, sticks: 2, isWearable: true }
};

const FERRAMENTAS_UNICAS = new Set([
  "axe_wood", "pickaxe_wood", "axe_stone", "pickaxe_stone", "spear",
  "torch", "fishing_rod", "bow", "spear_stone", "spear_gold",
  "axe_gold", "pickaxe_gold", "knife_gold", "hoe_wood", "axe_iron",
  "pickaxe_iron", "spear_iron", "repair_hammer", "repair_hammer_wood",
  "repair_hammer_iron", "repair_hammer_gold", "axe_diamond", "pickaxe_diamond",
  "spear_diamond", "repair_hammer_diamond", "knife_diamond", "winter_coat"
]);

export function getLimiteItem(id) {
  if (FERRAMENTAS_UNICAS.has(id)) return 1;
  if (id === "arrow") return 30;
  if (id === "feather") return LIMITES.penas;
  if (id === "campfire" || id === "campfire_coal") return 5;
  if (id === "wall_wood") return 20;
  if (id === "gate_wood") return 10;
  if (id === "base_marker") return 5;
  if (id === "cabin" || id === "bed" || id === "chest") return 3;
  return 50;
}