import { useState, useEffect, useRef } from 'react'
import { Package, Plus, Search, Trash2, RefreshCcw, Camera, Image as ImageIcon, CheckCircle, Layers, ChevronDown, Pencil } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'

interface ProductDef {
  id: number
  name: string
  sku: string
  mode: number
  category?: number | null
  attributes?: Record<string, string>
  primary_image?: { image_url: string } | null
}

interface SuppliedProduct {
  id: number
  sku: string
  selling_price: string
  physical_count: number
  product: ProductDef
}

// الحد الأقصى لعدد صور المنتج (مطابق لحد الباكند)
const MAX_IMAGES = 6

export default function VendorProductsPage() {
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
    price: '',
    stock: '10',
    category: ''
  })

  const [categories, setCategories] = useState<{ id: number; name: string }[]>([])
  const [catOpen, setCatOpen] = useState(false)
  // عند تعديل منتج قائم — null يعني وضع الإضافة
  const [editingSp, setEditingSp] = useState<SuppliedProduct | null>(null)

  const [variations, setVariations] = useState<{name: string, sku: string, price: string, stock: string, color: string, size: string}[]>([])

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
    setForm({ name: '', sku: '', price: '', stock: '10', category: '' })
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
      price: String(sp.selling_price),
      stock: String(sp.physical_count),
      category: sp.product.category ? String(sp.product.category) : '',
    })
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
      alert('يرجى اختيار التصنيف أولاً')
      return
    }
    // فشل رفع الصور لا يُلغي حفظ المنتج — ننبّه فقط في النهاية
    let imageWarning = ''
    const safeUpload = async (productId: number) => {
      if (!newImages.length) return
      try {
        await uploadImages(productId)
      } catch {
        imageWarning = 'تم حفظ المنتج لكن فشل رفع الصور — عدّل المنتج لاحقاً وأعد المحاولة'
      }
    }
    try {
      // وضع التعديل: تحديث بيانات المنتج والسعر وضبط المخزون بالفرق
      if (editingSp) {
        await api.patch(`/products/${editingSp.product.id}/`, {
          name: form.name,
          sku: form.sku,
          category: form.category ? Number(form.category) : null,
        })
        await api.patch(`/supplied-products/${editingSp.id}/`, { selling_price: form.price })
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
          slug: form.sku.toLowerCase() + '-' + Date.now(),
          category: form.category ? Number(form.category) : null,
          mode: 1 // NORMAL
        })
        
        // 2. إنشاء سجل المخزون/السعر ثم ضبط الكمية من معرّف الاستجابة مباشرة
        const spRes = await api.post('/supplied-products/', {
          product_id: prodRes.data.id,
          sku: form.sku,
          selling_price: form.price,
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
          slug: form.sku.toLowerCase() + '-' + Date.now(),
          category: form.category ? Number(form.category) : null,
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
      alert('تعذر حفظ المنتج' + (msg ? ':\n' + msg : ' — يرجى التأكد من صحة البيانات وأن رمز SKU غير مكرر'))
    }
  }

  const deleteProduct = async (spId: number) => {
    if (confirm('هل أنت متأكد من حذف هذا المنتج من متجرك؟')) {
      try {
        await api.delete(`/supplied-products/${spId}/`)
        fetchProducts()
      } catch (err) {
        alert('حدث خطأ أثناء الحذف')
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
          <h1 className="text-2xl font-extrabold text-gray-900">منتجاتي</h1>
          <p className="text-gray-500 text-sm mt-1">{suppliedProducts.length} منتج متوفر للبيع</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchProducts} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition">
            <RefreshCcw size={20} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={handleOpenModal} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold shadow-md transition hover:-translate-y-0.5">
            <Plus size={20} /> إضافة منتج جديد
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-5 text-right">
        <div className="relative max-w-sm">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج أو הـ SKU..."
            className="w-full pr-10 pl-4 py-2.5 bg-gray-50 rounded-xl border border-transparent focus:border-primary focus:bg-white outline-none transition text-sm" />
          <Search size={18} className="absolute right-3 top-2.5 text-gray-400" />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">المنتج</th>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">الخصائص (للمتغيرات)</th>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">SKU</th>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">المخزون</th>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">السعر</th>
                <th className="px-5 py-3.5 text-gray-500 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                Array(3).fill(0).map((_, i) => <tr key={i} className="animate-pulse h-16"><td colSpan={6} className="bg-gray-50/20"></td></tr>)
              ) : filtered.map(sp => (
                <tr key={sp.id} className="hover:bg-gray-50/50 transition text-right">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400">
                        <Package size={20} />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-800">{sp.product.name}</div>
                        {sp.product.mode === 3 && <div className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded flex items-center w-max mt-1"><Layers size={10} className="ml-1"/> نسخة من منتج</div>}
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
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${sp.physical_count > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                      {sp.physical_count} متوفر
                    </span>
                  </td>
                  <td className="px-5 py-4 font-bold text-primary">{Number(sp.selling_price).toLocaleString('ar-DZ')} دج</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => handleEdit(sp)} className="p-1.5 text-gray-600 hover:bg-gray-100 rounded-lg transition" title="تعديل المنتج">
                        <Pencil size={18} />
                      </button>
                      <button onClick={() => deleteProduct(sp.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition" title="حذف من متجري">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <Package size={48} className="mx-auto mb-3 opacity-30" />
              <p>لا توجد منتجات مضافة حتى الآن</p>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Package size={24} className="text-primary"/> {editingSp ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </h2>
              <button onClick={closeModal} className="p-2 hover:bg-gray-100 rounded-xl transition">✕</button>
            </div>
             <form onSubmit={handleSubmit} className="p-6">
              
              {/* Image Upload — حتى 6 صور */}
              <div className="flex flex-col items-center gap-3 mb-6 pb-6 border-b border-gray-50">
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={handleImagesChange} />
                {existingImage || newImages.length > 0 ? (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 w-full max-w-md">
                    {existingImage && (
                      <div className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
                        <img src={existingImage} className="w-full h-full object-cover" alt="الصورة الحالية" />
                        {!newImages.length && (
                          <span className="absolute bottom-1 right-1 bg-primary text-white text-[9px] px-1.5 py-0.5 rounded font-bold">رئيسية</span>
                        )}
                      </div>
                    )}
                    {newImages.map((im, i) => (
                      <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200">
                        <img src={im.preview} className="w-full h-full object-cover" alt="" />
                        {i === 0 && (
                          <span className="absolute bottom-1 right-1 bg-primary text-white text-[9px] px-1.5 py-0.5 rounded font-bold">رئيسية</span>
                        )}
                        <button type="button" onClick={() => removeNewImage(i)}
                          className="absolute top-1 left-1 bg-black/60 hover:bg-red-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] transition">✕</button>
                      </div>
                    ))}
                    {newImages.length + (existingImage ? 1 : 0) < MAX_IMAGES && (
                      <button type="button" onClick={() => fileInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-gray-300 text-gray-400 hover:border-primary hover:text-primary flex flex-col items-center justify-center gap-0.5 transition"
                        title={`يمكنك إضافة ${MAX_IMAGES - newImages.length - (existingImage ? 1 : 0)} صور أخرى`}>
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
                  <div className="text-sm font-bold text-gray-800">صور المنتج</div>
                  <div className="text-xs text-gray-400 mt-0.5">حتى {MAX_IMAGES} صور — الأولى هي الرئيسية التي تظهر في المتجر</div>
                </div>
              </div>

              {/* Product Mode Selector — في وضع الإضافة فقط */}
              {!editingSp && (
              <div className="mb-6">
                <label className="text-sm font-medium text-gray-700 mb-2 block">نوع المنتج</label>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setIsVariable(false)} className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border ${!isVariable ? 'bg-primary/5 border-primary text-primary font-bold' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'} transition`}>
                    <CheckCircle size={18} className={!isVariable ? 'block' : 'hidden'}/> منتج بسيط
                  </button>
                  <button type="button" onClick={() => setIsVariable(true)} className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border ${isVariable ? 'bg-primary/5 border-primary text-primary font-bold' : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'} transition`}>
                    <Layers size={18} className={isVariable ? 'block' : 'hidden'}/> منتج متعدد المتغيرات
                  </button>
                </div>
                <p className="text-xs text-gray-400 mt-2">المنتج البسيط له سعر ومخزون واحد. متعدد المتغيرات يسمح لك بوضع أسعار ومخزون مختلف حسب اللون أو المقاس.</p>
              </div>
              )}

              {/* General Info */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="col-span-2">
                  <label className="text-sm font-medium text-gray-700 mb-1 block">اسم المنتج *</label>
                  <input required value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm bg-gray-50 focus:bg-white transition" placeholder="مثال: حذاء رياضي نايك" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-1 block">رمز SKU العام *</label>
                  <input required value={form.sku} onChange={e => setForm({...form, sku: e.target.value})}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm font-mono bg-gray-50 focus:bg-white transition" placeholder="NIKE-001" />
                </div>
                <div className="relative">
                  <label className="text-sm font-medium text-gray-700 mb-1 block">التصنيف *</label>
                  <button type="button" onClick={() => setCatOpen(!catOpen)}
                    className="w-full flex items-center justify-between border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm bg-gray-50 focus:bg-white transition text-right">
                    <span className={form.category ? 'text-gray-800 font-medium' : 'text-gray-400'}>
                      {categories.find(c => c.id === Number(form.category))?.name || 'اختر التصنيف'}
                    </span>
                    <ChevronDown size={16} className={`text-gray-400 transition-transform ${catOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {catOpen && (
                    <>
                      {/* طبقة شفافة تغلق القائمة عند الضغط خارجها */}
                      <div className="fixed inset-0 z-10" onClick={() => setCatOpen(false)} />
                      <div className="absolute z-20 mt-1 w-full max-h-48 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-xl">
                        {categories.length === 0 && (
                          <div className="px-4 py-3 text-sm text-gray-400">لا توجد تصنيفات — أضفها من لوحة الإدارة</div>
                        )}
                        {categories.map(c => (
                          <div key={c.id}
                            onClick={() => { setForm({ ...form, category: String(c.id) }); setCatOpen(false) }}
                            className={`px-4 py-2.5 text-sm cursor-pointer transition hover:bg-primary/5 ${Number(form.category) === c.id ? 'bg-primary/10 text-primary font-bold' : 'text-gray-700'}`}>
                            {c.name}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Normal Product Pricing */}
              {!isVariable && (
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">السعر (دج) *</label>
                    <input required type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm" placeholder="5000" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">الكمية المتوفرة *</label>
                    <input required type="number" value={form.stock} onChange={e => setForm({...form, stock: e.target.value})}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-primary text-sm" placeholder="10" />
                  </div>
                </div>
              )}

              {/* Variations Editor */}
              {isVariable && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-sm font-bold text-gray-800">المتغيرات (النسخ المتاحة)</label>
                    <button type="button" onClick={addVariationRow} className="text-primary text-xs font-bold hover:underline flex items-center gap-1">
                      <Plus size={14}/> إضافة لون/مقاس جديد
                    </button>
                  </div>
                  
                  {variations.length === 0 ? (
                    <div className="bg-orange-50 text-orange-700 p-4 rounded-xl text-sm border border-orange-100 text-center">
                      يرجى إضافة متغير واحد على الأقل (مثلاً: اللون أحمر، المقاس L).
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {variations.map((v, i) => (
                        <div key={i} className="bg-gray-50 p-3 rounded-xl border border-gray-200 flex flex-wrap gap-2 items-end">
                          <div className="flex-1 min-w-[100px]">
                            <label className="text-[10px] text-gray-500 block mb-1">اللون</label>
                            <input required placeholder="أحمر" value={v.color} onChange={e=>updateVariation(i, 'color', e.target.value)} className="w-full text-xs p-2 border rounded-lg" />
                          </div>
                          <div className="flex-1 min-w-[80px]">
                            <label className="text-[10px] text-gray-500 block mb-1">المقاس</label>
                            <input required placeholder="XL" value={v.size} onChange={e=>updateVariation(i, 'size', e.target.value)} className="w-full text-xs p-2 border rounded-lg" />
                          </div>
                          <div className="flex-1 min-w-[100px]">
                            <label className="text-[10px] text-gray-500 block mb-1">SKU</label>
                            <input required placeholder="SKU-RED-XL" value={v.sku} onChange={e=>updateVariation(i, 'sku', e.target.value)} className="w-full text-xs font-mono p-2 border rounded-lg" />
                          </div>
                          <div className="flex-1 min-w-[100px]">
                            <label className="text-[10px] text-gray-500 block mb-1">السعر</label>
                            <input required type="number" placeholder="5000" value={v.price} onChange={e=>updateVariation(i, 'price', e.target.value)} className="w-full text-xs p-2 border rounded-lg" />
                          </div>
                          <div className="flex-1 min-w-[80px]">
                            <label className="text-[10px] text-gray-500 block mb-1">الكمية</label>
                            <input required type="number" placeholder="10" value={v.stock} onChange={e=>updateVariation(i, 'stock', e.target.value)} className="w-full text-xs p-2 border rounded-lg" />
                          </div>
                          <button type="button" onClick={()=>removeVariationRow(i)} className="p-2 text-red-500 bg-red-50 rounded-lg hover:bg-red-100 h-[34px]"><Trash2 size={16}/></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-gray-100 mt-4 sticky bottom-0 bg-white">
                <button type="button" onClick={closeModal} className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition text-sm">إلغاء</button>
                <button type="submit" disabled={isVariable && variations.length === 0} className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition text-sm disabled:opacity-50 disabled:cursor-not-allowed">
                  {editingSp ? 'حفظ التعديلات' : 'حفظ المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </VendorLayout>
  )
}
