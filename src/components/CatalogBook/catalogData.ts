export interface CatalogSpread {
  /** 1-based spread index (1..24) */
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
  /** 1-based page number (1..48) */
  number: number
  src: string
  /** Shown as an empty page (see BLANK_PAGES). */
  blank: boolean
}

export const CATALOG_FRONT_COVER = '/catalog/cover-front.webp'
export const CATALOG_BACK_COVER = '/catalog/cover-back.webp'

// The printed file has 25 spreads, but the last (pages 49-50) is blank, so the
// reader ends on the artists list (page 47) facing a blank page 48.
const TOTAL_SPREADS = 24
const TOTAL_PAGES = TOTAL_SPREADS * 2

function padPage(num: number): string {
  return String(num).padStart(2, '0')
}

/**
 * Pages printed blank in the reader. Page 48 carries the print licence line, which
 * is left out of the online catalog.
 */
const BLANK_PAGES: ReadonlySet<number> = new Set([48])
export const CATALOG_BLANK_PAGE = '/catalog/blank.webp'

function pageSrc(number: number): string {
  return BLANK_PAGES.has(number) ? CATALOG_BLANK_PAGE : `/catalog/page-${padPage(number)}.webp`
}

export const CATALOG_PAGES: readonly CatalogPage[] = Array.from(
  { length: TOTAL_PAGES },
  (_, idx) => {
    const number = idx + 1
    return { number, src: pageSrc(number), blank: BLANK_PAGES.has(number) }
  },
)

export const CATALOG_SPREADS: readonly CatalogSpread[] = Array.from(
  { length: TOTAL_SPREADS },
  (_, idx) => {
    const leftNumber = idx * 2 + 1
    const rightNumber = idx * 2 + 2
    return {
      index: idx + 1,
      leftPage: pageSrc(leftNumber),
      rightPage: pageSrc(rightNumber),
      leftNumber,
      rightNumber,
    }
  },
)

/**
 * Pages shown one at a time (phones, portrait tablets, the page viewer). Page 1 is
 * left out: it is the left half of the title spread and alone shows only half of "40".
 */
export const SINGLE_PAGE_START_INDEX = 1
export const SINGLE_PAGES: readonly CatalogPage[] = CATALOG_PAGES.slice(SINGLE_PAGE_START_INDEX)
