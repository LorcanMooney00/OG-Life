import { useSyncExternalStore } from 'react'

/** From here on two pages have room beside each other, each as wide as a phone. */
const wide = matchMedia('(min-width: 960px)')

function subscribe(listener: () => void) {
  wide.addEventListener('change', listener)
  return () => wide.removeEventListener('change', listener)
}

/** Whether the book lies open, with the contents beside the page that is read. */
export const useOpenBook = () =>
  useSyncExternalStore(subscribe, () => wide.matches)
