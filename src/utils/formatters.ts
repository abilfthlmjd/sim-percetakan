export const formatRupiah = (amount: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount).replace(/\s+/g, '');
};

export const formatTanggal = (dateStr: string): string => {
  if (!dateStr) return '-';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const date = new Date(year, month, day);
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date);
    }
    return dateStr;
  } catch {
    return dateStr;
  }
};

export const getStatusPesananStyle = (status: string): { bg: string; text: string; dot: string } => {
  switch (status) {
    case 'Menunggu Konfirmasi':
      return { bg: 'bg-amber-50 text-amber-800 border border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' };
    case 'Baru':
      return { bg: 'bg-blue-50 text-blue-700 border border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500' };
    case 'Diproses':
      return { bg: 'bg-amber-50 text-amber-800 border border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' };
    case 'Dalam Produksi':
      return { bg: 'bg-blue-50 text-blue-700 border border-blue-200', text: 'text-blue-700', dot: 'bg-blue-600' };
    case 'Selesai':
      return { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-600' };
    case 'Diambil':
      return { bg: 'bg-emerald-100 text-emerald-800 border border-emerald-300', text: 'text-emerald-800', dot: 'bg-emerald-700' };
    case 'Dibatalkan':
      return { bg: 'bg-rose-50 text-rose-700 border border-rose-200', text: 'text-rose-700', dot: 'bg-rose-600' };
    default:
      return { bg: 'bg-slate-100 text-slate-700 border border-slate-200', text: 'text-slate-700', dot: 'bg-slate-400' };
  }
};

export const getStatusPembayaranStyle = (status: string): { bg: string; text: string } => {
  switch (status) {
    case 'Lunas':
      return { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200', text: 'text-emerald-700' };
    case 'DP':
      return { bg: 'bg-amber-50 text-amber-800 border border-amber-200', text: 'text-amber-800' };
    case 'Belum Lunas':
      return { bg: 'bg-rose-50 text-rose-700 border border-rose-200', text: 'text-rose-700' };
    default:
      return { bg: 'bg-slate-100 text-slate-700 border border-slate-200', text: 'text-slate-700' };
  }
};

export const getStatusProduksiStyle = (status: string): { bg: string; text: string; step: number } => {
  switch (status) {
    case 'Menunggu':
      return { bg: 'bg-amber-50 text-amber-800 border border-amber-200', text: 'text-amber-800', step: 1 };
    case 'Sedang Diproduksi':
      return { bg: 'bg-blue-50 text-blue-700 border border-blue-200', text: 'text-blue-700', step: 2 };
    case 'Finishing':
      return { bg: 'bg-indigo-50 text-indigo-700 border border-indigo-200', text: 'text-indigo-700', step: 3 };
    case 'Selesai':
      return { bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200', text: 'text-emerald-700', step: 4 };
    default:
      return { bg: 'bg-slate-100 text-slate-700 border border-slate-200', text: 'text-slate-700', step: 0 };
  }
};

export const exportToCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const csvContent = [
    headers.join(','),
    ...rows.map(row =>
      row
        .map(field => {
          const stringVal = String(field ?? '').replace(/"/g, '""');
          return `"${stringVal}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
