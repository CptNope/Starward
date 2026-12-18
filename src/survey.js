// Roll each mineral once, in the original order. A survey and a new landing
// rebuild this same catalog regardless of pad, lens or graphics settings.
export function mineralCatalog(points, biome, rng) {
  const crystals = biome === 'crystal' || biome === 'ice' ? 5 : 2;
  return points.map(({ x, z }, i) => {
    const commodity = i === 0 ? 'ore' : rng.weighted([['ore', 6], ['crystal', crystals], ['relic', 0.4]]);
    return { x, z, commodity, amount: commodity === 'relic' ? 1 : rng.int(2, 5) };
  });
}

export const filters = {
  all: { label: 'All', color: '#ffdb61' },
  ore: { label: 'Ore', color: '#ffc170' },
  crystal: { label: 'Crystals', color: '#89f8ff' },
  relic: { label: 'Relics', color: '#f3a7ff' },
};

export function upgradeScanner(player) {
  if (!player.surveyLens || player.mineralFilter || !(player.parts >= 4) || !(player.cargo.crystal >= 2)) return false;
  player.cargo.crystal -= 2;
  player.parts -= 4;
  player.mineralFilter = true;
  return true;
}
