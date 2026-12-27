import { onHomeScreen } from '../fullscreen'
import { isSafari } from '../safari'

/**
 * Whether what a guest writes here can be gone one day. Safari deletes everything that a
 * website has kept, after seven days of use without a visit to it. It spares what is on
 * the Home Screen, and other browsers don't do it.
 */
export const isForgetful = () => isSafari() && !onHomeScreen
