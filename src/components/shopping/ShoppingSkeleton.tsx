export function ShoppingSkeleton() {
  return (
    <div
      className="panel loading-card"
      role="status"
      aria-label="Loading shopping list"
    >
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}
