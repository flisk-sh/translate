// The languages translate.flisk.si offers: name and ISO 639-1 code. `to` and `from` are checked against this list.
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'uk', name: 'Ukrainian' },
  { code: 'ru', name: 'Russian' },
  { code: 'de', name: 'German' },
  { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'pl', name: 'Polish' },
  { code: 'nl', name: 'Dutch' },
  { code: 'sl', name: 'Slovenian' },
  { code: 'hr', name: 'Croatian' },
  { code: 'sr', name: 'Serbian' },
  { code: 'bs', name: 'Bosnian' },
  { code: 'mk', name: 'Macedonian' },
  { code: 'cs', name: 'Czech' },
  { code: 'sk', name: 'Slovak' },
  { code: 'bg', name: 'Bulgarian' },
  { code: 'ro', name: 'Romanian' },
  { code: 'hu', name: 'Hungarian' },
  { code: 'el', name: 'Greek' },
  { code: 'sq', name: 'Albanian' },
  { code: 'tr', name: 'Turkish' },
  { code: 'ar', name: 'Arabic' },
  { code: 'he', name: 'Hebrew' },
  { code: 'fa', name: 'Persian' },
  { code: 'ur', name: 'Urdu' },
  { code: 'hi', name: 'Hindi' },
  { code: 'bn', name: 'Bengali' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'vi', name: 'Vietnamese' },
  { code: 'th', name: 'Thai' },
  { code: 'id', name: 'Indonesian' },
  { code: 'ms', name: 'Malay' },
  { code: 'sv', name: 'Swedish' },
  { code: 'da', name: 'Danish' },
  { code: 'no', name: 'Norwegian' },
  { code: 'fi', name: 'Finnish' },
  { code: 'et', name: 'Estonian' },
  { code: 'lv', name: 'Latvian' },
  { code: 'lt', name: 'Lithuanian' },
  { code: 'ca', name: 'Catalan' },
  { code: 'ka', name: 'Georgian' },
  { code: 'sw', name: 'Swahili' },
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export const isLang = (code) => typeof code === 'string' && BY_CODE.has(code);
export const langName = (code) => BY_CODE.get(code)?.name ?? '';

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
