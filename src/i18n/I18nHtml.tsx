import { useTranslation } from 'react-i18next'

type Props = {
  i18nKey: string
  values?: Record<string, string | number>
  className?: string
  as?: 'p' | 'span' | 'div'
}

/** Render i18n strings that may contain basic HTML such as <code> or <strong>. */
export default function I18nHtml({ i18nKey, values, className, as: Tag = 'span' }: Props) {
  const { t } = useTranslation()
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: t(i18nKey, values) }} />
}

type MessageProps = {
  message: string
  className?: string
  as?: 'p' | 'span' | 'div' | 'li'
}

export function I18nHtmlMessage({ message, className, as: Tag = 'span' }: MessageProps) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: message }} />
}
