import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STUDIO_IMAGE_OPTIONS } from '../../data/media';

export function AdminCategories() {
  const { state, saveCategory, deleteCategory, addSubcategory, deleteSubcategory } = useStore();
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState<string>(STUDIO_IMAGE_OPTIONS[1].url);
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  const handleAddCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const slug = catName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    saveCategory({
      name: catName.trim(),
      slug,
      description: catDesc.trim() || 'Handcrafted in small batches at our Vermont studio.',
      image: catImage,
      accentNote: 'Small-batch studio collection',
      subcategories: [],
    });
    setCatName('');
    setCatDesc('');
  };

  const handleAddSub = (categoryId: string) => {
    const raw = (subInputs[categoryId] || '').trim();
    if (!raw) return;
    const slug = raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    addSubcategory(categoryId, {
      name: raw,
      slug,
      description: 'Curated handmade pieces from this discipline.',
    });
    setSubInputs((prev) => ({ ...prev, [categoryId]: '' }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-[#292D2A]">
          Categories &amp; Subcategories
        </h2>
        <p className="text-xs text-[#565A54]">
          Changes immediately update the public storefront filters, navigation, and product editor.
        </p>
      </div>

      {/* Add new category */}
      <form
        onSubmit={handleAddCategory}
        className="bg-white border border-[#E8DAC8] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs"
      >
        <div className="md:col-span-3">
          <label className="block text-[#565A54] mb-1">New Category Name *</label>
          <input
            type="text"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="e.g. Wood & Carving"
            className="w-full px-3 py-2 border border-[#D6C3AC]"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-[#565A54] mb-1">Description</label>
          <input
            type="text"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Short editorial summary..."
            className="w-full px-3 py-2 border border-[#D6C3AC]"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[#565A54] mb-1">Image</label>
          <select
            value={catImage}
            onChange={(e) => setCatImage(e.target.value)}
            className="w-full px-3 py-2 border border-[#D6C3AC]"
          >
            {STUDIO_IMAGE_OPTIONS.map((o) => (
              <option key={o.url} value={o.url}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 font-medium bg-[#245C45] text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Existing Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.categories.map((cat) => {
          const itemCount = state.products.filter((p) => p.categoryId === cat.id).length;
          return (
            <div key={cat.id} className="bg-white border border-[#E8DAC8] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-10 object-cover bg-[#F0E4D5] shrink-0"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-[#292D2A]">{cat.name}</h3>
                    <p className="text-xs text-[#6F726C] tabular-nums">
                      {itemCount} product(s) · {cat.subcategories.length} subcategories
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCategory(cat.id)}
                  title="Delete category"
                  className="p-1 text-[#6F726C] hover:text-[#962828]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <ul className="divide-y divide-[#E8DAC8] border-y border-[#E8DAC8]">
                {cat.subcategories.map((sub) => (
                  <li key={sub.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="text-[#292D2A]">{sub.name}</span>
                    <button
                      type="button"
                      onClick={() => deleteSubcategory(cat.id, sub.id)}
                      className="text-[#6F726C] hover:text-[#962828]"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={subInputs[cat.id] || ''}
                  onChange={(e) =>
                    setSubInputs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                  }
                  placeholder="Add subcategory name..."
                  className="flex-1 px-3 py-1.5 text-xs border border-[#D6C3AC]"
                />
                <button
                  type="button"
                  onClick={() => handleAddSub(cat.id)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#292D2A] text-white"
                >
                  Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
