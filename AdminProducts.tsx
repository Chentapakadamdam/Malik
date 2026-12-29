import { useState, type FormEvent } from 'react';
import { Copy, Edit2, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STUDIO_IMAGE_OPTIONS } from '../../data/media';
import type { GiftOccasion, Product, ProductStatus } from '../../types/store';
import { formatMoney } from '../../components/ui/IconHelpers';

const OCCASION_LIST: GiftOccasion[] = [
  'Housewarming',
  'Wedding',
  'Birthday',
  'Thank You',
  'Anniversary',
  'Self-Care',
];

export function AdminProducts() {
  const {
    state,
    supabaseReady,
    saveProduct,
    deleteProduct,
    duplicateProduct,
    adjustProductStock,
    uploadAndAttachProductImage,
    deleteProductImageRecord,
    setPrimaryProductImage,
  } = useStore();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  // Editor state
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id || '');
  const [subcategoryId, setSubcategoryId] = useState(
    state.categories[0]?.subcategories[0]?.id || ''
  );
  const [price, setPrice] = useState('48');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('20');
  const [status, setStatus] = useState<ProductStatus>('Active');
  const [kicker, setKicker] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [materials, setMaterials] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [careInstructions, setCareInstructions] = useState('');
  const [image, setImage] = useState<string>(STUDIO_IMAGE_OPTIONS[0].url);
  const [personalizable, setPersonalizable] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [occasions, setOccasions] = useState<GiftOccasion[]>(['Housewarming']);

  const filtered = state.products.filter((p) => {
    if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openNew = () => {
    const firstCat = state.categories[0];
    setEditId(undefined);
    setName('');
    setSku(`AM-NEW-${Math.floor(100 + Math.random() * 899)}`);
    setCategoryId(firstCat?.id || '');
    setSubcategoryId(firstCat?.subcategories[0]?.id || '');
    setPrice('13500');
    setCompareAtPrice('');
    setStock('15');
    setStatus('Active');
    setKicker('');
    setShortDescription('');
    setDescription('');
    setMaterials('Natural studio clay, mineral glaze');
    setDimensions('4 in × 4 in');
    setCareInstructions('Hand wash recommended');
    setImage(STUDIO_IMAGE_OPTIONS[1].url);
    setPersonalizable(false);
    setFeatured(false);
    setOccasions(['Housewarming']);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditId(p.id);
    setName(p.name);
    setSku(p.sku);
    setCategoryId(p.categoryId);
    setSubcategoryId(p.subcategoryId);
    setPrice(String(p.price));
    setCompareAtPrice(p.compareAtPrice ? String(p.compareAtPrice) : '');
    setStock(String(p.stock));
    setStatus(p.status);
    setKicker(p.kicker || '');
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setMaterials(p.materials.join(', '));
    setDimensions(p.dimensions);
    setCareInstructions(p.careInstructions);
    setImage(p.images[0] || STUDIO_IMAGE_OPTIONS[0].url);
    setPersonalizable(p.personalizable);
    setFeatured(p.featured);
    setOccasions(p.occasions);
    setModalOpen(true);
  };

  const selectedCatObj = state.categories.find((c) => c.id === categoryId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim()) return;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    setSaving(true);
    setUploadError('');
    try {
      const savedId = await saveProduct({
        id: editId,
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        slug,
        categoryId,
        subcategoryId: subcategoryId || selectedCatObj?.subcategories[0]?.id || '',
        price: Math.max(1, Number(price) || 0),
        compareAtPrice: compareAtPrice ? Number(compareAtPrice) : undefined,
        stock: Math.max(0, Number(stock) || 0),
        status,
        kicker: kicker.trim() || undefined,
        shortDescription: shortDescription.trim() || name.trim(),
        description: description.trim() || shortDescription.trim() || name.trim(),
        materials: materials
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
        dimensions: dimensions.trim() || 'Standard studio sizing',
        careInstructions: careInstructions.trim() || 'Handle with care',
        originNote: 'Crafted in our Brattleboro, Vermont studio.',
        occasions,
        images: [image],
        variants: [
          {
            id: `v-std-${Date.now().toString().slice(-4)}`,
            label: 'Standard Studio Edition',
            swatchHex: '#245C45',
            priceDelta: 0,
            stock: Math.max(0, Number(stock) || 0),
          },
        ],
        personalizable,
        featured,
        bestseller: false,
      });

      if (savedId && pendingFile) {
        setUploadingImage(true);
        await uploadAndAttachProductImage(savedId, pendingFile, name.trim(), true);
        setUploadingImage(false);
        setPendingFile(null);
      }

      if (savedId) {
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleImmediateUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    if (!supabaseReady) {
      setUploadError('Connect Supabase first to upload images to Storage.');
      return;
    }
    if (!editId) {
      // Queue for upload immediately after creating the new product record
      setPendingFile(file);
      return;
    }
    setUploadingImage(true);
    const uploaded = await uploadAndAttachProductImage(editId, file, name.trim(), false);
    setUploadingImage(false);
    if (uploaded) {
      setImage(uploaded.url);
    }
  };

  const editingProductImages = editId
    ? state.productImages.filter((img) => img.productId === editId)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl text-[#292D2A]">
            Products ({state.products.length})
          </h2>
          <p className="text-xs text-[#565A54]">
            Manage handmade SKUs, pricing, stock levels, and featured placement.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-white border border-[#D6C3AC]">
          <Search className="w-4 h-4 text-[#6F726C]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="flex-1 text-xs bg-transparent focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-[#D6C3AC]"
        >
          <option value="all">All categories</option>
          {state.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[720px]">
          <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
            <tr>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-3 font-medium">SKU</th>
              <th className="py-3 px-3 font-medium">Category</th>
              <th className="py-3 px-3 font-medium text-right">Price</th>
              <th className="py-3 px-3 font-medium text-right">Stock</th>
              <th className="py-3 px-3 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8DAC8]">
            {filtered.map((p) => {
              const cat = state.categories.find((c) => c.id === p.categoryId);
              return (
                <tr key={p.id} className="hover:bg-[#FFF8F0]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-9 object-cover bg-[#F0E4D5] shrink-0"
                      />
                      <span className="font-medium text-[#292D2A]">{p.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#565A54]">{p.sku}</td>
                  <td className="py-3 px-3 text-[#565A54]">{cat?.name || '—'}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-[#292D2A]">
                    {formatMoney(p.price)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <input
                      type="number"
                      min={0}
                      value={p.stock}
                      onChange={(e) => adjustProductStock(p.id, Number(e.target.value))}
                      aria-label={`Stock for ${p.name}`}
                      className={`w-16 px-2 py-1 text-right tabular-nums border ${
                        p.stock <= 10
                          ? 'border-[#E5B653] text-[#8C5A12] bg-[#FBF1D6]'
                          : 'border-[#D6C3AC] text-[#292D2A] bg-white'
                      }`}
                    />
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-medium ${
                        p.status === 'Active'
                          ? 'text-[#245C45]'
                          : p.status === 'Draft'
                            ? 'text-[#8C5A12]'
                            : 'text-[#6F726C]'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit"
                        className="p-1 text-[#565A54] hover:text-[#245C45]"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateProduct(p.id)}
                        title="Duplicate"
                        className="p-1 text-[#565A54] hover:text-[#292D2A]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(p.id)}
                        title="Delete"
                        className="p-1 text-[#565A54] hover:text-[#962828]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#292D2A]/45" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 bg-white border border-[#E8DAC8] w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8DAC8]">
              <h3 className="font-display text-xl text-[#292D2A]">
                {editId ? 'Edit Product' : 'Add New Handmade Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#565A54]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#565A54] mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">SKU *</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC] font-mono"
                />
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    const nextCat = state.categories.find((c) => c.id === e.target.value);
                    setCategoryId(e.target.value);
                    setSubcategoryId(nextCat?.subcategories[0]?.id || '');
                  }}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                >
                  {state.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Subcategory</label>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                >
                  {(selectedCatObj?.subcategories || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block text-[#565A54] mb-1">Price (PKR)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Compare-at (PKR)</label>
                  <input
                    type="number"
                    value={compareAtPrice}
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Stock Qty</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                >
                  <option>Active</option>
                  <option>Draft</option>
                  <option>Archived</option>
                </select>
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Fallback Studio Image</label>
                <select
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                >
                  {STUDIO_IMAGE_OPTIONS.map((opt) => (
                    <option key={opt.url} value={opt.url}>
                      {opt.label}
                    </option>
                  ))}
                  {!STUDIO_IMAGE_OPTIONS.some((opt) => opt.url === image) && image && (
                    <option value={image}>Uploaded Storage Image</option>
                  )}
                </select>
              </div>
              <div className="sm:col-span-2 p-3 bg-[#FFF8F0] border border-[#E8DAC8] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-[#292D2A]">Upload to Supabase Storage</p>
                    <p className="text-[11px] text-[#6F726C]">
                      Bucket: <span className="font-mono">product-images</span> (JPG, PNG, WebP, GIF · max 5 MB)
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#292D2A] text-white cursor-pointer hover:bg-[#245C45] transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? 'Uploading…' : 'Choose Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={uploadingImage}
                      onChange={(e) => {
                        void handleImmediateUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                {pendingFile && !editId && (
                  <p className="text-[11px] text-[#245C45]">
                    Queued for upload on save: <span className="font-mono">{pendingFile.name}</span>
                  </p>
                )}
                {uploadError && <p className="text-[11px] text-[#962828]">{uploadError}</p>}
                {editingProductImages.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {editingProductImages.map((imgRec) => (
                      <div key={imgRec.id} className="bg-white border border-[#E8DAC8] p-1.5 space-y-1">
                        <img
                          src={imgRec.url}
                          alt={imgRec.altText || name}
                          referrerPolicy="no-referrer"
                          className="w-full h-16 object-cover bg-[#F0E4D5]"
                        />
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <button
                            type="button"
                            onClick={() => void setPrimaryProductImage(imgRec.id, imgRec.productId)}
                            className={
                              imgRec.isPrimary
                                ? 'text-[#245C45] font-semibold'
                                : 'text-[#565A54] hover:text-[#292D2A]'
                            }
                          >
                            {imgRec.isPrimary ? 'Primary' : 'Set primary'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void deleteProductImageRecord(
                                imgRec.id,
                                imgRec.storagePath,
                                imgRec.productId
                              )
                            }
                            className="text-[#962828]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#565A54] mb-1">Short Description</label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#565A54] mb-1">Full Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Materials (comma-separated)</label>
                <input
                  type="text"
                  value={materials}
                  onChange={(e) => setMaterials(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-[#565A54] mb-1">Optional Kicker (e.g. Limited Batch)</label>
                <input
                  type="text"
                  value={kicker}
                  onChange={(e) => setKicker(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6C3AC]"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="accent-[#245C45]"
                  />
                  <span>Featured on homepage</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={personalizable}
                    onChange={(e) => setPersonalizable(e.target.checked)}
                    className="accent-[#245C45]"
                  />
                  <span>Personalizable</span>
                </label>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-[#565A54] mb-1">Occasions</span>
                <div className="flex flex-wrap gap-2">
                  {OCCASION_LIST.map((occ) => {
                    const active = occasions.includes(occ);
                    return (
                      <button
                        key={occ}
                        type="button"
                        onClick={() =>
                          setOccasions((prev) =>
                            prev.includes(occ) ? prev.filter((o) => o !== occ) : [...prev, occ]
                          )
                        }
                        className={`px-2.5 py-1 border ${
                          active
                            ? 'bg-[#245C45] border-[#245C45] text-white'
                            : 'bg-white border-[#D6C3AC] text-[#565A54]'
                        }`}
                      >
                        {occ}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E8DAC8]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-xs border border-[#D6C3AC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="px-5 py-2 text-xs font-medium bg-[#245C45] text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
