import { useCallback, useEffect, useRef, useState } from 'react'
import { Send, MessageSquare, Loader2, CheckCheck, MessageCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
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
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
            <MessageSquare className="text-primary" /> {t('vendorMsg.title')}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t('vendorMsg.sub')}</p>
        </div>
      </div>

      <Card className="w-full mx-auto flex flex-col overflow-hidden h-[calc(100vh-230px)] min-h-[460px] shadow-lg hover:shadow-xl transition-shadow duration-300">
        {/* رأس المحادثة */}
        <div className="flex items-center gap-3 p-4 border-b border-border/50 bg-muted/30">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary/80 text-white flex items-center justify-center font-bold shadow-md">
            E
          </div>
          <div>
            <div className="font-bold text-card-foreground">{t('vendorMsg.adminName')}</div>
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
              {t('vendorMsg.onlineNow')}
            </div>
          </div>
        </div>

        {/* الرسائل */}
        <div ref={threadRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/20">
          {loading ? (
            <div className="text-center text-muted-foreground py-8">
              <Loader2 className="mx-auto animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title={t('vendorMsg.emptyTitle')}
              description={t('vendorMsg.emptySub')}
            />
          ) : (
            messages.map(m => (
              <div key={m.id} className={`flex ${m.mine ? 'justify-start' : 'justify-end'} animate-in slide-in-from-bottom-2 duration-300`}>
                <div className={`inline-flex max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-sm transition-all hover:shadow-md ${
                  m.mine
                    ? 'bg-primary text-primary-foreground rounded-bl-sm'
                    : 'bg-card border border-border/50 text-card-foreground rounded-br-sm'
                }`}>
                  <div>
                    <div className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</div>
                    <div className={`text-[10px] mt-2 flex items-center gap-1 ${m.mine ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                      {formatTime(m.created_on)}
                      {m.mine && <CheckCheck size={12} className="inline" />}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* المحرر */}
        <div className="p-3 sm:p-4 border-t border-border/50 flex items-end gap-2 sm:gap-3 bg-card">
          <Textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder={t('vendorMsg.inputPh')}
            rows={1}
            className="min-h-[44px] sm:min-h-[48px] max-h-32 resize-none border-border/50 focus-visible:ring-primary/30 bg-muted/30 text-sm"
          />
          <Button
            onClick={send}
            disabled={sending || !draft.trim()}
            size="icon"
            className="h-11 sm:h-12 w-11 sm:w-12 shrink-0 shadow-md hover:shadow-lg transition-all hover:scale-105 disabled:scale-100"
          >
            {sending ? <Loader2 className="animate-spin" size={18} /> : <Send className="-scale-x-100" size={16} />}
          </Button>
        </div>
      </Card>
    </VendorLayout>
  )
}