import { Button } from './button'

type PaginationProps = {
  label: string
  page: number
  pages: number | undefined
  empty: boolean
  goToPage: (index: number) => void
}

export function Pagination({ label, page, pages, empty, goToPage }: PaginationProps) {
  return (
    <nav aria-label={label} className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <Button variant="secondary" disabled={page === 0} onClick={() => goToPage(page - 1)}>
        Précédent
      </Button>
      <span role="status" className="text-sm max-sm:order-first max-sm:w-full max-sm:text-center">
        Page {page + 1}
        {pages !== undefined && pages > page ? ' sur ' + pages : ''}
      </span>
      <Button
        variant="secondary"
        disabled={empty || !pages || page + 1 >= pages}
        onClick={() => goToPage(page + 1)}
      >
        Suivant
      </Button>
    </nav>
  )
}
