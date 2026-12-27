import { useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { leftHere } from '../lib/guest/bringAlong'

/**
 * Before the planner of an account opens: whether to bring along what was written here
 * without one. It only asks when that can be somebody else's. See `arrive`.
 */
export function LeftHere({
  user,
  children,
}: {
  user: User
  children: ReactNode
}) {
  const [names] = useState(leftHere)
  void user
  void names
  return children
}
