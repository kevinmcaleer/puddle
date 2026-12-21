// Export › DBML on the Schema view: the view on show as DBML, to copy into dbdiagram.io or another DBML viewer, or
// download as a .dbml file. It includes the canvas's tables when they are on show, as the other exports do.
import { useMemo, useState } from 'react';
import { copyText, saveBlob } from '../export/deliver';
import { Button, Dialog } from '../ui';
import { DBDIAGRAM_URL, dbmlFileName, exportDbml } from './exportDbml';
import type { DbmlSchema } from './model';

export function ExportDbmlDialog({ schema, only, name, onClose }: { schema: DbmlSchema; only?: Set<string>; name: string; onClose: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const text = useMemo(() => exportDbml(schema, only), [schema, only]);
  const file = dbmlFileName(name);
  return (
    <Dialog
      title="Export as DBML"
      confirm={`Download ${file}`}
      onClose={onClose}
      onConfirm={() => {
        saveBlob(new Blob([text], { type: 'text/plain' }), file);
        onClose();
      }}
      className="w-[640px] max-w-[calc(100vw-32px)]"
    >
      <p className="text-label text-ink-muted">
        The tables in this view and the refs between them, as DBML. Paste it into{' '}
        <a href={DBDIAGRAM_URL} target="_blank" rel="noreferrer" className="text-accent-ink underline">
          dbdiagram.io
        </a>{' '}
        or any DBML viewer to draw the same diagram.
      </p>
      <div>
        <Button
          size="sm"
          variant="ghost"
          icon="paste"
          data-autofocus
          onClick={() =>
            void copyText(text).then(
              () => setCopied('Copied the DBML.'),
              (e: Error) => setCopied(e.message),
            )
          }
        >
          Copy
        </Button>
      </div>
      <pre className="puddle-schema-sql" tabIndex={0} aria-label="The DBML" data-testid="export-dbml-preview">
        {text}
      </pre>
      {copied && (
        <p className="text-label text-ink-muted" role="status">
          {copied}
        </p>
      )}
    </Dialog>
  );
}
