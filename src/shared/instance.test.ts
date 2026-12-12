import { describe, expect, it } from 'vitest'
import { parseInstanceId } from './instance'

describe('parseInstanceId', () => {
  it('returns null when the flag is absent', () => {
    expect(parseInstanceId(['electron', '.'])).toBeNull()
  })

  it.each(['a', 'b', 'peer-2', 'x'.repeat(16)])('accepts %s', (id) => {
    expect(parseInstanceId(['electron', '.', `--instance=${id}`])).toBe(id)
  })

  it.each(['', '../x', 'A', 'a b', 'a/b', 'x'.repeat(17)])('rejects %j', (id) => {
    expect(parseInstanceId([`--instance=${id}`])).toBeNull()
  })

  it('uses the first occurrence', () => {
    expect(parseInstanceId(['--instance=a', '--instance=b'])).toBe('a')
  })
})
