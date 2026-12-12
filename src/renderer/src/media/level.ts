/** The quietest level the meter shows; anything below reads as 0 %. */
export const METER_FLOOR_DB = -60

/**
 * Maps a peak sample (0..1) to a meter fill in percent on a dBFS scale
 * (METER_FLOOR_DB → 0 %, 0 dBFS → 100 %), so quiet sounds are still visible.
 */
export function peakToPercent(peak: number): number {
  if (!Number.isFinite(peak) || peak <= 0) return 0
  const db = 20 * Math.log10(Math.min(peak, 1))
  const percent = ((db - METER_FLOOR_DB) / -METER_FLOOR_DB) * 100
  return Math.min(100, Math.max(0, percent))
}
