import { describe, it, expect } from 'vitest'
import { previewRotationToServer } from '@/middleware/AgpaHelper'

describe('previewRotationToServer', () => {
  it('ne tourne pas sans rotation', () => {
    expect(previewRotationToServer(0)).toBe(0)
    expect(previewRotationToServer(360)).toBe(0)
    expect(previewRotationToServer(-720)).toBe(0)
  })

  it('convertit le sens horaire (CSS) en sens anti-horaire (Jimp)', () => {
    expect(previewRotationToServer(90)).toBe(270)
    expect(previewRotationToServer(180)).toBe(180)
    expect(previewRotationToServer(270)).toBe(90)
  })

  it('gère les angles négatifs et cumulés', () => {
    expect(previewRotationToServer(-90)).toBe(90)
    expect(previewRotationToServer(450)).toBe(270)
    expect(previewRotationToServer(-450)).toBe(90)
  })
})
