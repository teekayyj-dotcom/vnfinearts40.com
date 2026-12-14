import type { Locale } from '@/content/exhibition'

/** The exhibition's time zone: every displayed date is a Singapore calendar date. */
export const EXHIBITION_TIME_ZONE = 'Asia/Singapore'

const DATE_FORMATS: Record<Locale, { tag: string; options: Intl.DateTimeFormatOptions }> = {
  vi: { tag: 'vi-VN', options: { day: '2-digit', month: '2-digit', year: 'numeric' } }, // 03/01/2027
  en: { tag: 'en-GB', options: { day: 'numeric', month: 'long', year: 'numeric' } }, // 3 January 2027
}

/** Formats an ISO 8601 instant as a calendar date in the exhibition's time zone. */
export function formatDate(iso: string, locale: Locale): string {
  const { tag, options } = DATE_FORMATS[locale]
  return new Intl.DateTimeFormat(tag, { ...options, timeZone: EXHIBITION_TIME_ZONE }).format(
    new Date(iso),
  )
}

/** The calendar date (YYYY-MM-DD) of an ISO 8601 instant in the exhibition's time zone, for <time dateTime>. */
export function isoDate(iso: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: EXHIBITION_TIME_ZONE,
  }).format(new Date(iso))
}

/** Picks the plural form of a label for `count` in `locale`. */
export function plural(count: number, locale: Locale, forms: { one: string; other: string }) {
  return new Intl.PluralRules(locale).select(count) === 'one' ? forms.one : forms.other
}
