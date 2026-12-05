'use client';

import { useState } from 'react';

export function StoryZipImport() {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<{
    title: string;
    pages: number;
    media: number;
    languages: string[];
    questions: number;
  }>();
  const [imported, setImported] = useState<string>();
  async function send(preview: boolean) {
    if (!file || busy) return;
    setBusy(preview ? 'Checking ZIP…' : 'Importing story and media…');
    setError('');
    try {
      const response = await fetch(
        `/api/story-import${preview ? '?preview=1' : ''}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/zip' },
          body: file,
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Import failed.');
      if (preview) setSummary(result.summary);
      else {
        setImported(String(result.id));
        setSummary(undefined);
        setFile(undefined);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed.');
    } finally {
      setBusy('');
    }
  }
  return (
    <section
      style={{
        border: '1px solid var(--theme-elevation-200)',
        borderRadius: 8,
        padding: 20,
        marginBottom: 24,
      }}
    >
      <h3 style={{ marginTop: 0 }}>Upload story ZIP</h3>
      <p>
        Create a new draft with its pages, media and quiz. Existing stories are
        never overwritten.
      </p>
      <p>
        <a href="/story-zip-guide.md" target="_blank" rel="noreferrer">
          ZIP creation guide
        </a>{' '}
        ·{' '}
        <a href="/story-template.json" download="story.json">
          Download story.json template
        </a>
      </p>
      <input
        type="file"
        accept=".zip,application/zip"
        aria-label="Story ZIP file"
        disabled={!!busy}
        onChange={(e) => {
          setFile(e.target.files?.[0]);
          setSummary(undefined);
          setError('');
          setImported(undefined);
        }}
      />
      <button
        type="button"
        disabled={!file || !!busy}
        onClick={() => send(true)}
        style={{ marginLeft: 12, padding: '8px 14px' }}
      >
        Check ZIP
      </button>
      {summary && (
        <div style={{ marginTop: 16 }}>
          <strong>{summary.title}</strong>
          <p>
            {summary.pages} pages · {summary.media} media files ·{' '}
            {summary.questions} quiz questions ·{' '}
            {summary.languages.join(', ').toUpperCase()}
          </p>
          <p>
            Audio and video will process in the background. Review narration
            timings before publishing.
          </p>
          <button
            type="button"
            disabled={!!busy}
            onClick={() => send(false)}
            style={{ padding: '10px 16px' }}
          >
            Import as draft
          </button>
        </div>
      )}
      {busy && <p role="status">{busy} Keep this page open.</p>}
      {error && (
        <p role="alert" style={{ color: '#ffb4b4', whiteSpace: 'pre-wrap' }}>
          {error}
        </p>
      )}
      {imported && (
        <p role="status">
          Story imported.{' '}
          <a href={`/admin/collections/stories/${imported}`}>
            Open the draft story →
          </a>
        </p>
      )}
    </section>
  );
}
