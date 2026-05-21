import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import zhCN from './locales/zh-CN.json'

export const LANG_STORAGE_KEY = 'sql-pastebox-lang'
export type AppLanguage = 'zh-CN' | 'en'

const resources = {
  'zh-CN': { translation: zhCN },
  en: { translation: en },
} as const

function detectLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY)
    if (saved === 'en' || saved === 'zh-CN') return saved
  } catch {
    // ignore
  }
  const nav = navigator.language.toLowerCase()
  if (nav.startsWith('en')) return 'en'
  return 'zh-CN'
}

void i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: 'zh-CN',
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng === 'zh-CN' ? 'zh-CN' : 'en'
})

document.documentElement.lang = i18n.language === 'zh-CN' ? 'zh-CN' : 'en'

export function setAppLanguage(lng: AppLanguage): Promise<void> {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lng)
  } catch {
    // ignore
  }
  return i18n.changeLanguage(lng).then(() => undefined)
}

export default i18n
