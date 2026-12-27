/** Safari, and any browser on an iPhone, as they are all Safari inside. Only in there does
 * a style go by the text size of an iPhone or a Mac. */
export const isSafari = () => CSS.supports('font: -apple-system-body')
