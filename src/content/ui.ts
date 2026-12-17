import type { Locale, Localized } from './exhibition'

/** A count noun in both plural forms, selected with Intl.PluralRules. */
export interface PluralLabel {
  one: string
  other: string
}

export type CountdownUnit = 'days' | 'hours' | 'minutes' | 'seconds'

export interface LocaleOption {
  /** Short visible code, e.g. "VI". */
  short: string
  /** The language's own name, written in that language. */
  name: string
}

export interface ComingSoonUi {
  /** Alt text for the organisers' lockup (emblem + both organisations). */
  organisersLockupAlt: Localized
  /** Alt text for the "40" key visual; reproduces the text baked into it. */
  keyVisualAlt: Localized
  localeToggle: {
    /** Accessible name of the language switch group. */
    groupLabel: Localized
    /** Each option is labelled in its own language. */
    options: Record<Locale, LocaleOption>
  }
  countdown: {
    openingIn: Localized
    units: Record<CountdownUnit, Localized<PluralLabel>>
  }
  status: {
    open: Localized
    closed: Localized
  }
  /** Shown instead of the countdown while the exhibition is open. */
  openUntil: Localized
  closedNote: Localized
  organisedBy: Localized
}

export const comingSoonUi = {
  organisersLockupAlt: {
    vi: 'Quốc huy Việt Nam. Đại sứ quán nước Cộng hòa xã hội chủ nghĩa Việt Nam tại nước Cộng hòa Singapore và Bộ Ngoại giao nước Cộng hòa xã hội chủ nghĩa Việt Nam',
    en: 'National emblem of Viet Nam. The Embassy of the Socialist Republic of Viet Nam in the Republic of Singapore and the Ministry of Foreign Affairs of the Socialist Republic of Viet Nam',
  },
  keyVisualAlt: {
    vi: 'Con số 40 lớn màu đồng bên cạnh một vòng tròn ghép từ các tác phẩm hội họa và điêu khắc. Giữa vòng tròn là dòng chữ: Mỹ thuật Việt Nam, 40 năm Đổi mới; Vietnamese Fine Arts, 40 Years of Doi Moi; 1986-2026',
    en: 'A large bronze numeral 40 beside a ring of paintings and sculptures. Inside the ring: Mỹ thuật Việt Nam, 40 năm Đổi mới; Vietnamese Fine Arts, 40 Years of Doi Moi; 1986-2026',
  },
  localeToggle: {
    groupLabel: { vi: 'Ngôn ngữ', en: 'Language' },
    options: {
      vi: { short: 'VI', name: 'Tiếng Việt' },
      en: { short: 'EN', name: 'English' },
    },
  },
  countdown: {
    openingIn: { vi: 'Khai mạc sau', en: 'Opening in' },
    units: {
      days: { vi: { one: 'ngày', other: 'ngày' }, en: { one: 'day', other: 'days' } },
      hours: { vi: { one: 'giờ', other: 'giờ' }, en: { one: 'hour', other: 'hours' } },
      minutes: { vi: { one: 'phút', other: 'phút' }, en: { one: 'minute', other: 'minutes' } },
      seconds: { vi: { one: 'giây', other: 'giây' }, en: { one: 'second', other: 'seconds' } },
    },
  },
  status: {
    open: { vi: 'Đang diễn ra', en: 'Now open' },
    closed: { vi: 'Đã kết thúc', en: 'Now closed' },
  },
  openUntil: { vi: 'Mở cửa đến hết ngày', en: 'Open until' },
  closedNote: {
    vi: 'Cảm ơn quý khách đã đến với triển lãm.',
    en: 'Thank you to everyone who visited the exhibition.',
  },
  organisedBy: { vi: 'Đơn vị tổ chức', en: 'Organised by' },
} as const satisfies ComingSoonUi

/** Copy for the cover section that opens the full site, above the catalog. */
export interface CoverUi {
  eyebrow: Localized
  stats: readonly { value: number; label: Localized }[]
  /** Button that scrolls down to the catalog. */
  openCatalog: Localized
  scrollHint: Localized
  /** Accessible name of the catalog section. */
  catalogSection: Localized
}

export const coverUi = {
  eyebrow: { vi: 'Triển lãm mỹ thuật', en: 'Fine art exhibition' },
  stats: [
    { value: 20, label: { vi: 'Nghệ sĩ', en: 'Artists' } },
    { value: 40, label: { vi: 'Tác phẩm', en: 'Works' } },
  ],
  openCatalog: { vi: 'Xem catalog', en: 'View the catalog' },
  scrollHint: { vi: 'Cuộn xuống', en: 'Scroll down' },
  catalogSection: { vi: 'Catalog triển lãm', en: 'Exhibition catalog' },
} as const satisfies CoverUi
