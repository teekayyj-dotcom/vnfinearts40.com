import type { Locale } from '@/content/exhibition'

type Localized = Record<Locale, string>

/** UI copy for the catalog reader and its page viewer. */
export const LABELS = {
  openHint: { vi: 'Nhấn để mở sách', en: 'Open the catalog' },
  coverAlt: {
    vi: 'Bìa catalog Mỹ thuật Việt Nam 40 năm Đổi mới',
    en: 'Cover of the Vietnamese Fine Arts 40 Years of Doi Moi catalog',
  },
  prev: { vi: 'Trang trước', en: 'Previous page' },
  next: { vi: 'Trang sau', en: 'Next page' },
  close: { vi: 'Đóng sách', en: 'Close the book' },
  restart: { vi: 'Đọc lại từ đầu', en: 'Back to the start' },
  spread: { vi: 'Trang đôi', en: 'Spread' },
  page: { vi: 'Trang', en: 'Page' },
  goToSpread: { vi: 'Chọn trang đôi', en: 'Go to spread' },
  zoomPage: { vi: 'Phóng to trang', en: 'Zoom into page' },
  zoomIn: { vi: 'Phóng to', en: 'Zoom in' },
  zoomOut: { vi: 'Thu nhỏ', en: 'Zoom out' },
  fullscreen: { vi: 'Toàn màn hình', en: 'Full screen' },
  exitFullscreen: { vi: 'Thoát toàn màn hình', en: 'Exit full screen' },
  viewer: { vi: 'Xem trang', en: 'Page viewer' },
  closeViewer: { vi: 'Đóng', en: 'Close' },
  swipeHint: {
    vi: 'Vuốt để lật trang · Chạm giữa trang để phóng to',
    en: 'Swipe to turn · Tap the middle to zoom',
  },
  viewerHintPointer: {
    vi: 'Cuộn chuột hoặc nhấp đúp để phóng to · Kéo để di chuyển',
    en: 'Scroll or double-click to zoom · Drag to move',
  },
  viewerHintTouch: {
    vi: 'Chụm hai ngón hoặc chạm đúp để phóng to · Vuốt để sang trang',
    en: 'Pinch or double-tap to zoom · Swipe to change page',
  },
} satisfies Record<string, Localized>

export function pageAlt(locale: Locale, pageNumber: number): string {
  return `${LABELS.page[locale]} ${pageNumber}`
}
