import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { storage } from '@/lib/storage';

import { appDictionaries, type AppDict } from './app-dict';
import { dictionaries as webDictionaries, isLang, type Lang } from './dict';

/** The website's words plus `app`, the words only the phone app uses (app-dict.ts). */
export type Dict = (typeof webDictionaries)['en'] & { app: AppDict };
export type { Lang };

const dictionaries: Record<Lang, Dict> = {
  en: { ...webDictionaries.en, app: appDictionaries.en },
  hi: { ...webDictionaries.hi, app: appDictionaries.hi } as Dict,
};

/** Saved choice, same name as the website's cookie. */
const LANG_KEY = 'rb_lang';

type LangState = { lang: Lang; t: Dict; setLang: (l: Lang) => void };

const LangContext = createContext<LangState>({ lang: 'en', t: dictionaries.en, setLang: () => {} });

/**
 * English / Hindi for the whole app, with the same words as the student website (lib/i18n/dict.ts is a copy of the
 * web dictionary). The choice is kept on the phone.
 */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    let alive = true;
    storage
      .get(LANG_KEY)
      .then((v) => alive && isLang(v) && setLangState(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    void storage.set(LANG_KEY, l).catch(() => {});
  }, []);

  const value = useMemo(() => ({ lang, t: dictionaries[lang], setLang }), [lang, setLang]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/** The words for the chosen language: `const { t } = useT(); t.learn.title`. */
export function useT() {
  return useContext(LangContext);
}

/** Dates and times in Indian time, in the chosen language (same formats as the website's useFmt). */
export function useFmt() {
  const { lang } = useT();
  return useMemo(() => {
    const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
    const f = (o: Intl.DateTimeFormatOptions) => (iso: string | Date) => new Date(iso).toLocaleString(locale, { ...o, timeZone: 'Asia/Kolkata' });
    return {
      locale,
      fmtTime: f({ hour: 'numeric', minute: '2-digit', hour12: true }),
      fmtDay: f({ weekday: 'short', day: 'numeric', month: 'short' }),
      fmtDayLong: f({ weekday: 'long', day: 'numeric', month: 'long' }),
      fmtDate: f({ day: 'numeric', month: 'short', year: 'numeric' }),
    };
  }, [lang]);
}
