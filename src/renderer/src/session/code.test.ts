import { describe, expect, it } from 'vitest'
import {
  extractSessionCode,
  formatCodeInput,
  formatSessionCode,
  generateSessionCode,
  invalidCodeHint,
  normalizeSessionCode,
  SESSION_CODE_ALPHABET,
} from './code'

describe('SESSION_CODE_ALPHABET', () => {
  it('has no look-alikes and no duplicates', () => {
    expect(SESSION_CODE_ALPHABET).toHaveLength(31)
    expect(SESSION_CODE_ALPHABET).not.toMatch(/[01OIL]/)
    expect(new Set(SESSION_CODE_ALPHABET).size).toBe(SESSION_CODE_ALPHABET.length)
  })
})

describe('generateSessionCode', () => {
  it('returns XXXX-XXXX-XXXX from the alphabet', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateSessionCode()
      expect(code).toMatch(
        new RegExp(`^[${SESSION_CODE_ALPHABET}]{4}(-[${SESSION_CODE_ALPHABET}]{4}){2}$`),
      )
    }
  })

  it('uses the given random source', () => {
    const zeros = (bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => bytes.fill(0)
    expect(generateSessionCode(zeros)).toBe('AAAA-AAAA-AAAA')
  })

  it('redraws biased bytes instead of folding them', () => {
    // 248 = 8 * 31 is the first biased value: it must be skipped, not mapped to 'A'.
    let call = 0
    const source = (bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => {
      call++
      return bytes.fill(call === 1 ? 248 : 1)
    }
    expect(generateSessionCode(source)).toBe('BBBB-BBBB-BBBB')
    expect(call).toBe(2)
  })

  it('does not repeat in practice', () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateSessionCode()))
    expect(codes.size).toBe(500)
  })
})

describe('normalizeSessionCode', () => {
  it('accepts any case, with or without dashes and spaces', () => {
    for (const input of ['K7QM-9XHP-2RTD', 'k7qm9xhp2rtd', ' k7qm 9xhp-2rtd ']) {
      expect(normalizeSessionCode(input)).toBe('K7QM9XHP2RTD')
    }
  })

  it('rejects wrong length and characters outside the alphabet', () => {
    for (const input of [
      '',
      'K7QM-9XHP-2RT',
      'K7QM-9XHP-2RTDX',
      'K7QM-9XHP-2RT0',
      'K7QM-9XHP-2RT!',
    ]) {
      expect(normalizeSessionCode(input)).toBeNull()
    }
  })
})

describe('formatting', () => {
  it('groups by four', () => {
    expect(formatSessionCode('K7QM9XHP2RTD')).toBe('K7QM-9XHP-2RTD')
    expect(formatSessionCode('K7QM9')).toBe('K7QM-9')
    expect(formatSessionCode('')).toBe('')
  })

  it('formats the join field as the user types', () => {
    expect(formatCodeInput('k7qm9')).toBe('K7QM-9')
    expect(formatCodeInput('k7qm-9xhp-2rtd-extra')).toBe('K7QM-9XHP-2RTD')
    expect(formatCodeInput('k0o1il7')).toBe('K7')
  })
})

describe('extractSessionCode', () => {
  it('finds a code inside pasted text', () => {
    expect(extractSessionCode('join me: k7qm-9xhp-2rtd!')).toBe('K7QM9XHP2RTD')
    expect(extractSessionCode('K7QM9XHP2RTD')).toBe('K7QM9XHP2RTD')
  })

  it('ignores text without a code or with a longer run', () => {
    expect(extractSessionCode('hello there')).toBeNull()
    expect(extractSessionCode('K7QM9XHP2RTDA')).toBeNull()
  })
})

describe('invalidCodeHint', () => {
  it('explains what is wrong', () => {
    expect(invalidCodeHint('K7QM-9XHP')).toBe('A code has 12 characters.')
    expect(invalidCodeHint('K7QM-9XHP-2RT0')).toBe('Codes never use 0, O, 1, I or L.')
    expect(invalidCodeHint('K7QM-9XHP-2RT!')).toBe('Codes use only letters and digits.')
    expect(invalidCodeHint('k7qm-9xhp-2rtd')).toBeNull()
  })
})
