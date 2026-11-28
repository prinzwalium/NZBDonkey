import { browser } from '#imports'
import log from '@/services/logger/debugLogger'

let isAndroidPromise: Promise<boolean> | undefined

export function isAndroid(): Promise<boolean> {
  if (!isAndroidPromise) {
    isAndroidPromise = browser.runtime
      .getPlatformInfo()
      .then((info) => info.os === 'android')
      .catch(() => false)
  }
  return isAndroidPromise
}

export async function openPopupWindow(source: string): Promise<number> {
  try {
    log.info(`opening popup dialog window with source "${source}"`)
    const win = await browser.windows.getCurrent()
    const width = 250
    const height = 250
    const left = win.width ? Math.round(win.width / 2 - width / 2 + (win.left ?? 0)) : 0
    const top = win.height ? Math.round(win.height / 2 - height / 2 + (win.top ?? 0)) : 0
    const window = await browser.windows.create({
      url: source,
      left: left,
      top: top,
      width: width,
      height: height,
      type: 'popup',
    })
    if (window?.id) {
      log.info(`popup dialog window with source "${source}" opened with id ${window.id}`)
      return window.id
    } else {
      throw new Error('window id is not defined')
    }
  } catch (e) {
    const error = e instanceof Error ? e : new Error(String(e))
    const err = new Error(`error while opening popup dialog window with source "${source}": ${error.message}`)
    log.error(err.message)
    throw err
  }
}

export async function resizePopupWindow(width: number, height: number): Promise<void> {
  // Android browsers open popups maximized and do not support resizing or positioning windows
  if (await isAndroid()) return
  let barHeight = window.outerHeight - window.innerHeight
  // There seems to be a bug in Chrome where sometimes outerHeight has a wrong value,
  // lower than innerHeight, resulting in a negative barHeight
  if (barHeight < 0) {
    log.warn('correcting barHeight, using default value of 39 pixels for Chrome')
    barHeight = 39 // default value for bar height in Chrome
  }
  const totalHeight = height + barHeight
  const left = screen.availWidth / 2 - width / 2 + (screen as Screen & { availLeft: number }).availLeft
  const top = screen.availHeight / 2 - totalHeight / 2 + (screen as Screen & { availTop: number }).availTop

  try {
    const popupWindow = await browser.windows.getCurrent()
    await browser.windows.update(popupWindow.id as number, {
      width: Math.round(width),
      height: Math.round(totalHeight),
      top: Math.round(top),
      left: Math.round(left),
    })
  } catch (e) {
    const error = e instanceof Error ? e : new Error(String(e))
    log.warn(`resizing the popup window failed: ${error.message}`)
  }
}

export async function focusPopupWindow(interval: number) {
  if (await isAndroid()) return
  browser.windows.getCurrent().then((window) => {
    setInterval(async () => {
      const focusedWindow = await browser.windows.getLastFocused()
      if (focusedWindow.id != window.id) {
        browser.windows.update(window.id as number, {
          focused: true,
          drawAttention: true,
        })
      }
    }, interval)
  })
}

/**
 * Set the zoom level of the currently active tab.
 * @param zoom Factor > 0 (e.g. 1 = 100%, 1.25 = 125%, 0.8 = 80%)
 * @returns previous zoom level
 */
export async function setZoomTo100(): Promise<void> {
  // Get active tab in current window
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) return
    // Apply new zoom
    await browser.tabs.setZoom(tab.id, 1)
  } catch (e) {
    const error = e instanceof Error ? e : new Error(String(e))
    log.warn(`setting the zoom level failed: ${error.message}`)
  }
}
