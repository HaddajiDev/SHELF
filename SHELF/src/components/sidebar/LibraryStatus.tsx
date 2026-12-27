import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { ScanIssue } from '@shared/types'
import { CheckCircle2, X } from 'lucide-react'
import { api, errorMessage } from '@/lib/api'
import { plural } from '@/lib/utils'
import { useApp } from '@/stores/app'
import { Spinner, Tip } from '@/components/ui/misc'
import { getLocale, t as tx } from '@shared/i18n'

export function LibraryStatus({ total }: { total: number }) {
  const scan = useApp((s) => s.scan)
  const busy = scan.phase !== 'idle'
  const [showIssues, setShowIssues] = useState(false)

  if (!busy) {
    return (
      <div className="mb-1 flex h-7 items-center gap-2 px-2 text-2xs text-subtle">
        <CheckCircle2 size={13} className="text-success/80" />
        <span className="truncate">
          {plural(total, 'document')} · {scan.operation === 'Cancelled' ? tx('Scan cancelled') : tx('Up to date')}
        </span>
        <button className="ml-auto shrink-0 underline hover:text-fg" onClick={() => setShowIssues(true)}>{tx('Indexing report')}</button>
        {showIssues && <IndexingReport onClose={() => setShowIssues(false)} />}
      </div>
    )
  }

  const indexing = scan.phase === 'indexing'
  const pct = indexing && scan.indexTotal ? Math.round((scan.indexDone / scan.indexTotal) * 100) : null
  const detail = indexing
    ? tx('{done} of {total} indexed', { done: scan.indexDone.toLocaleString(getLocale()), total: scan.indexTotal.toLocaleString(getLocale()) })
    : tx('{found} found · {changed} new or changed', { found: scan.discovered.toLocaleString(getLocale()), changed: scan.processed.toLocaleString(getLocale()) })

  return (
    <div className="mb-1.5 rounded-md border border-line bg-surface/70 px-2.5 py-2">
      <div className="flex items-center gap-2">
        <Spinner className="size-3.5 text-accent" />
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-fg">
          {scan.phase === 'cancelling' ? tx('Cancelling…') : indexing ? tx('Indexing documents') : tx('Scanning folders')}
        </span>
        <Tip label={tx('Cancel')}>
          <button
            onClick={() => void api('scan:cancel')}
            className="flex size-5 items-center justify-center rounded text-subtle hover:bg-hover hover:text-fg"
            aria-label={tx('Cancel scan')}
          >
            <X size={13} />
          </button>
        </Tip>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3">
        {pct === null ? (
          <div className="skeleton h-full w-full rounded-full" />
        ) : (
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
        )}
      </div>
      <p className="mt-1.5 truncate text-2xs text-muted" title={scan.currentFile ?? scan.currentFolder ?? ''}>
        {detail}
      </p>
      {(scan.currentFile || scan.currentFolder) && (
        <p className="truncate text-2xs text-subtle" title={scan.currentFolder ?? ''}>
          {scan.currentFile ?? scan.currentFolder}
        </p>
      )}
      {(scan.failed > 0 || scan.skipped > 0) && (
        <p className="truncate text-2xs text-subtle">
          {scan.skipped > 0 && tx('{count} unchanged/skipped', { count: scan.skipped.toLocaleString(getLocale()) })}
          {scan.skipped > 0 && scan.failed > 0 && ' · '}
          {scan.failed > 0 && <span className="text-danger">{tx('{count} failed', { count: scan.failed })}</span>}
        </p>
      )}
    </div>
  )
}

const PAGE_SIZE = 100

function IndexingReport({ onClose }: { onClose: () => void }) {
  const [offset, setOffset] = useState(0)
  const [issues, setIssues] = useState<ScanIssue[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    void api('scan:issues', offset).then((rows) => {
      if (current) setIssues(rows)
    }).catch((e) => {
      if (current) setError(errorMessage(e))
    })
    return () => { current = false }
  }, [offset])

  const move = (next: number): void => {
    setIssues(null)
    setError('')
    setOffset(next)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }} title={tx('Indexing report')}
      description={tx('Files and folders that were skipped, unavailable, or could not be indexed.')}
      className="w-[720px]"
      footer={<>
        <Button disabled={offset === 0 || (!issues && !error)} onClick={() => move(offset - PAGE_SIZE)}>{tx('Previous')}</Button>
        <Button disabled={!issues || issues.length <= PAGE_SIZE} onClick={() => move(offset + PAGE_SIZE)}>{tx('Next')}</Button>
      </>}
    >
      {error ? <p role="alert">{error}</p> : !issues ? <Spinner className="size-5" /> : issues.length === 0
        ? <p>{tx('No indexing issues recorded.')}</p>
        : <ul className="max-h-[50vh] select-text divide-y divide-line overflow-auto">
          {issues.slice(0, PAGE_SIZE).map(({ path, reason }) => (
            <li key={JSON.stringify([path, reason])} className="py-2">
              <p className="break-all font-mono text-xs text-fg">{path}</p>
              <p className="text-xs text-muted">{tx(reason)}</p>
            </li>
          ))}
        </ul>}
    </Dialog>
  )
}
