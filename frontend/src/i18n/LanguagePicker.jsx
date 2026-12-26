import { Select } from '@/components/ui/Input'
import { LANGUAGES, language, setLanguage } from '@/i18n'

export const LanguagePicker = ({ className = '' }) => (
  <Select aria-label="Language" className={className} value={language()} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map(([k, l]) => <option key={k} value={k} lang={k} translate="no">{l}</option>)}</Select>
)
