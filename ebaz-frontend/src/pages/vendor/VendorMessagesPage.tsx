import { useCallback, useEffect, useRef, useState } from 'react'
import { Send, MessageSquare, Loader2, CheckCheck, MessageCircle } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { Card } from '../../components/ui/card'
import { Button } from '../../components/ui/button'
import { Textarea } from '../../components/ui/textarea'
import { EmptyState } from '../../components/ui/empty-state'

interface Msg {
  id: number
  mine: boolean
  sender_name: string
  body: string
  read_at: string | null
  created_on: string
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function VendorMessagesPage() {
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const threadRef = useRef<HTMLDivElement>(null)

  const loadThread = useCallback(() => {
    // بدون peer — الخادم يجمع كل رسائل البائع مع الإدارة ويعلّم الوارد كمقروء
    return api.get('/messages/thread/')
      .then(res => setMessages(Array.isArray(res.data) ? res.data : []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadThread().finally(() => setLoading(false))
    const timer = setInterval(loadThread, 20000)
    return () => clearInterval(timer)
  }, [loadThread])

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const send = async () => {
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      // بدون recipient — الخادم يوجّه الرسالة إلى إدارة المنصة تلقائياً
      await api.post('/messages/', { body })
      setDraft('')
      await loadThread()
    } catch {
    } finally {
      setSending(false)
    }
  }


  return (
    <VendorLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <MessageSquare className="text-primary" /> المراسلة مع الإدارة
          </h1>
          <p className="text-gray-500 text-sm mt-1">تواصل مباشر مع فريق إدارة المنصة</p>
        </div>
      </div>

      <Card className="max-w-3xl mx-auto flex flex-col overflow-hidden h-[calc(100vh-230px)] min-h-[460px]">
        {/* رأس المحادثة */}
        <div className="flex items-center gap-3 p-4 border-b border-gray-100 bg-primary/5">
          <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold">
            E
          </div>
          <div>
            <div className="font-bold text-gray-800 text-sm">إدارة Ebaz</div>
            <div className="text-xs text-gray-400">الدعم والتواصل الرسمي</div>
          </div>
        </div>

        {/* الرسائل */}
        <div ref={threadRef} className="flex-1 overflow-y-auto p-4 space-y-2 bg-gray-50/50">
          {loading ? (
            <div className="text-center text-gray-400 py-8">
              <Loader2 className="mx-auto animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="لا رسائل بعد"
              description="اكتب رسالتك الأولى للإدارة وسنرد عليك في أقرب وقت"
            />
          ) : (
            messages.map(m => (
              <div key={m.id} className={`flex ${m.mine ? 'justify-start' : 'justify-end'}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                  m.mine
                    ? 'bg-primary text-white rounded-bl-sm'
                    : 'bg-white border border-gray-100 text-gray-800 rounded-br-sm'
                }`}>
                  <div className="whitespace-pre-wrap break-words">{m.body}</div>
                  <div className={`text-[10px] mt-1 ${m.mine ? 'text-white/70' : 'text-gray-400'}`}>
                    {formatTime(m.created_on)}
                    {m.mine && <CheckCheck size={12} className="inline mr-1" />}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* المحرر */}
        <div className="p-3 border-t border-gray-100 flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="اكتب رسالتك للإدارة… (Enter للإرسال)"
            rows={1}
            className="min-h-[44px] max-h-32 resize-none"
          />
          <Button
            onClick={send}
            disabled={sending || !draft.trim()}
            size="icon"
            className="h-11 w-11 shrink-0"
          >
            {sending ? <Loader2 className="animate-spin" /> : <Send className="-scale-x-100" />}
          </Button>
        </div>
      </Card>
    </VendorLayout>
  )
}
