// Everything that can carry affixes: jewelry and charms, then all weapons and armor.

export const AFFIX_BASES = [
  ...D2.trinkets,
  ...D2.bases.map((b) => ({ ...b, rare: true, craft: true })),
].map((b) => ({ ...b, sockets: b.sockets[2] }));
