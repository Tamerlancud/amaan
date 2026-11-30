import { useEffect, useState } from 'react';
import { fetchClip } from '../api';
import { useToast } from './Toasts';

/** Shows the blurred placeholder "clip" on demand. Every view is written to the audit log by the server. */
export default function ClipViewer({ incidentId, available, expiresAt }: { incidentId: number; available: boolean; expiresAt: number | null }) {
  const [url, setUrl] = useState<string | null>(null);
  const { fromError } = useToast();
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => setUrl(null), [incidentId]);

  if (!available) return <div className="clip-empty">Clip deleted by the retention policy.</div>;
  return (
    <div className="clip">
      {url ? (
        <img src={url} alt="Blurred placeholder for the event clip" />
      ) : (
        <button className="btn secondary" onClick={() => fetchClip(incidentId).then(setUrl).catch(fromError)}>
          👁 View event clip (blurred placeholder)
        </button>
      )}
      <div className="muted small">
        Viewing is recorded in the audit log. No real video is stored. Auto-deletes {expiresAt ? new Date(expiresAt).toLocaleDateString('en-GB') : ''}.
      </div>
    </div>
  );
}
