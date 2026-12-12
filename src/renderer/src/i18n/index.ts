// i18n: UI strings live in locales/*.json (en is the source); see CLAUDE.md "Localization".
export {
  applyLanguage,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  loadLanguage,
  translate,
  type Language,
  type MessageKey,
} from './i18n'
export { I18nProvider, useT, type Translate } from './I18nProvider'
