/** macOS Screen Recording permission as seen by the app; `not-applicable` off macOS. */
export type ScreenPermission =
  'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown' | 'not-applicable'

export interface ScreenPermissionState {
  status: ScreenPermission
  /** False in dev, where macOS grants the permission to the terminal/IDE running the app. */
  packaged: boolean
}

export type PermissionAction = 'open-settings' | 'relaunch'

/**
 * Locale keys of the permission texts (the renderer translates them; see i18n/locales).
 * Kept as a union here so `shared` does not depend on the renderer.
 */
export type PermissionTextKey =
  | 'permission.restricted.title'
  | 'permission.restricted.policy'
  | 'permission.denied.title'
  | 'permission.denied.needed'
  | 'permission.denied.audio'
  | 'permission.denied.restart'
  | 'permission.devNote'

export interface PermissionAdvice {
  title: PermissionTextKey
  text: PermissionTextKey[]
  actions: PermissionAction[]
}

/**
 * What to tell the user about the Screen Recording permission, or null if nothing is needed.
 * `settingsOpened`: the user already went to System Settings, so a still-denied status is
 * probably macOS caching it until the app restarts.
 */
export function screenPermissionAdvice(
  state: ScreenPermissionState,
  options: { settingsOpened: boolean },
): PermissionAdvice | null {
  const devNote: PermissionTextKey[] = state.packaged ? [] : ['permission.devNote']

  switch (state.status) {
    case 'granted':
    case 'not-applicable':
    case 'not-determined': // macOS asks by itself on the first listing.
      return null
    case 'restricted':
      return {
        title: 'permission.restricted.title',
        text: ['permission.restricted.policy', ...devNote],
        actions: [],
      }
    case 'denied':
    case 'unknown': {
      const text: PermissionTextKey[] = [
        'permission.denied.needed',
        'permission.denied.audio',
        ...devNote,
      ]
      if (options.settingsOpened) {
        text.push('permission.denied.restart')
      }
      return {
        title: 'permission.denied.title',
        text,
        actions: options.settingsOpened ? ['open-settings', 'relaunch'] : ['open-settings'],
      }
    }
  }
}
