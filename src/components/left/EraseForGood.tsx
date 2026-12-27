import { PageHeading } from '../account/PageHeading'

/** Its buttons are the other way round, so that a finger that taps twice keeps it. */
export function EraseForGood({
  erase,
  keep,
}: {
  erase: () => void
  keep: () => void
}) {
  return (
    <>
      <PageHeading>Erase it for good?</PageHeading>
      <p>It’s nowhere else, so nobody could get it back.</p>
      <div className="form-stack">
        <button className="danger" type="button" onClick={erase}>
          Erase it for good
        </button>
        <button className="primary" type="button" onClick={keep}>
          Keep it
        </button>
      </div>
    </>
  )
}
