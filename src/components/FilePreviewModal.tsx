import { Download, FileText, X } from 'lucide-react';
import { useEffect } from 'react';

interface FilePreviewModalProps {
  title: string;
  blobUrl: string | null;
  mimeType: string;
  onClose: () => void;
}

export function FilePreviewModal({ title, blobUrl, mimeType, onClose }: FilePreviewModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!blobUrl) return null;

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType === 'application/pdf';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${title}`}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <h3 className="font-semibold text-sm text-[#141619] truncate">{title}</h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={blobUrl}
              download={title}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#FAF9F6] p-4 flex items-center justify-center min-h-[320px]">
          {isImage ? (
            <img
              src={blobUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[70vh] object-contain rounded border border-slate-200 bg-white"
            />
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={title}
              className="w-full h-[70vh] rounded border border-slate-200 bg-white"
            />
          ) : (
            <div className="text-center py-12 px-6">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm text-slate-700 mb-4">
                Pratinjau langsung tidak tersedia untuk format {mimeType}. Silakan unduh berkas.
              </p>
              <a
                href={blobUrl}
                download={title}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                <Download className="w-4 h-4" />
                Unduh Berkas
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
