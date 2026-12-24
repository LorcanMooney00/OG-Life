/** Without capitals, accents, apostrophes and dashes: nobody is sure of those. */
export const plain = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘–—-]/g, '')
