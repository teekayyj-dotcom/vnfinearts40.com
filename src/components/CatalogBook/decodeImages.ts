/**
 * Resolves once the images are decoded (or after maxWaitMs, so a slow network never
 * blocks anything waiting on it). Used to start a page turn only when the turning
 * leaf can show its picture on the first frame, and to warm up nearby pages.
 */
export function decodeImages(srcs: readonly string[], maxWaitMs = 400): Promise<void> {
  const decoded = Promise.all(
    srcs.map((src) => {
      const img = new Image()
      img.src = src
      return img.decode().catch(() => undefined)
    }),
  ).then(() => undefined)
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, maxWaitMs))
  return Promise.race([decoded, timeout])
}
