import { EmptyState } from '../components/ui.jsx'
import { useContent } from '../context/ContentContext.jsx'

export default function NotFound() {
  const c = useContent('shop')
  return <EmptyState title={c.not_found} cta={c.not_found_button} to="/" />
}
