// The app's name where it is shown as a name (Home's title, the logo on the first screens).
// openGym unless a build names itself otherwise (VITE_APP_NAME), as a personal build may.
export const APP_NAME = (import.meta.env && import.meta.env.VITE_APP_NAME) || 'openGym'
export const CUSTOM_NAME = APP_NAME !== 'openGym'
