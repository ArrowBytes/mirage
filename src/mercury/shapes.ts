/** The forms the mercury droplet can morph into (see src/mercury/shader). Index = shader uniform. */
export const MORPH_SHAPES = ['drop', 'board', 'deck', 'cube', 'wave', 'helix', 'grid', 'slab', 'ring', 'reels', 'twin'] as const
export type MorphShape = (typeof MORPH_SHAPES)[number]
export const morphIndex = (s: MorphShape) => MORPH_SHAPES.indexOf(s)
