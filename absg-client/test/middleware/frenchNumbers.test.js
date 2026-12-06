import { describe, it, expect } from 'vitest'
import { numberToFrenchWords } from '@/middleware/frenchNumbers'

describe('numberToFrenchWords', () => {
  it('écrit les petits nombres en lettres', () => {
    expect(numberToFrenchWords(1)).toBe('un')
    expect(numberToFrenchWords(17)).toBe('dix-sept')
    expect(numberToFrenchWords(20)).toBe('vingt')
    expect(numberToFrenchWords(21)).toBe('vingt et un')
    expect(numberToFrenchWords(22)).toBe('vingt-deux')
    expect(numberToFrenchWords(71)).toBe('soixante et onze')
    expect(numberToFrenchWords(77)).toBe('soixante-dix-sept')
    expect(numberToFrenchWords(80)).toBe('quatre-vingts')
    expect(numberToFrenchWords(81)).toBe('quatre-vingt-un')
    expect(numberToFrenchWords(91)).toBe('quatre-vingt-onze')
    expect(numberToFrenchWords(99)).toBe('quatre-vingt-dix-neuf')
  })

  it('accorde au féminin et met une majuscule', () => {
    expect(numberToFrenchWords(21, { feminine: true, capitalize: true })).toBe('Vingt et une')
    expect(numberToFrenchWords(1, { feminine: true })).toBe('une')
    expect(numberToFrenchWords(11, { feminine: true })).toBe('onze')
  })

  it('garde les chiffres au-delà de 99', () => {
    expect(numberToFrenchWords(100)).toBe('100')
    expect(numberToFrenchWords(2.5)).toBe('2.5')
  })
})
