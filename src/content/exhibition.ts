export const LOCALES = ['vi', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'vi'

/** A string available in every supported locale. */
export type Localized<T = string> = Record<Locale, T>

export interface Organiser {
  name: Localized
}

export interface ExhibitionContent {
  title: Localized
  /** Human-readable date range, per locale. */
  dates: Localized
  venue: Localized
  intro: Localized
  organisers: readonly Organiser[]
  statusLabel: Localized
  /** ISO 8601, Singapore time (UTC+08:00). */
  openingDate: string
  /** ISO 8601, Singapore time (UTC+08:00). */
  closingDate: string
}

export const exhibition = {
  title: {
    vi: 'Mỹ thuật Việt Nam 40 năm Đổi mới (1986-2026)',
    en: 'Vietnamese Fine Arts 40 Years of Doi Moi (1986-2026)',
  },
  dates: {
    vi: '21/12/2026 - 03/01/2027',
    en: '21 December 2026 - 3 January 2027',
  },
  venue: {
    vi: 'Học viện Mỹ thuật Nanyang (NAFA), Singapore',
    en: 'Nanyang Academy of Fine Arts (NAFA), Singapore',
  },
  intro: {
    // '\n' is a deliberate line break (rendered with white-space: pre-line).
    vi: '20 nghệ sĩ, 40 tác phẩm hội họa và điêu khắc,\nmột góc nhìn về mỹ thuật Việt Nam sau bốn thập kỷ Đổi mới.',
    en: '20 artists and 40 works of painting and sculpture offer a view of Vietnamese art after four decades of Doi Moi.',
  },
  organisers: [
    {
      name: {
        vi: 'Đại sứ quán Việt Nam tại Singapore',
        en: 'Embassy of Vietnam in Singapore',
      },
    },
    {
      name: {
        vi: 'Bộ Ngoại giao Việt Nam',
        en: 'Ministry of Foreign Affairs of Vietnam',
      },
    },
  ],
  statusLabel: {
    vi: 'Sắp ra mắt',
    en: 'Coming soon',
  },
  openingDate: '2026-12-21T00:00:00+08:00',
  closingDate: '2027-01-03T23:59:59+08:00',
} as const satisfies ExhibitionContent
