/** IPC channel names shared by main and preload. */
export const IPC = {
  listSources: 'capture:list-sources',
  selectSource: 'capture:select-source',
  getScreenPermission: 'permissions:get-screen',
  openScreenSettings: 'permissions:open-screen-settings',
  relaunch: 'app:relaunch',
  setSharing: 'window:set-sharing',
  bringToFront: 'window:bring-to-front',
  setCloseGuard: 'window:set-close-guard',
  appAudioSupported: 'app-audio:supported',
  appAudioStart: 'app-audio:start',
  appAudioStop: 'app-audio:stop',
  appAudioData: 'app-audio:data',
} as const
