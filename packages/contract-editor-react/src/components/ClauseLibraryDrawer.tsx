import { useMemo } from 'react';
import type { ClauseLibraryEntry } from '@lisa-writer/knowledge-adapter';

interface ClauseLibraryDrawerProps {
  open: boolean;
  search: string;
  loading: boolean;
  clauses: ClauseLibraryEntry[];
  onSearchChange: (value: string) => void;
  onInsert: (clause: ClauseLibraryEntry) => void;
  onClose: () => void;
}

export function ClauseLibraryDrawer({
  open,
  search,
  loading,
  clauses,
  onSearchChange,
  onInsert,
  onClose,
}: ClauseLibraryDrawerProps) {
  const visibleClauses = useMemo(
    () =>
      clauses.filter((entry) => {
        const haystack = `${entry.displayName} ${entry.shortDescription ?? ''} ${entry.content}`.toLowerCase();
        return haystack.includes(search.toLowerCase());
      }),
    [clauses, search]
  );

  return (
    <aside
      style={{
        width: open ? 320 : 0,
        overflow: 'hidden',
        borderRight: open ? '1px solid #d7dde5' : 'none',
        background: '#fbfbf7',
        transition: 'width 160ms ease',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {open ? (
        <>
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid #d7dde5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <strong style={{ fontSize: 14 }}>Clause Library</strong>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
          <div style={{ padding: 16, borderBottom: '1px solid #e5e7eb' }}>
            <input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search clauses"
              style={{ width: '100%', padding: '8px 10px', border: '1px solid #c9d0da' }}
            />
          </div>
          <div style={{ overflowY: 'auto', padding: 12, display: 'grid', gap: 12 }}>
            {loading ? <div style={{ color: '#6b7280' }}>Loading clauses…</div> : null}
            {!loading && visibleClauses.length === 0 ? (
              <div style={{ color: '#6b7280' }}>No clauses match the current search.</div>
            ) : null}
            {visibleClauses.map((clause) => (
              <article
                key={`${clause.id}:${clause.version}`}
                style={{
                  border: '1px solid #d7dde5',
                  background: '#ffffff',
                  padding: 12,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ display: 'grid', gap: 4 }}>
                  <strong style={{ fontSize: 13 }}>{clause.displayName}</strong>
                  <span style={{ fontSize: 12, color: '#4b5563' }}>{clause.clauseType}</span>
                  {clause.shortDescription ? (
                    <span style={{ fontSize: 12, color: '#6b7280' }}>{clause.shortDescription}</span>
                  ) : null}
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.4, color: '#1f2937' }}>{clause.content}</div>
                <button type="button" onClick={() => onInsert(clause)}>
                  Insert Clause
                </button>
              </article>
            ))}
          </div>
        </>
      ) : null}
    </aside>
  );
}
