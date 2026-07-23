import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ShoppingCart, Star, Store, Truck, ShieldCheck, Package, ChevronRight, Check, Minus, Plus } from 'lucide-react'
import { useCart } from '../../store/cartStore'

const PRODUCTS: Record<number, {
  id: number; name: string; price: number; category: string; rating: number; reviews: number;
  vendor: string; stock: string; description: string; supplier_id: number;
  images: string[]; attributes: { name: string; values: string[] }[];
}> = {
  1: {
    id: 1, name: 'سماعة بلوتوث Pro Max', price: 4500, category: 'إلكترونيات', rating: 4.8, reviews: 128,
    vendor: 'متجر التقنية', stock: 'in_stock', supplier_id: 1,
    description: 'سماعات بلوتوث لاسلكية بجودة صوت استثنائية ونظام إلغاء الضوضاء. بطارية تدوم 30 ساعة ومقاومة للماء. مثالية للعمل والاسترخاء.',
    images: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
      'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=600&q=80',
      'https://images.unsplash.com/photo-1524678606370-a47ad25cb82a?w=600&q=80',
    ],
    attributes: [
      { name: 'اللون', values: ['أسود', 'أبيض', 'رمادي'] },
    ],
  },
  2: {
    id: 2, name: 'حذاء رياضي النخبة', price: 3200, category: 'أزياء', rating: 4.5, reviews: 95,
    vendor: 'عالم الرياضة', stock: 'in_stock', supplier_id: 2,
    description: 'حذاء رياضي مريح ومتطور مصنوع من مواد عالية الجودة. مناسب للركض والتمارين الرياضية اليومية.',
    images: [
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80',
      'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?w=600&q=80',
    ],
    attributes: [
      { name: 'المقاس', values: ['40', '41', '42', '43', '44', '45'] },
      { name: 'اللون', values: ['أحمر', 'أزرق', 'أسود'] },
    ],
  },
}

export default function ProductDetailPage() {
  const { id } = useParams()
  const product = PRODUCTS[Number(id)]
  const [selectedImage, setSelectedImage] = useState(0)
  const [qty, setQty] = useState(1)
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({})
  const [addedToCart, setAddedToCart] = useState(false)
  const { addItem } = useCart()

  if (!product) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
      <div className="text-center">
        <Package size={64} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-2xl font-bold text-gray-600 mb-2">المنتج غير موجود</h2>
        <Link to="/products" className="text-primary hover:underline">العودة للمنتجات</Link>
      </div>
    </div>
  )

  const handleAddToCart = () => {
    addItem({ id: product.id, name: product.name, price: product.price, quantity: qty, image: product.images[0], vendor_name: product.vendor, supplier_id: product.supplier_id })
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link to="/" className="hover:text-primary">الرئيسية</Link>
          <ChevronRight size={14} className="rotate-180" />
          <Link to="/products" className="hover:text-primary">المنتجات</Link>
          <ChevronRight size={14} className="rotate-180" />
          <span className="text-gray-800 font-medium">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {/* Images */}
          <div>
            <div className="aspect-square rounded-2xl overflow-hidden bg-gray-100 mb-4 border border-gray-200">
              <img src={product.images[selectedImage]} alt={product.name} className="w-full h-full object-cover" />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-3">
                {product.images.map((img, i) => (
                  <button key={i} onClick={() => setSelectedImage(i)}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition ${i === selectedImage ? 'border-primary shadow-md' : 'border-gray-200 hover:border-gray-300'}`}>
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div>
            <div className="text-xs text-primary font-semibold bg-primary/10 inline-block px-3 py-1 rounded-full mb-3">{product.category}</div>
            <h1 className="text-3xl font-extrabold text-gray-900 mb-3 leading-tight">{product.name}</h1>
            
            <div className="flex items-center gap-3 mb-4">
              <div className="flex items-center gap-1">
                {[1,2,3,4,5].map(s => (
                  <Star key={s} size={16} className={s <= Math.floor(product.rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200 fill-gray-200'} />
                ))}
              </div>
              <span className="font-bold text-gray-700">{product.rating}</span>
              <span className="text-sm text-gray-400">({product.reviews} تقييم)</span>
            </div>

            <div className="flex items-center gap-2 mb-6">
              <Store size={16} className="text-gray-400" />
              <span className="text-sm text-gray-600">البائع: <span className="font-semibold text-gray-800">{product.vendor}</span></span>
            </div>

            <div className="text-4xl font-extrabold text-primary mb-6">
              {product.price.toLocaleString('ar-DZ')} دج
            </div>

            {/* Attributes */}
            {product.attributes.map(attr => (
              <div key={attr.name} className="mb-5">
                <h4 className="font-semibold text-gray-800 mb-2 text-sm">
                  {attr.name}: {selectedAttrs[attr.name] && <span className="text-primary font-bold">{selectedAttrs[attr.name]}</span>}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {attr.values.map(val => (
                    <button key={val} onClick={() => setSelectedAttrs({ ...selectedAttrs, [attr.name]: val })}
                      className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition ${selectedAttrs[attr.name] === val ? 'border-primary bg-primary text-white' : 'border-gray-200 text-gray-700 hover:border-primary hover:text-primary'}`}>
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Quantity */}
            <div className="flex items-center gap-4 mb-6">
              <span className="text-sm font-semibold text-gray-700">الكمية:</span>
              <div className="flex items-center gap-2 border border-gray-200 rounded-xl p-1">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                  <Minus size={16} />
                </button>
                <span className="w-10 text-center font-bold text-lg">{qty}</span>
                <button onClick={() => setQty(qty + 1)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition">
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Add to Cart */}
            <button onClick={handleAddToCart}
              className={`w-full flex items-center justify-center gap-3 py-4 rounded-2xl text-lg font-bold shadow-lg transition-all ${addedToCart ? 'bg-green-500 text-white' : 'bg-primary hover:bg-primary/90 text-white hover:-translate-y-1'}`}>
              {addedToCart ? <><Check size={22} /> تمت الإضافة!</> : <><ShoppingCart size={22} /> أضف إلى السلة</>}
            </button>

            <Link to="/cart" className="block w-full text-center mt-3 py-3 border-2 border-primary text-primary hover:bg-primary hover:text-white rounded-2xl font-bold transition">
              اشترِ الآن
            </Link>

            {/* Trust badges */}
            <div className="mt-6 grid grid-cols-3 gap-3 pt-6 border-t border-gray-100">
              {[
                { icon: Truck, text: 'توصيل لكل الجزائر' },
                { icon: ShieldCheck, text: 'دفع عند الاستلام' },
                { icon: Package, text: 'إرجاع مجاني' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex flex-col items-center text-center p-3 bg-gray-50 rounded-xl">
                  <Icon size={22} className="text-primary mb-2" />
                  <span className="text-xs text-gray-600 font-medium">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="mt-8 bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <h2 className="text-xl font-bold text-gray-900 mb-4">وصف المنتج</h2>
          <p className="text-gray-600 leading-relaxed">{product.description}</p>
        </div>
      </div>
    </div>
  )
}
