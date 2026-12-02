import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../i18n';

const LABELS: Record<SupportedLanguage, string> = {
  en: 'EN',
  fr: 'FR',
  ar: 'عربي',
};

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const current = (i18n.language as SupportedLanguage) || 'en';

  return (
    <div
      className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language"
    >
      {SUPPORTED_LANGUAGES.map((lang) => {
        const active = current === lang;
        return (
          <button
            key={lang}
            type="button"
            onClick={() => void i18n.changeLanguage(lang)}
            className={`rounded-md px-2.5 py-1 transition ${
              active ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {LABELS[lang]}
          </button>
        );
      })}
    </div>
  );
}
