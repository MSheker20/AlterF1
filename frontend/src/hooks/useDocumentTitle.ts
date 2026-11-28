import { useEffect } from 'react'

/** Sets document.title while the page is mounted, restoring the default brand title on unmount. */
export function useDocumentTitle(title: string | null | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · AlterF1` : 'AlterF1'
    return () => {
      document.title = 'AlterF1'
    }
  }, [title])
}
