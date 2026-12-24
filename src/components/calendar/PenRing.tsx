/** A circle drawn round a date in pen. It goes round once, then stays put. */
export function PenRing() {
  return (
    <svg
      className="cal-ring"
      viewBox="0 0 46 46"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        pathLength="1"
        d="M13.6 5.7Q18.9 4.2 21.7 4.4Q24.4 4.6 27 4.9Q29.7 5.3 32 6.5Q34.4 7.8 36.5 9.4Q38.6 11.1 40.1 13.3Q41.5 15.6 42.6 18.2Q43.6 20.7 43.7 23.5Q43.8 26.3 43.2 29.1Q42.5 31.8 40.9 34.1Q39.3 36.5 37.1 38.3Q34.9 40.1 32.3 41Q29.6 41.9 26.9 42Q24.2 42.1 21.6 41.7Q19.1 41.4 16.7 40.3Q14.4 39.3 12.2 38Q10 36.7 8.2 34.8Q6.5 32.8 5.4 30.4Q4.2 28.1 3.7 25.5Q3.2 22.9 3.4 20.1Q3.7 17.4 4.8 14.9Q6 12.4 8.1 10.6Q10.2 8.8 12.6 7.5Q14.9 6.2 17.5 5.9Q20.1 5.5 22.6 5.6Q25.2 5.7 27.5 6.6L29.8 7.4"
      />
    </svg>
  )
}
