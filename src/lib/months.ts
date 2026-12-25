import { farDateFormat, toYmd } from './date'

const nameOf = farDateFormat({ month: 'long' })

/** "this month" or, for any other, "January". One far away has its year too. */
export const monthName = (date: Date, today: Date) =>
  toYmd(date).slice(0, 7) === toYmd(today).slice(0, 7)
    ? 'this month'
    : nameOf(date, today)
