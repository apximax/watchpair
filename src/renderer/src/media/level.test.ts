import { describe, expect, it } from 'vitest'
import { litSegments, peakToPercent } from './level'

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

describe('litSegments', () => {
  it('maps percent to lit segments', () => {
    expect(litSegments(0, 28)).toBe(0)
    expect(litSegments(50, 28)).toBe(14)
    expect(litSegments(100, 28)).toBe(28)
  })

  it('clamps and handles invalid input', () => {
    expect(litSegments(150, 28)).toBe(28)
    expect(litSegments(-5, 28)).toBe(0)
    expect(litSegments(Number.NaN, 28)).toBe(0)
    expect(litSegments(50, 0)).toBe(0)
  })
})
