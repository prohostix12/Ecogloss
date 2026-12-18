import { useEffect, useState } from 'react'
import { api } from './api.js'

// Minimal GET hook with loading/error state and cancellation on param change.
export default function useFetch(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: null }))
    api(path, { auth: false })
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }))
    return () => { alive = false }
  }, [path])
  return state
}
