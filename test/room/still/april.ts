/** The pictures are for all of the year, so nothing in the room is there for Christmas. */
globalThis.Date = new Proxy(Date, {
  construct: (Real, said) =>
    Reflect.construct(Real, said.length ? said : ['2026-04-01T12:00']),
})
