const INSTANCE_FLAG = '--instance='
const INSTANCE_ID = /^[a-z0-9-]{1,16}$/

/**
 * Reads the instance id from `--instance=<id>` (first occurrence).
 * The id becomes part of a folder name, so only `[a-z0-9-]{1,16}` is accepted; anything else is null.
 */
export function parseInstanceId(argv: readonly string[]): string | null {
  const arg = argv.find((a) => a.startsWith(INSTANCE_FLAG))
  if (arg === undefined) return null
  const id = arg.slice(INSTANCE_FLAG.length)
  return INSTANCE_ID.test(id) ? id : null
}
