import { describe, expect, it } from 'vitest'
import { peakToPercent } from './level'

describe('peakToPercent', () => {
  it('maps silence to 0 % and full scale to 100 %', () => {
    expect(peakToPercent(0)).toBe(0)
    expect(peakToPercent(1)).toBe(100)
  })

  it('is logarithmic: -30 dBFS is half the meter', () => {
    expect(peakToPercent(10 ** (-30 / 20))).toBeCloseTo(50, 5)
  })

  it('clamps below the floor and above full scale', () => {
    expect(peakToPercent(1e-5)).toBe(0) // -100 dBFS
    expect(peakToPercent(1.5)).toBe(100)
  })

  it('treats invalid input as silence', () => {
    expect(peakToPercent(Number.NaN)).toBe(0)
    expect(peakToPercent(-0.5)).toBe(0)
  })
})
