/**
 * Session codes: 12 characters from an alphabet without look-alikes (no 0/O, 1/I/L), shown as
 * XXXX-XXXX-XXXX. The code is also the room password (see ARCHITECTURE.md), so it comes from a
 * CSPRNG: 31^12 ≈ 2^59 codes.
 */
export const SESSION_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const SESSION_CODE_LENGTH = 12
const GROUP = 4

/** Largest byte value that keeps `byte % alphabet` unbiased; bytes at or above it are redrawn. */
const UNBIASED_LIMIT = 256 - (256 % SESSION_CODE_ALPHABET.length)

type RandomBytes = (bytes: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>

const defaultRandom: RandomBytes = (bytes) => crypto.getRandomValues(bytes)

/** A new code, formatted as XXXX-XXXX-XXXX. */
export function generateSessionCode(randomBytes: RandomBytes = defaultRandom): string {
  let raw = ''
  while (raw.length < SESSION_CODE_LENGTH) {
    for (const byte of randomBytes(new Uint8Array(SESSION_CODE_LENGTH))) {
      if (byte >= UNBIASED_LIMIT) continue
      raw += SESSION_CODE_ALPHABET[byte % SESSION_CODE_ALPHABET.length]
      if (raw.length === SESSION_CODE_LENGTH) break
    }
  }
  return formatSessionCode(raw)
}

/** Upper-cases and drops spaces and dashes. */
function compact(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '')
}

const isCodeChar = (c: string): boolean => SESSION_CODE_ALPHABET.includes(c)

/** The canonical 12 characters (no dashes), or null if the input is not a valid code. */
export function normalizeSessionCode(input: string): string | null {
  const raw = compact(input)
  return raw.length === SESSION_CODE_LENGTH && [...raw].every(isCodeChar) ? raw : null
}

/** XXXX-XXXX-XXXX for a (possibly partial) run of code characters. */
export function formatSessionCode(raw: string): string {
  return (raw.match(new RegExp(`.{1,${GROUP}}`, 'g')) ?? []).join('-')
}

/**
 * Live formatting for the join field: upper-case, keeps only alphabet characters (so look-alikes
 * can't be typed by mistake), inserts dashes, stops at 12 characters.
 */
export function formatCodeInput(input: string): string {
  const raw = [...compact(input)].filter(isCodeChar).join('').slice(0, SESSION_CODE_LENGTH)
  return formatSessionCode(raw)
}

/** Finds a code in pasted text, e.g. "join me: k7qm-9xhp-2rtd!". Null if there is none. */
export function extractSessionCode(text: string): string | null {
  const chars = `[${SESSION_CODE_ALPHABET}]`
  const pattern = new RegExp(`(?<![A-Z0-9])${chars}{4}-?${chars}{4}-?${chars}{4}(?![A-Z0-9])`)
  const match = text.toUpperCase().match(pattern)
  return match ? normalizeSessionCode(match[0]) : null
}

/** Why a code is invalid: look-alike characters, other characters, or the wrong length. */
export type CodeProblem = 'ambiguous' | 'charset' | 'length'

/** Why the input is not (yet) a valid code, for an inline hint; null when it is valid. */
export function invalidCodeHint(input: string): CodeProblem | null {
  const raw = compact(input)
  if (/[01OIL]/.test(raw)) return 'ambiguous'
  if ([...raw].some((c) => !isCodeChar(c))) return 'charset'
  if (raw.length !== SESSION_CODE_LENGTH) return 'length'
  return null
}
