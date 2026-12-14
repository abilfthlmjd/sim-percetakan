import { ArrowRight, Clock, MapPin, Phone, Printer, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRupiah } from '../lib/api';
import type { ProdukJasa, StoreBankInfo } from '../types/printing';

interface PublicStorefrontProps {
  products: ProdukJasa[];
  loadingProducts: boolean;
  storeInfo: StoreBankInfo | null;
  onSelectProduct: (product: ProdukJasa) => void;
  onOpenQuickOrder: () => void;
  onGoToTrack: () => void;
}

export function PublicStorefront({
  products,
  loadingProducts,
  storeInfo,
  onSelectProduct,
  onOpenQuickOrder,
  onGoToTrack,
}: PublicStorefrontProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [heroFailed, setHeroFailed] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.kategori)));
    return ['Semua', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== 'Semua' && p.kategori !== selectedCategory) return false;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        return (
          p.nama.toLowerCase().includes(q) ||
          p.deskripsi.toLowerCase().includes(q) ||
          p.kategori.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery]);

  const workflowSteps = [
    {
      num: '01',
      title: 'Pilih Layanan Cetak',
      desc: 'Tentukan produk cetak atau fotokopi beserta ukuran, jenis kertas, dan finishing.',
    },
    {
      num: '02',
      title: 'Unggah File & Kirim',
      desc: 'Isi nama dan nomor WhatsApp aktif lalu unggah desain tanpa perlu mendaftar akun.',
    },
    {
      num: '03',
      title: 'Terima Kode Unik',
      desc: 'Dapatkan kode pesanan otomatis dan unggah bukti transfer jika membayar non-tunai.',
    },
    {
      num: '04',
      title: 'Pantau Produksi',
      desc: 'Lacak status pengerjaan dari antrian hingga siap diambil lewat halaman Cek Pesanan.',
    },
  ];

  return (
    <div className="space-y-20 pb-16">
      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium text-[#1D4ED8]">
                Percetakan &amp; Fotokopi Profesional · Pemesanan Online Tanpa Akun
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#141619] tracking-tight leading-[1.12] text-balance">
                Cetak Dokumen, Spanduk, dan Media Promosi Lebih Cepat
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Pesan layanan cetak langsung dari ponsel atau komputer Anda. Unggah file desain, lihat estimasi biaya secara transparan, dan pantau status pengerjaan produksi menggunakan kode pesanan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-8">
              <button
                type="button"
                onClick={onOpenQuickOrder}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Pesan Cetak Sekarang
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onGoToTrack}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#141619] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Cek Status Pesanan
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] lg:h-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              {!heroFailed ? (
                <img
                  src="/src/assets/images/hero_printing_studio_1795478650762.jpg"
                  alt="Workshop percetakan dan fotokopi KANAN COPYING & PRINTING"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-8 text-center">
                  <Printer className="w-10 h-10 mb-3 text-slate-400" />
                  <p className="font-display font-semibold text-slate-700">
                    KANAN COPYING &amp; PRINTING
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4-Column Workflow Strip Below Hero */}
        <div
          id="alur-pesan"
          className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {workflowSteps.map((step) => (
            <div key={step.num} className="space-y-1.5">
              <span className="font-mono text-xs font-semibold text-[#1D4ED8]">{step.num}</span>
              <h2 className="font-display font-semibold text-base text-[#141619]">
                {step.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. PRODUCT & SERVICE CATALOG */}
      <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-medium text-[#1D4ED8] mb-1">Katalog Layanan Toko</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141619] tracking-tight">
              Daftar Produk &amp; Jasa Cetak
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari layanan cetak..."
                aria-label="Cari produk atau jasa cetak"
                className="pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 w-full sm:w-64"
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Filter kategori">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#141619] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-slate-200 rounded w-1/3" />
                  <div className="h-5 bg-slate-200 rounded w-2/3" />
                  <div className="h-10 bg-slate-100 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
            <Printer className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="font-display font-semibold text-base text-[#141619]">
              Produk Tidak Ditemukan
            </h3>
            <p className="text-sm text-slate-600">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Semua');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium text-[#1D4ED8] border border-[#1D4ED8] rounded-lg hover:bg-blue-50"
            >
              Tampilkan Semua Produk
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const imgError = failedImages[product.id];
              return (
                <article
                  key={product.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      {!imgError && product.gambar_url ? (
                        <img
                          src={product.gambar_url}
                          alt={product.nama}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                          <Printer className="w-8 h-8 mb-2" />
                          <span className="text-xs">{product.nama}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{product.kategori}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.estimasi_pengerjaan}</span>
                      </div>
                      <h3 className="font-display font-semibold text-lg text-[#141619] leading-snug">
                        {product.nama}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {product.deskripsi}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <div>
                      <span className="block text-[11px] text-slate-500">Mulai dari</span>
                      <span className="font-mono font-semibold text-base text-[#141619] tabular-nums">
                        {formatRupiah(product.harga_dasar)}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          / {product.satuan}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Pesan Layanan
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. STORE & PAYMENT INFORMATION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-medium text-[#1D4ED8]">Lokasi &amp; Operasional Toko</p>
            <h2 className="font-display text-2xl font-bold text-[#141619]">
              KANAN COPYING &amp; PRINTING
            </h2>
            <div className="space-y-3 text-sm text-slate-600 pt-1">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>{storeInfo?.alamat_toko || 'Jl. Raya Pendidikan No. 48, Ruko Kanan Blok B'}</span>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>{storeInfo?.jam_operasional || 'Senin – Sabtu, 07.30 – 21.00 WIB'}</span>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span className="font-mono tabular-nums">
                  +{storeInfo?.no_whatsapp_toko || '6281234567890'}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4 lg:border-l lg:border-slate-200 lg:pl-8">
            <p className="text-xs font-medium text-[#1D4ED8]">Informasi Pembayaran Resmi</p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pembayaran dapat dilakukan melalui transfer bank, QRIS toko, maupun tunai saat pengambilan pesanan. Setelah transfer, unggah bukti pembayaran melalui halaman Cek Pesanan agar diverifikasi kasir.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {(storeInfo?.rekening_bank || []).slice(0, 2).map((rek, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-[#FAF9F6] border border-slate-200">
                  <p className="text-xs font-semibold text-slate-900">{rek.bank}</p>
                  <p className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums mt-1">
                    {rek.nomor}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">a.n. {rek.atas_nama}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
