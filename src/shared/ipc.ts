/** IPC channel names shared by main and preload. */
export const IPC = {
  listSources: 'capture:list-sources',
  selectSource: 'capture:select-source',
  getScreenPermission: 'permissions:get-screen',
  openScreenSettings: 'permissions:open-screen-settings',
  relaunch: 'app:relaunch',
} as const
