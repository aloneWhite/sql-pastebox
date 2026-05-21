import { useTranslation } from 'react-i18next'
import { setAppLanguage, type AppLanguage } from './index'

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const current = (i18n.language === 'en' ? 'en' : 'zh-CN') as AppLanguage

  const handleChange = (lng: AppLanguage) => {
    void setAppLanguage(lng)
  }

  return (
    <div className="lang-switcher" role="group" aria-label={t('app.language')}>
      <button
        type="button"
        className={`lang-btn ${current === 'zh-CN' ? 'active' : ''}`}
        onClick={() => handleChange('zh-CN')}
        aria-pressed={current === 'zh-CN'}
      >
        中文
      </button>
      <button
        type="button"
        className={`lang-btn ${current === 'en' ? 'active' : ''}`}
        onClick={() => handleChange('en')}
        aria-pressed={current === 'en'}
      >
        EN
      </button>
    </div>
  )
}
