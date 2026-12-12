/** macOS Screen Recording permission as seen by the app; `not-applicable` off macOS. */
export type ScreenPermission =
  'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown' | 'not-applicable'

export interface ScreenPermissionState {
  status: ScreenPermission
  /** False in dev, where macOS grants the permission to the terminal/IDE running the app. */
  packaged: boolean
}

export type PermissionAction = 'open-settings' | 'relaunch'

export interface PermissionAdvice {
  title: string
  text: string[]
  actions: PermissionAction[]
}

const DEV_NOTE =
  'Dev mode: macOS grants this permission to the terminal or IDE that runs `npm run dev`, not to watchpair. Test capture with the signed build (`npm run dist:mac`).'

/**
 * What to tell the user about the Screen Recording permission, or null if nothing is needed.
 * `settingsOpened`: the user already went to System Settings, so a still-denied status is
 * probably macOS caching it until the app restarts.
 */
export function screenPermissionAdvice(
  state: ScreenPermissionState,
  options: { settingsOpened: boolean },
): PermissionAdvice | null {
  const devNote = state.packaged ? [] : [DEV_NOTE]

  switch (state.status) {
    case 'granted':
    case 'not-applicable':
    case 'not-determined': // macOS asks by itself on the first listing.
      return null
    case 'restricted':
      return {
        title: 'Screen recording is blocked',
        text: [
          'A system policy (for example, device management) does not allow screen recording.',
          ...devNote,
        ],
        actions: [],
      }
    case 'denied':
    case 'unknown': {
      const text = [
        'watchpair needs the Screen Recording permission to list and share your screen or windows. Open System Settings → Privacy & Security → Screen & System Audio Recording and turn on watchpair.',
        'The same setting covers system audio; without it the stream has no sound.',
        ...devNote,
      ]
      if (options.settingsOpened) {
        text.push('Already turned it on? macOS applies it after watchpair restarts.')
      }
      return {
        title: 'Allow screen recording',
        text,
        actions: options.settingsOpened ? ['open-settings', 'relaunch'] : ['open-settings'],
      }
    }
  }
}
