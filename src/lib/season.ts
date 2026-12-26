/** The bookcase is dressed for Christmas from 1 December up to and with 7 January. */
export const isChristmas = (day: Date) =>
  day.getMonth() === 11 || (day.getMonth() === 0 && day.getDate() <= 7)
