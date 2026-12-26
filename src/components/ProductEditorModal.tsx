import { ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ART_TEMPLATES, getBulkEstimate } from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressProductImage, isValidImageSrc } from '../lib/media';
import {
  formatINR,
  LIMITS,
  sanitizeId,
  type CraftProduct,
} from '../types';
import { CraftArtwork } from './CraftArtwork';

interface ProductEditorModalProps {
  product: CraftProduct | null;
  customDataUrl?: string;
  collections: string[];
  onCreateCollection: (name: string) => Promise<void>;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function ProductEditorModal({
  product,
  customDataUrl,
  collections,
  onCreateCollection,
  onClose,
  onSaved,
}: ProductEditorModalProps) {
  const isNew = !product;
  const [title, setTitle] = useState(product?.title || '');
  const [category, setCategory] = useState<string>(product?.category || collections[0] || 'DIY Kits');
  const [showNewCol, setShowNewCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [price, setPrice] = useState(String(product?.price ?? 799));
  const [stock, setStock] = useState(String(product?.stock ?? 15));
  const [artKey, setArtKey] = useState(product?.artKey || ART_TEMPLATES[0].key);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl || '');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string>(customDataUrl || '');
  const [removeUploadedPhoto, setRemoveUploadedPhoto] = useState(false);
  const [shortDescription, setShortDescription] = useState(product?.shortDescription || '');
  const [description, setDescription] = useState(product?.description || '');
  const [includesText, setIncludesText] = useState((product?.includes || []).join('\n'));
  const [materials, setMaterials] = useState(product?.materials || '');
  const [dimensions, setDimensions] = useState(product?.dimensions || '');
  const [leadTime, setLeadTime] = useState(product?.leadTime || 'Ships in 2–3 business days');
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? true);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [dragOver, setDragOver] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  const processFile = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const compressed = await compressProductImage(file);
      setUploadedDataUrl(compressed);
      setRemoveUploadedPhoto(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process that image.');
    } finally {
      setCompressing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAddInlineCollection = async () => {
    const clean = newColName.trim().slice(0, 40);
    if (clean.length < 2) return;
    try {
      await onCreateCollection(clean);
      setCategory(clean);
      setNewColName('');
      setShowNewCol(false);
    } catch {
      setErrorMsg('Could not create collection.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedTitle = title.trim();
    const numericPrice = Number(price);
    const numericStock = Math.max(0, Math.floor(Number(stock) || 0));
    const trimmedCategory = category.trim().slice(0, 40);

    if (trimmedTitle.length < 2) {
      setErrorMsg('Please enter a product name.');
      return;
    }
    if (trimmedCategory.length < 2) {
      setErrorMsg('Please choose or create a collection.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Please enter a valid price greater than 0.');
      return;
    }
    if (shortDescription.trim().length < 4) {
      setErrorMsg('Please enter a brief one-line description.');
      return;
    }
    if (imageUrl.trim() && !isValidImageSrc(imageUrl.trim())) {
      setErrorMsg('Image URL must start with https://, http://, or /.');
      return;
    }

    setSaving(true);
    try {
      const prodId = product
        ? sanitizeId(product.id)
        : sanitizeId(`prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

      const includesList = includesText
        .split('\n')
        .map((s) => s.trim().slice(0, 140))
        .filter(Boolean)
        .slice(0, 10);

      const basePayload: Record<string, unknown> = {
        title: trimmedTitle.slice(0, LIMITS.TITLE_MAX),
        category: trimmedCategory,
        artKey: sanitizeId(artKey) || 'floral_bust_kit',
        price: Math.round(numericPrice),
        shortDescription: shortDescription.trim().slice(0, LIMITS.SHORT_DESC_MAX),
        description: (description.trim() || shortDescription.trim()).slice(0, LIMITS.DESC_MAX),
        includes: includesList,
        materials: materials.trim().slice(0, 200),
        dimensions: dimensions.trim().slice(0, 120),
        stock: numericStock,
        isFeatured,
        leadTime: leadTime.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (imageUrl.trim()) {
        basePayload.imageUrl = imageUrl.trim().slice(0, 500);
      }

      const batch = writeBatch(db);
      const prodRef = doc(db, 'products', prodId);

      if (isNew || product?.isDefaultSeed) {
        batch.set(prodRef, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.update(prodRef, basePayload);
      }

      if (uploadedDataUrl && !removeUploadedPhoto) {
        batch.set(doc(db, 'productImages', prodId), {
          productId: prodId,
          dataUrl: uploadedDataUrl,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      if (removeUploadedPhoto && customDataUrl) {
        await deleteDoc(doc(db, 'productImages', prodId)).catch(() => {});
      }

      onSaved(isNew ? `Added "${trimmedTitle}" to ${trimmedCategory}.` : `Updated "${trimmedTitle}".`);
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'products');
      } catch {
        setErrorMsg('Could not save changes. Make sure you are signed in as the studio owner.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!product || product.isDefaultSeed) return;
    setSaving(true);
    try {
      await deleteDoc(doc(db, 'products', product.id));
      if (customDataUrl) {
        await deleteDoc(doc(db, 'productImages', product.id)).catch(() => {});
      }
      onSaved(`Removed "${product.title}" from your shop.`);
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
      } catch {
        setErrorMsg('Unable to delete this product.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClearImageUrl = async () => {
    setImageUrl('');
    if (product && !product.isDefaultSeed) {
      await setDoc(
        doc(db, 'products', product.id),
        { imageUrl: '', updatedAt: serverTimestamp() },
        { merge: true }
      ).catch(() => {});
    }
  };

  const selectableCollections = Array.from(new Set([...collections, category].filter(Boolean)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Add Product' : 'Edit Product'}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="bg-card border-2 border-[#50B3FF] rounded-[1rem] max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl animate-fade-up"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-oat flex items-center justify-between sticky top-0 bg-paper z-10">
          <h2 className="font-display text-2xl font-semibold text-ink">
            {isNew ? 'Add new item' : 'Edit photo, price & collection'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-clay hover:text-ink cursor-pointer"
            aria-label="Close editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Photo uploader */}
          <div className="md:col-span-5 space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                void processFile(dropped);
              }}
              onClick={() => fileRef.current?.click()}
              className={`aspect-[4/3] w-full bg-linen border overflow-hidden cursor-pointer transition-colors ${
                dragOver ? 'border-sage ring-2 ring-sage/30' : 'border-oat'
              }`}
              title="Click or drop a product photo here"
            >
              <CraftArtwork
                imageUrl={imageUrl.trim() || undefined}
                customDataUrl={!removeUploadedPhoto && uploadedDataUrl ? uploadedDataUrl : undefined}
                alt={title || 'Product preview'}
                placeholderLabel="Drop photo or click to upload"
              />
            </div>
            <p className="text-[11px] text-clay text-center">
              Click or drag & drop a JPG, PNG, or WebP photo onto the frame above.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                void processFile(e.target.files?.[0]);
              }}
              className="hidden"
            />

            <button
              type="button"
              disabled={compressing}
              onClick={() => fileRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-sage text-white text-sm font-medium hover:bg-sage-deep transition-colors cursor-pointer rounded-sm"
            >
              <Upload className="w-4 h-4" />
              {compressing ? 'Preparing photo...' : uploadedDataUrl && !removeUploadedPhoto ? 'Replace Photo' : 'Upload Photo from Device'}
            </button>

            {uploadedDataUrl && !removeUploadedPhoto ? (
              <button
                type="button"
                onClick={() => {
                  setUploadedDataUrl('');
                  setRemoveUploadedPhoto(true);
                }}
                className="w-full text-xs text-rust hover:underline cursor-pointer"
              >
                Remove uploaded photo
              </button>
            ) : null}

            <div className="pt-2">
              <label className="block text-xs font-medium text-clay mb-1">
                Or paste a photo URL
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={500}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or /assets/..."
                  className="flex-1 min-w-0 px-3 py-2 border border-oat bg-card text-xs text-ink rounded-sm focus:outline-none focus:border-sage"
                />
                {imageUrl ? (
                  <button
                    type="button"
                    onClick={handleClearImageUrl}
                    className="px-2.5 border border-oat text-xs text-clay hover:text-ink cursor-pointer rounded-sm"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right: Fields */}
          <div className="md:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Product Name</label>
              <input
                type="text"
                required
                maxLength={LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Jungle Animals DIY Painting Kit"
                className="w-full px-3.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-sage"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Price (₹ INR)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={500000}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2.5 border border-oat bg-card text-sm text-ink font-mono tabular-nums rounded-sm focus:outline-none focus:border-sage"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Stock Qty</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={10000}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3 py-2.5 border border-oat bg-card text-sm text-ink font-mono tabular-nums rounded-sm focus:outline-none focus:border-sage"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-semibold text-ink mb-1">Collection</label>
                <select
                  value={category}
                  onChange={(e) => {
                    if (e.target.value === '__new__') {
                      setShowNewCol(true);
                    } else {
                      setCategory(e.target.value);
                    }
                  }}
                  className="w-full px-2.5 py-2.5 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-sage"
                >
                  {selectableCollections.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="__new__">+ New collection...</option>
                </select>
              </div>
            </div>

            {Number(price) > 0 ? (
              <p className="text-[11px] text-clay tabular-nums">
                Auto bulk preview: 15+ pcs{' '}
                <strong className="text-ink">{formatINR(getBulkEstimate(Number(price), 15).unitPrice)}</strong>
                <span aria-hidden="true"> · </span>
                50+ pcs{' '}
                <strong className="text-ink">{formatINR(getBulkEstimate(Number(price), 50).unitPrice)}</strong>
                <span aria-hidden="true"> · </span>
                100+ pcs{' '}
                <strong className="text-ink">{formatINR(getBulkEstimate(Number(price), 100).unitPrice)}</strong>
              </p>
            ) : null}

            {showNewCol ? (
              <div className="flex items-center gap-2 p-3 border border-sage/40 bg-sage-soft rounded-sm">
                <input
                  type="text"
                  maxLength={40}
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="e.g., Festive Diyas, Return Gifts"
                  className="flex-1 px-3 py-1.5 border border-oat bg-card text-xs text-ink rounded-sm"
                />
                <button
                  type="button"
                  onClick={handleAddInlineCollection}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-sage text-white text-xs font-medium rounded-sm cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewCol(false)}
                  className="text-xs text-clay hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Short Summary</label>
              <input
                type="text"
                required
                maxLength={LIMITS.SHORT_DESC_MAX}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="One clear line shown below the title"
                className="w-full px-3.5 py-2 border border-oat bg-card text-sm text-ink rounded-sm focus:outline-none focus:border-sage"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Full Description</label>
              <textarea
                rows={3}
                maxLength={LIMITS.DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share what makes this handmade item special..."
                className="w-full px-3.5 py-2 border border-oat bg-card text-sm text-ink rounded-sm resize-none focus:outline-none focus:border-sage"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                What is included (one item per line)
              </label>
              <textarea
                rows={3}
                value={includesText}
                onChange={(e) => setIncludesText(e.target.value)}
                placeholder={'3x Hand-cast figurines\n6x Watercolor pots\n2x Detail brushes'}
                className="w-full px-3.5 py-2 border border-oat bg-card text-xs text-ink rounded-sm resize-none focus:outline-none focus:border-sage"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={200}
                value={materials}
                onChange={(e) => setMaterials(e.target.value)}
                placeholder="Materials (e.g., Plaster, watercolors)"
                className="w-full px-3 py-2 border border-oat bg-card text-xs text-ink rounded-sm"
              />
              <input
                type="text"
                maxLength={120}
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="Size (e.g., 7–9 cm each)"
                className="w-full px-3 py-2 border border-oat bg-card text-xs text-ink rounded-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-sage"
                />
                Feature on Home Page
              </label>
              <input
                type="text"
                maxLength={80}
                value={leadTime}
                onChange={(e) => setLeadTime(e.target.value)}
                placeholder="Lead time"
                className="w-full sm:w-48 px-3 py-1.5 border border-oat bg-card text-xs text-ink rounded-sm"
              />
            </div>

            {errorMsg ? <p className="text-xs text-rust font-medium">{errorMsg}</p> : null}
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-oat bg-linen flex flex-wrap items-center justify-between gap-3">
          {!isNew && !product?.isDefaultSeed ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rust hover:underline cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete Item
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-clay">
              <ImagePlus className="w-3.5 h-3.5" />
              Photos auto-compress for fast loading
            </span>
          )}

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-clay hover:text-ink cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="px-6 py-2.5 bg-sage text-white text-sm font-medium rounded-sm hover:bg-sage-deep disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Item'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
