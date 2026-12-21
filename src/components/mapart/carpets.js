// The site is carpet-only: the palette is the 16 dyed carpets, one per wool colour set.
// Returns { colourSetId: blockId } for every colour set that has a dyed carpet.
export function getCarpetBlockIds(coloursJSON) {
  const carpetBlockIds = {};
  for (const [colourSetId, colourSet] of Object.entries(coloursJSON)) {
    const carpet = Object.entries(colourSet.blocks).find(
      ([, block]) => block.displayName.endsWith(" Carpet") && !block.displayName.includes("Moss")
    );
    if (carpet !== undefined) {
      carpetBlockIds[colourSetId] = carpet[0];
    }
  }
  return carpetBlockIds;
}
