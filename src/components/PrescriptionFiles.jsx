import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Alert, Spinner } from './ui/Feedback';

/** Files are fetched only when a prescription is opened; the server logs each access. */
const PrescriptionFiles = ({ prescriptionId }) => {
    const { getPrescriptionFiles } = useAuth();
    const [state, setState] = useState({ loading: true, files: [], error: null });

    useEffect(() => {
        let cancelled = false;
        getPrescriptionFiles(prescriptionId)
            .then((files) => { if (!cancelled) setState({ loading: false, files, error: null }); })
            .catch((err) => { if (!cancelled) setState({ loading: false, files: [], error: err.message || 'Couldn’t load the files.' }); });
        return () => { cancelled = true; };
    }, [prescriptionId, getPrescriptionFiles]);

    if (state.loading) return <div className="flex h-24 items-center justify-center"><Spinner /></div>;
    if (state.error) return <Alert tone="danger">{state.error}</Alert>;
    if (state.files.length === 0) return <p className="text-sm text-muted">No files attached.</p>;

    return (
        <>
            <div className="grid grid-cols-2 gap-2">
                {state.files.map((file, i) => (
                    <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-md border border-line bg-surface">
                        {file.isImage
                            ? <img src={file.url} alt={`Prescription page ${i + 1}`} className="aspect-[3/4] w-full object-cover" />
                            : <div className="flex aspect-[3/4] flex-col items-center justify-center gap-2 text-muted"><FileText className="size-6" /><span className="text-xs">Document {i + 1}</span></div>}
                        <span className="absolute right-1.5 top-1.5 rounded bg-white/90 p-1 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100"><ExternalLink className="size-3.5" /></span>
                    </a>
                ))}
            </div>
            <p className="mt-2 text-[12px] text-muted">Links expire after 10 minutes. Each time you open a prescription it is recorded for the customer’s privacy.</p>
        </>
    );
};

export default PrescriptionFiles;
