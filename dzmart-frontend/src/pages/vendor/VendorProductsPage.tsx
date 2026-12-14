import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { Package, Plus, Search, Trash2, RefreshCcw, Camera, Image as ImageIcon, CheckCircle, Layers, ChevronDown, Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { categoryLabel } from '../../lib/categories'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card, CardContent } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Badge } from '../../components/ui/badge'
import { EmptyState } from '../../components/ui/empty-state'

// المحرر الغني (Tiptap ~80KB) يُحمَّل عند فتح النموذج فقط — لا يدخل الحزمة الرئيسية
const RichTextEditor = lazy(() => import('../../components/ui/rich-text-editor'))

interface ProductDef {
  id: number
  name: string
  sku: string
  slug?: string
  mode: number
  category?: number | null
  description?: string
  description_format?: 'text' | 'html'
  attributes?: Record<string, string>
  primary_image?: { image_url: string } | null
}

interface QuantityTierDef {
  quantity: number
  price: string
  is_most_popular: boolean
}

interface SuppliedProduct {
  id: number
  sku: string
  selling_price: string
  cost_price?: number | null
  physical_count: number
  product: ProductDef
  quantity_tiers?: QuantityTierDef[]
}

// الحد الأقصى لعدد صور المنتج (مطابق لحد الباكند)
const MAX_IMAGES = 6

export default function VendorProductsPage() {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [suppliedProducts, setSuppliedProducts] = useState<SuppliedProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  // الصور الجديدة المختارة للرفع + الصورة الحالية (وضع التعديل فقط للمعاينة)
  const [newImages, setNewImages] = useState<{ file: File; preview: string }[]>([])
  const [existingImage, setExistingImage] = useState<string | null>(null)
  const [isVariable, setIsVariable] = useState(false)

  const [form, setForm] = useState({
    name: '',
    sku: '',
    slug: '',
    price: '',
    cost: '',
    stock: '10',
    category: '',
    description: '',
  })
  const [slugTouched, setSlugTouched] = useState(false)

  // اقتراح slug من الاسم: حروف لاتينية وأرقام وشرطات (Django SlugField لا يقبل العربية)
  const suggestSlug = (name: string) =>
    name.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-')

  const [categories, setCategories] = useState<{ id: number; name: string }[]>([])
  const [catOpen, setCatOpen] = useState(false)
  // عند تعديل منتج قائم — null يعني وضع الإضافة
  const [editingSp, setEditingSp] = useState<SuppliedProduct | null>(null)

  const [variations, setVariations] = useState<{name: string, sku: string, price: string, stock: string, color: string, size: string}[]>([])

  // عروض الكمية (باك العروض) — البائع يكتب الأسعار بيده
  const [tiersEnabled, setTiersEnabled] = useState(false)
  const [tiers, setTiers] = useState<{ quantity: string; price: string; is_most_popular: boolean }[]>([])
  const addTier = () => setTiers([...tiers, { quantity: '', price: '', is_most_popular: false }])
  const removeTier = (idx: number) => setTiers(tiers.filter((_, i) => i !== idx))
  const updateTier = (idx: number, patch: Partial<{ quantity: string; price: string; is_most_popular: boolean }>) =>
    setTiers(tiers.map((t, i) => i === idx ? { ...t, ...patch } : t))
  // بناء حقل tiers_input للخادم — يرفض الدرجات الفارغة
  const buildTiersInput = () => {
    if (!tiersEnabled) return []
    return tiers
      .filter(t => t.quantity && t.price)
      .map(t => ({ quantity: parseInt(t.quantity), price: t.price, is_most_popular: t.is_most_popular }))
  }

  useEffect(() => {
    fetchProducts()
    // التصنيفات من لوحة الإدارة
    api.get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results
        if (Array.isArray(list)) setCategories(list)
      })
      .catch(() => {})
  }, [])

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/suppliers/me/products/')
      setSuppliedProducts(Array.isArray(data) ? data : (data.results || []))
    } catch (err) {
      console.error('Error fetching products:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenModal = () => {
    setForm({ name: '', sku: '', slug: '', price: '', cost: '', stock: '10', category: '', description: '' })
    setSlugTouched(false)
    setCatOpen(false)
    setEditingSp(null)
    setIsVariable(false)
    setVariations([])
    setNewImages([])
    setExistingImage(null)
    setShowModal(true)
  }

  const handleEdit = (sp: SuppliedProduct) => {
    setEditingSp(sp)
    setCatOpen(false)
    setIsVariable(false)
    // الصورة الحالية كمعاينة — الملفات فارغة حتى يختار بدائل
    setExistingImage(sp.product.primary_image?.image_url || null)
    setNewImages([])
    setForm({
      name: sp.product.name,
      sku: sp.sku || sp.product.sku,
      slug: sp.product.slug || '',
      price: String(sp.selling_price),
      cost: sp.cost_price != null ? String(sp.cost_price) : '',
      stock: String(sp.physical_count),
      category: sp.product.category ? String(sp.product.category) : '',
      description: sp.product.description || '',
    })
    const existingTiers = (sp.quantity_tiers || [])
    setTiersEnabled(existingTiers.length > 0)
    setTiers(existingTiers.map(t => ({
      quantity: String(t.quantity), price: String(t.price), is_most_popular: t.is_most_popular,
    })))
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingSp(null)
  }

  const handleImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    e.target.value = '' // للسماح بإعادة اختيار نفس الملف
    // احترام الحد الأقصى — ما يتجاوزه يُتجاهل
    const remaining = Math.max(0, MAX_IMAGES - newImages.length)
    files.slice(0, remaining).forEach(file => {
      const reader = new FileReader()
      reader.onloadend = () => {
        setNewImages(prev => prev.length < MAX_IMAGES
          ? [...prev, { file, preview: reader.result as string }]
          : prev)
      }
      reader.readAsDataURL(file)
    })
  }

  const removeNewImage = (index: number) => {
    setNewImages(prev => prev.filter((_, i) => i !== index))
  }

  // رفع الصور بالتتابع — الأولى تصبح الرئيسية
  const uploadImages = async (productId: number) => {
    for (let i = 0; i < newImages.length; i++) {
      const fd = new FormData()
      fd.append('images', newImages[i].file)
      fd.append('is_primary', i === 0 ? 'true' : 'false')
      await api.post(`/products/${productId}/images/`, fd)
    }
  }

  const addVariationRow = () => {
    setVariations([...variations, { name: '', sku: '', price: '', stock: '10', color: '', size: '' }])
  }

  const removeVariationRow = (index: number) => {
    setVariations(variations.filter((_, i) => i !== index))
  }

  const updateVariation = (index: number, field: string, value: string) => {
    const newVars = [...variations]
    newVars[index] = { ...newVars[index], [field]: value }
    setVariations(newVars)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.category) {
      alert(t('vendorProd.categoryFirstError'))
      return
    }
    // فشل رفع الصور لا يُلغي حفظ المنتج — ننبّه فقط في النهاية
    let imageWarning = ''
    const safeUpload = async (productId: number) => {
      if (!newImages.length) return
      try {
        await uploadImages(productId)
      } catch {
        imageWarning = t('vendorProd.imageUploadFailed')
      }
    }
    try {
      // وضع التعديل: تحديث بيانات المنتج والسعر وضبط المخزون بالفرق
      if (editingSp) {
        await api.patch(`/products/${editingSp.product.id}/`, {
          name: form.name,
          sku: form.sku,
          category: form.category ? Number(form.category) : null,
          description: form.description,
          description_format: 'html',
        })
        await api.patch(`/supplied-products/${editingSp.id}/`, { selling_price: form.price, cost_price: form.cost || 0, tiers_input: buildTiersInput() })
        const delta = (parseInt(form.stock) || 0) - editingSp.physical_count
        if (delta !== 0) {
          await api.post(`/supplied-products/${editingSp.id}/adjust-stock/`, { delta })
        }
        if (newImages.length) await safeUpload(editingSp.product.id)
        closeModal()
        fetchProducts()
        if (imageWarning) alert(imageWarning)
        return
      }
      if (!isVariable) {
        // 1. Create Base Product (Normal)
        const prodRes = await api.post('/products/', {
          name: form.name,
          sku: form.sku,
          slug: form.slug.trim() || (form.sku.toLowerCase() + '-' + Date.now()),
          category: form.category ? Number(form.category) : null,
          description: form.description,
          description_format: 'html',
          mode: 1 // NORMAL
        })

        // 2. إنشاء سجل المخزون/السعر ثم ضبط الكمية من معرّف الاستجابة مباشرة
        const spRes = await api.post('/supplied-products/', {
          product_id: prodRes.data.id,
          sku: form.sku,
          selling_price: form.price,
          cost_price: form.cost || 0,
          tiers_input: buildTiersInput(),
        })
        await api.post(`/supplied-products/${spRes.data.id}/adjust-stock/`, { delta: parseInt(form.stock) || 0 })
        // رفع الصور المختارة إلى المنتج
        await safeUpload(prodRes.data.id)
        setShowModal(false)
        fetchProducts()
        if (imageWarning) alert(imageWarning)
      } else {
        // 1. Create Parent Product
        const parentRes = await api.post('/products/', {
          name: form.name,
          sku: form.sku,
          slug: form.slug.trim() || (form.sku.toLowerCase() + '-' + Date.now()),
          category: form.category ? Number(form.category) : null,
          description: form.description,
          description_format: 'html',
          mode: 2 // VARIATION_PARENT
        })

        // 2. Create Children — الصور تُرفع للأول فقط كتمثيل للمجموعة
        let firstChildId: number | null = null
        for (const v of variations) {
          const varName = `${form.name} - ${v.color} ${v.size}`
          const childRes = await api.post('/products/', {
            name: varName,
            sku: v.sku,
            slug: v.sku.toLowerCase() + '-' + Date.now(),
            mode: 3, // VARIATION_CHILD
            variation_parent: parentRes.data.id,
            attributes: { color: v.color, size: v.size }
          })
          if (firstChildId === null) firstChildId = childRes.data.id

          const spRes = await api.post('/supplied-products/', {
            product_id: childRes.data.id,
            sku: v.sku,
            selling_price: v.price,
          })

          await api.post(`/supplied-products/${spRes.data.id}/adjust-stock/`, { delta: parseInt(v.stock) || 0 })
        }
        if (firstChildId !== null) await safeUpload(firstChildId)
        setShowModal(false)
        fetchProducts()
        if (imageWarning) alert(imageWarning)
      }
    } catch (err) {
      console.error('Error saving product:', err)
      // اعرض سبب الرفض الفعلي من الخادم إن وجد
      const d = (err as { response?: { data?: unknown } })?.response?.data
      let msg = ''
      if (typeof d === 'string') msg = d
      else if (d && typeof d === 'object') {
        msg = Object.entries(d as Record<string, unknown>)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join('، ') : v}`)
          .join(' | ')
      }
      alert(msg ? t('vendorProd.saveError') + ':\n' + msg : t('vendorProd.saveErrorHint'))
    }
  }

  const deleteProduct = async (spId: number) => {
    if (confirm(t('vendorProd.deleteConfirm'))) {
      try {
        await api.delete(`/supplied-products/${spId}/`)
        fetchProducts()
      } catch (err) {
        alert(t('vendorProd.deleteError'))
      }
    }
  }

  const filtered = suppliedProducts.filter(sp =>
    sp.product.name.toLowerCase().includes(search.toLowerCase()) ||
    sp.sku.includes(search)
  )

  return (
    <VendorLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">{t('vendorProd.title')}</h1>
          <p className="text-gray-500 text-sm mt-1">{t('vendorProd.countSub', { n: suppliedProducts.length })}</p>
        </div>
        <div className="flex gap-2">
          <Button size="icon" variant="outline" onClick={fetchProducts}>
            <RefreshCcw size={20} className={loading ? 'animate-spin' : ''} />
          </Button>
          <Button onClick={handleOpenModal} className="gap-2">
            <Plus size={20} /> {t('vendorProd.addNew')}
          </Button>
        </div>
      </div>

      <Card className="mb-5">
        <CardContent className="p-4 text-right">
          <div className="relative max-w-sm">
            <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('vendorProd.searchPh')}
              className="pr-10 bg-gray-50 border-transparent focus-visible:bg-white"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">{t('vendorProd.colProduct')}</th>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">{t('vendorProd.colAttributes')}</th>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">SKU</th>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">{t('vendorProd.colStock')}</th>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">{t('vendorProd.colPrice')}</th>
                  <th className="px-5 py-3.5 text-gray-500 font-semibold">{t('vendorProd.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  Array(3).fill(0).map((_, i) => <tr key={i} className="animate-pulse h-16"><td colSpan={6} className="bg-gray-50/20"></td></tr>)
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-0">
                      <EmptyState
                        icon={Package}
                        title={t('vendorProd.emptyTitle')}
                        description={t('vendorProd.emptySub')}
                        action={{ label: t('vendorProd.addProduct'), onClick: handleOpenModal }}
                      />
                    </td>
                  </tr>
                ) : (
                  filtered.map(sp => (
                    <tr key={sp.id} className="hover:bg-gray-50/50 transition text-right">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400">
                            <Package size={20} />
                          </div>
                          <div>
                            <div className="font-semibold text-gray-800">{sp.product.name}</div>
                            {sp.product.mode === 3 && (
                              <Badge variant="secondary" className="text-[10px] gap-1 mt-1">
                                <Layers size={10} /> {t('vendorProd.variationOf')}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {sp.product.attributes && Object.keys(sp.product.attributes).length > 0 ? (
                          <div className="flex gap-1 flex-wrap">
                            {Object.entries(sp.product.attributes).map(([k, v]) => (
                              <span key={k} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-md border border-gray-200">{k}: {v as string}</span>
                            ))}
                          </div>
                        ) : <span className="text-gray-400">-</span>}
                      </td>
                      <td className="px-5 py-4 text-gray-500 font-mono text-xs">{sp.sku}</td>
                      <td className="px-5 py-4">
                        <Badge variant={sp.physical_count > 0 ? 'success' : 'destructive'}>
                          {sp.physical_count} {t('vendorProd.available')}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 font-bold text-primary">{Number(sp.selling_price).toLocaleString('fr-DZ')} {t('common.dz')}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleEdit(sp)}
                            title={t('vendorProd.editProduct')}
                            className="h-8 w-8 text-gray-600 hover:bg-gray-100"
                          >
                            <Pencil size={18} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteProduct(sp.id)}
                            title={t('vendorProd.deleteFromStore')}
                            className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 size={18} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Modal — شادكن Card */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10 rounded-t-2xl">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Package size={24} className="text-primary" /> {editingSp ? t('vendorProd.editTitle') : t('vendorProd.addTitle')}
              </h2>
              <Button size="icon" variant="ghost" onClick={closeModal} className="h-9 w-9">✕</Button>
            </div>
            <form onSubmit={handleSubmit}>

              <CardContent className="p-6 space-y-6">
                {/* Image Upload — حتى 6 صور */}
                <div className="flex flex-col items-center gap-3 pb-6 border-b border-gray-50">
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={handleImagesChange} />
                  {existingImage || newImages.length > 0 ? (
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 w-full max-w-md">
                      {existingImage && (
                        <div className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
                          <img src={existingImage} className="w-full h-full object-cover" alt={t('vendorProd.currentImage')} />
                          {!newImages.length && (
                            <span className="absolute bottom-1 right-1 bg-primary text-white text-[9px] px-1.5 py-0.5 rounded font-bold">{t('vendorProd.primaryBadge')}</span>
                          )}
                        </div>
                      )}
                      {newImages.map((im, i) => (
                        <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
                          <img src={im.preview} className="w-full h-full object-cover" alt="" />
                          {i === 0 && (
                            <span className="absolute bottom-1 right-1 bg-primary text-white text-[9px] px-1.5 py-0.5 rounded font-bold">{t('vendorProd.primaryBadge')}</span>
                          )}
                          <button type="button" onClick={() => removeNewImage(i)}
                            className="absolute top-1 left-1 bg-black/60 hover:bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] transition">✕</button>
                        </div>
                      ))}
                      {newImages.length + (existingImage ? 1 : 0) < MAX_IMAGES && (
                        <button type="button" onClick={() => fileInputRef.current?.click()}
                          className="aspect-square rounded-xl border-2 border-dashed border-gray-300 text-gray-400 hover:border-primary hover:text-primary flex flex-col items-center justify-center gap-0.5 transition"
                          title={t('vendorProd.addMoreTitle', { n: MAX_IMAGES - newImages.length - (existingImage ? 1 : 0) })}>
                          <Camera size={18} />
                          <span className="text-[10px] font-medium">+{MAX_IMAGES - newImages.length - (existingImage ? 1 : 0)}</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      <div className="w-24 h-24 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-300 border-2 border-dashed border-gray-200 group-hover:border-primary group-hover:bg-primary/5 transition">
                        <ImageIcon size={32} />
                      </div>
                      <div className="absolute -bottom-2 -right-2 bg-primary text-white p-2 rounded-xl shadow-lg group-hover:scale-110 transition">
                        <Camera size={16} />
                      </div>
                    </div>
                  )}
                  <div className="text-center">
                    <div className="text-sm font-bold text-gray-800">{t('vendorProd.imagesLabel')}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{t('vendorProd.imagesHint', { n: MAX_IMAGES })}</div>
                  </div>
                </div>

                {/* Product Mode Selector — في وضع الإضافة فقط */}
                {!editingSp && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">{t('vendorProd.modeLabel')}</label>
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      onClick={() => setIsVariable(false)}
                      variant={!isVariable ? 'default' : 'outline'}
                      className="flex-1 gap-2"
                    >
                      <CheckCircle size={18} className={!isVariable ? 'block' : 'hidden'} /> {t('vendorProd.modeSimple')}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setIsVariable(true)}
                      variant={isVariable ? 'default' : 'outline'}
                      className="flex-1 gap-2"
                    >
                      <Layers size={18} className={isVariable ? 'block' : 'hidden'} /> {t('vendorProd.modeVariable')}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">{t('vendorProd.modeHint')}</p>
                </div>
                )}

                {/* General Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.nameLabel')}</label>
                    <Input required value={form.name} onChange={e => {
                      const name = e.target.value
                      setForm(f => ({ ...f, name, slug: slugTouched ? f.slug : suggestSlug(name) }))
                    }}
                      placeholder={t('vendorProd.namePh')} />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.skuLabel')}</label>
                    <Input required value={form.sku} onChange={e => setForm({...form, sku: e.target.value})}
                      className="font-mono" placeholder="NIKE-001" />
                  </div>
                  {!editingSp && (
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.slugLabel')}</label>
                    <Input required value={form.slug}
                      onChange={e => { setForm({...form, slug: e.target.value.toLowerCase().replace(/\s+/g, '-')}); setSlugTouched(true) }}
                      className="font-mono" dir="ltr" placeholder="saaa-aniqa" />
                    <p className="text-xs text-gray-400 mt-1">{t('vendorProd.slugHint')}</p>
                  </div>
                  )}
                  <div className="relative">
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.categoryLabel')}</label>
                    <button type="button" onClick={() => setCatOpen(!catOpen)}
                      className="w-full flex items-center justify-between border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm bg-gray-50 focus:bg-white transition text-right">
                      <span className={form.category ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                        {categories.find(c => c.id === Number(form.category))?.name ? categoryLabel(categories.find(c => c.id === Number(form.category))?.name, t) : t('vendorProd.chooseCategory')}
                      </span>
                      <ChevronDown size={16} className={`text-gray-400 transition-transform ${catOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {catOpen && (
                      <>
                        {/* طبقة شفافة تغلق القائمة عند الضغط خارجها */}
                        <div className="fixed inset-0 z-10" onClick={() => setCatOpen(false)} />
                        <div className="absolute z-20 mt-1 w-full max-h-48 overflow-y-auto bg-[#1B2436] ring-1 ring-white/15 rounded-xl shadow-2xl shadow-black/60">
                          {categories.length === 0 && (
                            <div className="px-4 py-3 text-sm text-gray-400">{t('vendorProd.noCategories')}</div>
                          )}
                          {categories.map(c => (
                            <div key={c.id}
                              onClick={() => { setForm({ ...form, category: String(c.id) }); setCatOpen(false) }}
                              className={`px-4 py-2.5 text-sm cursor-pointer transition hover:bg-primary/5 ${Number(form.category) === c.id ? 'bg-primary/10 text-primary font-bold' : 'text-gray-700'}`}>
                              {categoryLabel(c.name, t)}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* وصف المنتج الغني — محرر Tiptap (يُحمَّل عند فتح النموذج فقط) */}
                {!isVariable && (
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.descLabel')}</label>
                    <Suspense fallback={
                      <div className="rounded-xl border border-gray-200 bg-gray-50 min-h-[220px] flex items-center justify-center text-sm text-gray-400">
                        {t('vendorProd.editorLoading')}
                      </div>
                    }>
                      <RichTextEditor
                        value={form.description}
                        onChange={(html) => setForm(f => ({ ...f, description: html }))}
                        placeholder={t('vendorProd.descPh')}
                      />
                    </Suspense>
                    <p className="text-xs text-gray-400 mt-1">{t('vendorProd.descHint')}</p>
                  </div>
                )}

                {/* Normal Product Pricing */}
                {!isVariable && (
                <>
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.priceLabel')}</label>
                      <Input required type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})}
                        placeholder="5000" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.stockLabel')}</label>
                      <Input required type="number" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})}
                        placeholder="10" />
                    </div>
                    <div className="col-span-2">
                      <label className="text-sm font-medium text-gray-700 mb-1 block">{t('vendorProd.costLabel')}</label>
                      <Input type="number" value={form.cost} onChange={e => setForm({...form, cost: e.target.value})}
                        placeholder={t('vendorProd.costPh')} />
                      <p className="text-xs text-gray-400 mt-1">{t('vendorProd.costHint', { strong: t('vendorProd.netProfitWord') })}</p>
                    </div>
                  </div>

                  {/* عروض الكمية (باك العروض) — البائع يكتب كل سعر بيده */}
                  <div className="border border-gray-100 rounded-xl p-4 space-y-3 bg-white">
                      <label className="flex items-center justify-between cursor-pointer">
                        <div>
                          <span className="text-sm font-bold text-gray-800 flex items-center gap-2">
                            <Package size={16} className="text-primary" /> {t('vendorProd.tiersTitle')}
                          </span>
                          <span className="text-xs text-gray-400 block mt-0.5">
                            {t('vendorProd.tiersHint')}
                          </span>
                        </div>
                        <input type="checkbox" className="w-5 h-5 accent-primary cursor-pointer"
                          checked={tiersEnabled} onChange={e => {
                            setTiersEnabled(e.target.checked)
                            if (e.target.checked && tiers.length === 0) setTiers([{ quantity: '', price: '', is_most_popular: true }])
                          }} />
                      </label>

                      {tiersEnabled && (
                        <div className="space-y-2.5 pt-2 border-t border-gray-100">
                          <div className="grid grid-cols-[70px_1fr_1fr_40px_36px] gap-2 text-[11px] font-bold text-gray-400 px-1">
                            <span>{t('vendorProd.colTierQty')}</span><span>{t('vendorProd.colTierPrice')}</span><span>{t('vendorProd.colTierSaving')}</span><span className="text-center">{t('vendorProd.colTierBadge')}</span><span />
                          </div>
                          {tiers.map((tier, i) => {
                            const qty = parseInt(tier.quantity) || 0
                            const price = parseFloat(tier.price) || 0
                            const unitTotal = qty * (parseFloat(form.price) || 0)
                            const savings = qty > 0 && price > 0 ? Math.max(unitTotal - price, 0) : 0
                            const pct = qty > 0 && unitTotal > 0 && savings > 0 ? Math.round((savings / unitTotal) * 100) : 0
                            return (
                              <div key={i} className="grid grid-cols-[70px_1fr_1fr_40px_36px] gap-2 items-center">
                                <Input type="number" min={1} value={tier.quantity}
                                  onChange={e => updateTier(i, { quantity: e.target.value })} placeholder={String(i + 2)} className="h-10 text-sm" />
                                <Input type="number" min={0} value={tier.price}
                                  onChange={e => updateTier(i, { price: e.target.value })} placeholder="150" className="h-10 text-sm" />
                                <div className="text-xs font-bold text-center">
                                  {savings > 0
                                    ? <span className="text-emerald-600">{t('vendorProd.saves', { amount: `${savings.toLocaleString('fr-DZ')} ${t('common.dz')}`, pct })}</span>
                                    : <span className="text-gray-300">—</span>}
                                </div>
                                <div className="flex justify-center">
                                  <input type="radio" name="most_popular_tier" className="w-4 h-4 accent-primary cursor-pointer"
                                    checked={tier.is_most_popular} onChange={() => {
                                      // شارة واحدة فقط — النقر يعيد توزيعها
                                      setTiers(tiers.map((x, j) => ({ ...x, is_most_popular: j === i })))
                                    }} title={t('vendorProd.mostPopularTitle')} />
                                </div>
                                <Button type="button" size="icon" variant="ghost" onClick={() => removeTier(i)}
                                  className="h-9 w-9 text-red-400 hover:text-red-600 hover:bg-red-50">✕</Button>
                              </div>
                            )
                          })}
                          <Button type="button" variant="outline" size="sm" onClick={addTier} className="gap-1 w-full border-dashed">
                            <Plus size={14} /> {t('vendorProd.addTier')}
                          </Button>
                          <p className="text-[11px] text-gray-400">
                            {t('vendorProd.tiersNote')}
                          </p>
                        </div>
                      )}
                  </div>
                </>
                )}

                {/* Variations Editor */}
                {isVariable && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-gray-800">{t('vendorProd.variationsLabel')}</label>
                      <Button type="button" variant="link" onClick={addVariationRow} className="gap-1 h-auto p-0">
                        <Plus size={14} /> {t('vendorProd.addVariation')}
                      </Button>
                    </div>

                    {variations.length === 0 ? (
                      <div className="bg-orange-50 text-orange-700 p-4 rounded-xl text-sm border border-orange-100 text-center">
                        {t('vendorProd.needVariation')}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {variations.map((v, i) => (
                          <div key={i} className="bg-gray-50 p-3 rounded-xl border border-gray-200 flex flex-wrap gap-2 items-end">
                            <div className="flex-1 min-w-[100px]">
                              <label className="text-[10px] text-gray-500 block mb-1">{t('vendorProd.labelColor')}</label>
                              <Input required placeholder={t('vendorProd.colorPh')} value={v.color} onChange={e=>updateVariation(i, 'color', e.target.value)} className="h-8 text-xs" />
                            </div>
                            <div className="flex-1 min-w-[80px]">
                              <label className="text-[10px] text-gray-500 block mb-1">{t('vendorProd.labelSize')}</label>
                              <Input required placeholder="XL" value={v.size} onChange={e=>updateVariation(i, 'size', e.target.value)} className="h-8 text-xs" />
                            </div>
                            <div className="flex-1 min-w-[100px]">
                              <label className="text-[10px] text-gray-500 block mb-1">{t('vendorProd.labelSku')}</label>
                              <Input required placeholder="SKU-RED-XL" value={v.sku} onChange={e=>updateVariation(i, 'sku', e.target.value)} className="h-8 text-xs font-mono" />
                            </div>
                            <div className="flex-1 min-w-[100px]">
                              <label className="text-[10px] text-gray-500 block mb-1">{t('vendorProd.labelPrice')}</label>
                              <Input required type="number" placeholder="5000" value={v.price} onChange={e=>updateVariation(i, 'price', e.target.value)} className="h-8 text-xs" />
                            </div>
                            <div className="flex-1 min-w-[80px]">
                              <label className="text-[10px] text-gray-500 block mb-1">{t('vendorProd.labelQty')}</label>
                              <Input required type="number" placeholder="10" value={v.stock} onChange={e=>updateVariation(i, 'stock', e.target.value)} className="h-8 text-xs" />
                            </div>
                            <Button type="button" size="icon" variant="ghost" onClick={()=>removeVariationRow(i)} className="h-8 w-8 text-red-500 bg-red-50 hover:bg-red-100 hover:text-red-700">
                              <Trash2 size={16} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>

              <div className="flex gap-3 p-6 border-t border-gray-100 sticky bottom-0 bg-white rounded-b-2xl">
                <Button type="button" variant="outline" onClick={closeModal} className="flex-1">{t('vendorProd.cancel')}</Button>
                <Button type="submit" disabled={isVariable && variations.length === 0} className="flex-1">
                  {editingSp ? t('vendorProd.saveEdits') : t('vendorProd.saveProduct')}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </VendorLayout>
  )
}
