'use client';
import { useState } from 'react';
import { useDocumentInfo } from '@payloadcms/ui';

export function StoryZipExport() {
  const { id } = useDocumentInfo();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  if (!id) return null;
  return (
    <span
      style={{
        display: 'inline-flex',
        gap: 8,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <button
        type="button"
        disabled={busy}
        title="Exports the last saved version. Save edits first."
        style={{ padding: '8px 14px' }}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            const response = await fetch(
              `/api/story-export/${encodeURIComponent(id)}`,
            );
            if (!response.ok) {
              const body = await response.json();
              throw new Error(body.error ?? 'Export failed.');
            }
            const blob = await response.blob(),
              url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download =
              response.headers
                .get('Content-Disposition')
                ?.match(/filename="([^"]+)"/)?.[1] ?? 'story.zip';
            document.body.append(anchor);
            anchor.click();
            anchor.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Export failed.');
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Preparing ZIP…' : 'Export ZIP'}
      </button>
      {error && (
        <span role="alert" style={{ color: '#ffb4b4', maxWidth: 500 }}>
          {error}
        </span>
      )}
    </span>
  );
}
