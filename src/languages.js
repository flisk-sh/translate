// The languages translate.flisk.si offers: English name, native name (how its speakers write it) and ISO 639-1 code. `to` and `from` are checked against this list.
export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'uk', name: 'Ukrainian', native: 'Українська' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'it', name: 'Italian', native: 'Italiano' },
  { code: 'pt', name: 'Portuguese', native: 'Português' },
  { code: 'pl', name: 'Polish', native: 'Polski' },
  { code: 'nl', name: 'Dutch', native: 'Nederlands' },
  { code: 'sl', name: 'Slovenian', native: 'Slovenščina' },
  { code: 'hr', name: 'Croatian', native: 'Hrvatski' },
  { code: 'sr', name: 'Serbian', native: 'Српски' },
  { code: 'bs', name: 'Bosnian', native: 'Bosanski' },
  { code: 'mk', name: 'Macedonian', native: 'Македонски' },
  { code: 'cs', name: 'Czech', native: 'Čeština' },
  { code: 'sk', name: 'Slovak', native: 'Slovenčina' },
  { code: 'bg', name: 'Bulgarian', native: 'Български' },
  { code: 'ro', name: 'Romanian', native: 'Română' },
  { code: 'hu', name: 'Hungarian', native: 'Magyar' },
  { code: 'el', name: 'Greek', native: 'Ελληνικά' },
  { code: 'sq', name: 'Albanian', native: 'Shqip' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'he', name: 'Hebrew', native: 'עברית' },
  { code: 'fa', name: 'Persian', native: 'فارسی' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
  { code: 'ko', name: 'Korean', native: '한국어' },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'th', name: 'Thai', native: 'ไทย' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu' },
  { code: 'sv', name: 'Swedish', native: 'Svenska' },
  { code: 'da', name: 'Danish', native: 'Dansk' },
  { code: 'no', name: 'Norwegian', native: 'Norsk' },
  { code: 'fi', name: 'Finnish', native: 'Suomi' },
  { code: 'et', name: 'Estonian', native: 'Eesti' },
  { code: 'lv', name: 'Latvian', native: 'Latviešu' },
  { code: 'lt', name: 'Lithuanian', native: 'Lietuvių' },
  { code: 'ca', name: 'Catalan', native: 'Català' },
  { code: 'ka', name: 'Georgian', native: 'ქართული' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili' },
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export const isLang = (code) => typeof code === 'string' && BY_CODE.has(code);
export const langName = (code) => BY_CODE.get(code)?.name ?? '';
export const nativeName = (code) => BY_CODE.get(code)?.native ?? '';

// The languages shown first on the home page; the rest follow A to Z by English name.
export const POPULAR = ['en', 'uk', 'ru', 'de', 'fr', 'es', 'it', 'pt', 'pl', 'zh', 'ja', 'ar'];

// Codes that browsers and models write differently from the list above.
const ALIASES = { nb: 'no', nn: 'no', iw: 'he', in: 'id' };

// "pt-BR", "zh_Hant", "NB" -> the list's code, or '' when it is not offered.
export const normalizeLang = (tag) => {
  const base = String(tag ?? '').trim().toLowerCase().split(/[-_]/)[0];
  const code = ALIASES[base] || base;
  return isLang(code) ? code : '';
};

// The first language of an Accept-Language header that we offer (highest q first), or '' if none.
export function fromAcceptLanguage(header) {
  const ranked = String(header ?? '')
    .split(',')
    .slice(0, 20)
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(';');
      const q = Number(/(?:^|\s)q=([0-9.]+)/.exec(params.join(';'))?.[1] ?? 1);
      return { tag, q: Number.isFinite(q) ? q : 0, i };
    })
    .filter((x) => x.tag && x.tag !== '*' && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  for (const { tag } of ranked) {
    const code = normalizeLang(tag);
    if (code) return code;
  }
  return '';
}
