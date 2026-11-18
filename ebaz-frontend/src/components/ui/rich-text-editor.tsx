import { useTranslation } from 'react-i18next'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
// ملاحظة: Underline مدمج في StarterKit — لا تستورده منفصلاً (تكرار الاسم يكسر المحرر)
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, List, ListOrdered,
  Heading2, Heading3, AlignRight, AlignCenter, AlignLeft,
  Link as LinkIcon, ImagePlus, Undo2, Redo2, Quote, Minus,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../../lib/utils'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  disabled?: boolean
}

// عناوين h2/h3 فقط — h1 محجوز لاسم المنتج في صفحة العرض
const HEADING_LEVELS = [2, 3] as const

/**
 * محرر وصف المنتج الغني (Tiptap) — RTL عربي.
 * يُخرج HTML يُطهَّر على الخادم (nh3) قبل الحفظ، فلا يُعتمد على
 * تطهير المتصفح وحده. الخادم هو جدار الأمان الحقيقي.
 */
export default function RichTextEditor({
  value, onChange, placeholder, disabled }: RichTextEditorProps) {
  const { t } = useTranslation()
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [...HEADING_LEVELS] },
        codeBlock: false,
        code: false, // لا أكواد في أوصاف المنتجات
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: value || '',
    editable: !disabled,
    editorProps: {
      attributes: {
        class: 'tiptap min-h-[220px] max-h-[420px] overflow-y-auto px-4 py-3 outline-none text-sm leading-7 text-gray-800',
        dir: 'rtl',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  })

  // مزامنة القيمة الخارجية (وضع التعديل) دون كسر موضع المؤشر أثناء الكتابة
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const current = editor.getHTML()
    if (value !== current) {
      const { from, to } = editor.state.selection
      editor.commands.setContent(value || '', { emitUpdate: false })
      try { editor.commands.setTextSelection({ from, to }) } catch { /* تجاهل */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor])

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [editor, disabled])

  if (!editor) {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={6}
        disabled={disabled}
        placeholder={placeholder}
       
        className="w-full min-h-[220px] px-4 py-3 outline-none text-sm leading-7 text-gray-800 bg-white rounded-xl"
      />
    )
  }

  const btn = (active: boolean) =>
    cn(
      'p-2 rounded-lg transition shrink-0',
      active ? 'bg-primary text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800',
      disabled && 'opacity-40 pointer-events-none',
    )

  const applyLink = () => {
    const url = linkUrl.trim()
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else {
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    }
    setLinkOpen(false)
    setLinkUrl('')
  }

  const addImage = () => {
    const url = window.prompt(t('components.imageUrlPrompt'))
    if (!url) return
    const src = url.trim()
    if (!/^https:\/\//i.test(src)) {
      alert(t('components.imageUrlError'))
      return
    }
    editor.chain().focus().setImage({ src }).run()
  }

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition">
      {/* شريط الأدوات */}
      <div className="flex items-center gap-0.5 flex-wrap px-2 py-1.5 border-b border-gray-100 bg-gray-50/70">
        <button type="button" title={t('components.bold')} onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive('bold'))}>
          <Bold size={17} />
        </button>
        <button type="button" title={t('components.italic')} onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive('italic'))}>
          <Italic size={17} />
        </button>
        <button type="button" title={t('components.underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} className={btn(editor.isActive('underline'))}>
          <UnderlineIcon size={17} />
        </button>
        <button type="button" title={t('components.strike')} onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive('strike'))}>
          <Strikethrough size={17} />
        </button>
        <span className="w-px h-5 bg-gray-200 mx-1" />
        <button type="button" title={t('components.h2')} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn(editor.isActive('heading', { level: 2 }))}>
          <Heading2 size={17} />
        </button>
        <button type="button" title={t('components.h3')} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn(editor.isActive('heading', { level: 3 }))}>
          <Heading3 size={17} />
        </button>
        <span className="w-px h-5 bg-gray-200 mx-1" />
        <button type="button" title={t('components.bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive('bulletList'))}>
          <List size={17} />
        </button>
        <button type="button" title={t('components.orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive('orderedList'))}>
          <ListOrdered size={17} />
        </button>
        <button type="button" title={t('components.blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive('blockquote'))}>
          <Quote size={17} />
        </button>
        <button type="button" title={t('components.hr')} onClick={() => editor.chain().focus().setHorizontalRule().run()} className={btn(false)}>
          <Minus size={17} />
        </button>
        <span className="w-px h-5 bg-gray-200 mx-1" />
        <button type="button" title={t('components.alignRight')} onClick={() => editor.chain().focus().setTextAlign('right').run()} className={btn(editor.isActive({ textAlign: 'right' }))}>
          <AlignRight size={17} />
        </button>
        <button type="button" title={t('components.alignCenter')} onClick={() => editor.chain().focus().setTextAlign('center').run()} className={btn(editor.isActive({ textAlign: 'center' }))}>
          <AlignCenter size={17} />
        </button>
        <button type="button" title={t('components.alignLeft')} onClick={() => editor.chain().focus().setTextAlign('left').run()} className={btn(editor.isActive({ textAlign: 'left' }))}>
          <AlignLeft size={17} />
        </button>
        <span className="w-px h-5 bg-gray-200 mx-1" />
        <button type="button" title={t('components.link')} onClick={() => { setLinkUrl(editor.getAttributes('link').href || ''); setLinkOpen((v) => !v) }} className={btn(editor.isActive('link'))}>
          <LinkIcon size={17} />
        </button>
        <button type="button" title={t('components.image')} onClick={addImage} className={btn(false)}>
          <ImagePlus size={17} />
        </button>
        <span className="w-px h-5 bg-gray-200 mx-1" />
        <button type="button" title={t('components.undo')} onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} className={btn(false)}>
          <Undo2 size={17} />
        </button>
        <button type="button" title={t('components.redo')} onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} className={btn(false)}>
          <Redo2 size={17} />
        </button>
      </div>

      {/* إدخال الرابط */}
      {linkOpen && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100 bg-blue-50/50">
          <input
            autoFocus
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink() } if (e.key === 'Escape') setLinkOpen(false) }}
            placeholder="example.com — اتركه فارغاً لإزالة الرابط"
            dir="ltr"
            className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:border-primary bg-white"
          />
          <button type="button" onClick={applyLink} className="px-4 py-1.5 bg-primary text-white rounded-lg text-sm font-bold hover:bg-primary/90 transition">
            تطبيق
          </button>
        </div>
      )}

      {/* منطقة التحرير */}
      <EditorContent editor={editor} placeholder={placeholder} />
    </div>
  )
}
