import React, { useEffect, useState } from 'react';
import { X, Download, FileText, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { DesignFileMeta } from '../types';
import {
  downloadAdminDesignFile,
  fetchAdminDesignBlob,
  formatFileSize,
  isImageExtension,
  isPdfExtension,
} from '../utils/designStorage';

interface DesignPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  customerName: string;
  designFile: DesignFileMeta | null;
  getAuthToken: () => Promise<string>;
  onNotify?: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const DesignPreviewModal: React.FC<DesignPreviewModalProps> = ({
  isOpen,
  onClose,
  orderId,
  customerName,
  designFile,
  getAuthToken,
  onNotify,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [missingFile, setMissingFile] = useState(false);

  useEffect(() => {
    if (!isOpen || !designFile) {
      setObjectUrl(null);
      setMissingFile(false);
      return;
    }

    let activeUrl: string | null = null;
    let cancelled = false;

    setLoading(true);
    setMissingFile(false);

    fetchAdminDesignBlob(designFile.fileId, getAuthToken)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setMissingFile(true);
          setObjectUrl(null);
        } else {
          activeUrl = URL.createObjectURL(blob);
          setObjectUrl(activeUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMissingFile(true);
          setObjectUrl(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [isOpen, designFile, getAuthToken]);

  if (!isOpen || !designFile) return null;

  const isImage = isImageExtension(designFile.extension);
  const isPdf = isPdfExtension(designFile.extension);

  const handleDownload = async () => {
    try {
      const ok = await downloadAdminDesignFile(designFile, getAuthToken);
      if (ok) {
        onNotify?.(`Mengunduh file desain "${designFile.fileName}"`, 'success');
      } else {
        onNotify?.('File desain tidak ditemukan di server.', 'error');
      }
    } catch {
      onNotify?.('Gagal mengunduh file desain dari server.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] text-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-blue-900 text-white shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">
              Preview File Desain &mdash; Pesanan #{orderId}
            </h3>
            <p className="text-[11px] text-blue-200 truncate">
              {customerName} &bull; {designFile.fileName} ({formatFileSize(designFile.fileSize)})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-900 bg-white hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh File</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-blue-200 hover:text-white rounded-lg cursor-pointer"
              aria-label="Tutup preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50 flex flex-col items-center justify-center min-h-[300px]">
          {loading ? (
            <p className="text-xs text-slate-500">Memuat file desain dari server...</p>
          ) : missingFile || !objectUrl ? (
            <div className="max-w-md text-center space-y-2 p-6 bg-white rounded-xl border border-rose-200">
              <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
              <p className="text-sm font-bold text-slate-900">File Tidak Tersedia</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                File desain tidak ditemukan atau gagal dimuat dari server. Silakan muat ulang halaman atau hubungi pelanggan.
              </p>
            </div>
          ) : isImage ? (
            <div className="w-full flex flex-col items-center gap-3">
              <img
                src={objectUrl}
                alt={designFile.fileName}
                className="max-h-[60vh] w-auto object-contain rounded-xl border border-slate-200 bg-white shadow-xs"
              />
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                {designFile.fileName} &bull; {formatFileSize(designFile.fileSize)}
              </span>
            </div>
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={designFile.fileName}
              className="w-full h-[62vh] rounded-xl border border-slate-200 bg-white"
            />
          ) : (
            <div className="max-w-md text-center space-y-3 p-6 bg-white rounded-xl border border-slate-200">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center mx-auto font-mono font-bold text-xs uppercase">
                .{designFile.extension}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{designFile.fileName}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Ukuran: {formatFileSize(designFile.fileSize)} &bull; Format desain vektor/master (.{designFile.extension.toUpperCase()})
                </p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Format <span className="font-semibold">.{designFile.extension.toUpperCase()}</span> tidak dapat dipratinjau langsung di browser. Silakan unduh file untuk membukanya di aplikasi desain Anda.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh File Desain</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-white flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            <span>Tipe: {designFile.extension.toUpperCase()}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
