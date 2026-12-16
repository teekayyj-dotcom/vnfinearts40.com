export interface CatalogSpread {
  /** 1-based spread index (1..25) */
  index: number
  /** Left page image URL */
  leftPage: string
  /** Right page image URL */
  rightPage: string
  /** 1-based page numbers in the inner catalog */
  leftNumber: number
  rightNumber: number
}

export interface CatalogPage {
  /** 1-based page number (1..50) */
  number: number
  src: string
}

export const CATALOG_FRONT_COVER = '/catalog/cover-front.webp'
export const CATALOG_BACK_COVER = '/catalog/cover-back.webp'

const TOTAL_SPREADS = 25
const TOTAL_PAGES = TOTAL_SPREADS * 2

function padPage(num: number): string {
  return String(num).padStart(2, '0')
}

export const CATALOG_PAGES: readonly CatalogPage[] = Array.from(
  { length: TOTAL_PAGES },
  (_, idx) => {
    const number = idx + 1
    return {
      number,
      src: `/catalog/page-${padPage(number)}.webp`,
    }
  },
)

export const CATALOG_SPREADS: readonly CatalogSpread[] = Array.from(
  { length: TOTAL_SPREADS },
  (_, idx) => {
    const leftNumber = idx * 2 + 1
    const rightNumber = idx * 2 + 2
    return {
      index: idx + 1,
      leftPage: `/catalog/page-${padPage(leftNumber)}.webp`,
      rightPage: `/catalog/page-${padPage(rightNumber)}.webp`,
      leftNumber,
      rightNumber,
    }
  },
)
