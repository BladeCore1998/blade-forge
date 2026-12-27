import { expect } from 'vitest'
import { loadMaterial, prepareMaterials } from './lib/materials'

const origin = process.env.RESOURCE_ORIGIN
if (origin && /[\\/](vocabulary|word-sentences|word-pictures)\.test\.ts$/.test(expect.getState().testPath ?? '')) {
  await Promise.all([
    prepareMaterials('vocabulary', origin), loadMaterial('word-audio', origin),
    loadMaterial('word-audio-packs', origin), loadMaterial('word-sentence-cues', origin),
  ])
}
