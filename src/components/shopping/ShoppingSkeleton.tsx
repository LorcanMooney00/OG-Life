/** The page before the list is there: its margin, and lines waiting for words. */
export function ShoppingSkeleton() {
  return (
    <div className="shopping" role="status" aria-label="Opening your list">
      <div className="shopping-list shopping-waiting">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  )
}
