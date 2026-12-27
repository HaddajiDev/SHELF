import type { DocumentQuery, DocumentRecord, PassageResults, SearchQuery, SearchResponse } from '../../../shared/types'
import type { getLanguage } from '../../../shared/i18n'

export interface Queries {
  documents: (query: DocumentQuery) => DocumentRecord[]
  search: (query: SearchQuery) => SearchResponse
  passages: (query: { documentId: number; q: string; offset: number }) => PassageResults
}

export type QueryRequest = {
  [K in keyof Queries]: { kind: K; input: Parameters<Queries[K]>[0]; id: number; language: ReturnType<typeof getLanguage> }
}[keyof Queries]

export type QueryReply =
  | { id: number; result: ReturnType<Queries[keyof Queries]> }
  | { id: number; error: string }
