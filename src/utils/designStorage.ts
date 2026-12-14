import { DesignFileMeta } from '../types';

export const ALLOWED_DESIGN_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'ai', 'psd', 'cdr'] as const;
export const MAX_DESIGN_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

export function isImageExtension(ext: string): boolean {
  return ['jpg', 'jpeg', 'png'].includes(ext.toLowerCase());
}

export function isPdfExtension(ext: string): boolean {
  return ext.toLowerCase() === 'pdf';
}

export function isPreviewSupported(ext: string): boolean {
  return isImageExtension(ext) || isPdfExtension(ext);
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateDesignFile(file: File): {
  valid: boolean;
  error?: string;
  extension: string;
} {
  const extension = getFileExtension(file.name);
  if (
    !ALLOWED_DESIGN_EXTENSIONS.includes(
      extension as (typeof ALLOWED_DESIGN_EXTENSIONS)[number]
    )
  ) {
    return {
      valid: false,
      extension,
      error: `Format file ".${extension || 'tidak dikenal'}" tidak didukung. Gunakan PDF, JPG, JPEG, PNG, AI, PSD, atau CDR.`,
    };
  }

  if (file.size > MAX_DESIGN_FILE_SIZE) {
    return {
      valid: false,
      extension,
      error: `Ukuran file (${formatFileSize(file.size)}) melebihi batas maksimal 20 MB.`,
    };
  }

  return { valid: true, extension };
}

export async function uploadDesignFileToServer(file: File): Promise<DesignFileMeta> {
  const response = await fetch('/api/public/design-files', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name),
      'x-file-type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!response.ok) {
    let message = 'Gagal mengunggah file desain ke server.';
    try {
      const data = await response.json();
      if (data?.error) message = data.error;
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(message);
  }

  return (await response.json()) as DesignFileMeta;
}

export async function fetchAdminDesignBlob(
  fileId: string,
  getAuthToken: () => Promise<string>
): Promise<Blob | null> {
  const token = await getAuthToken();
  if (!token) return null;

  const response = await fetch(`/api/admin/design-files/${encodeURIComponent(fileId)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error('Gagal mengambil file desain dari server.');
  }

  return await response.blob();
}

export async function downloadAdminDesignFile(
  meta: DesignFileMeta,
  getAuthToken: () => Promise<string>
): Promise<boolean> {
  const blob = await fetchAdminDesignBlob(meta.fileId, getAuthToken);
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = meta.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
