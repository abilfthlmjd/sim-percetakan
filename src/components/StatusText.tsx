import type {
  StatusPembayaran,
  StatusPesanan,
  StatusProduksi,
  StatusVerifikasiPembayaran,
} from '../types/printing';

export function OrderStatusText({ status }: { status: StatusPesanan }) {
  const colorMap: Record<StatusPesanan, string> = {
    Baru: 'text-[#1D4ED8]',
    Diproses: 'text-amber-700',
    Selesai: 'text-emerald-700',
    Dibatalkan: 'text-red-700',
  };

  return (
    <span className={`font-medium text-sm whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}

export function PaymentStatusText({ status }: { status: StatusPembayaran }) {
  const colorMap: Record<StatusPembayaran, string> = {
    'Belum Lunas': 'text-red-700',
    DP: 'text-amber-700',
    Lunas: 'text-emerald-700',
  };

  return (
    <span className={`font-medium text-sm whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}

export function ProductionStatusText({ status }: { status: StatusProduksi }) {
  const colorMap: Record<StatusProduksi, string> = {
    Antrian: 'text-slate-600',
    'Sedang Dikerjakan': 'text-[#1D4ED8]',
    Finishing: 'text-amber-700',
    'Siap Diambil': 'text-emerald-700',
  };

  return (
    <span className={`font-medium text-sm whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}

export function VerificationStatusText({ status }: { status: StatusVerifikasiPembayaran }) {
  const colorMap: Record<StatusVerifikasiPembayaran, string> = {
    Menunggu: 'text-amber-700',
    Terverifikasi: 'text-emerald-700',
    Ditolak: 'text-red-700',
  };

  return (
    <span className={`font-medium text-xs whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}
