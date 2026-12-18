function Placeholder({ label, lines }: { label: string; lines: number }) {
  return (
    <div className="panel loading-card" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}
export function CalendarSkeleton() {
  return <Placeholder label="Loading calendar" lines={6} />
}
export function ShoppingSkeleton() {
  return <Placeholder label="Loading shopping list" lines={4} />
}
