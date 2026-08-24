import { useCallback, useEffect, useRef, useState } from 'react'
import { Send, Megaphone, MessageSquare, Loader2, CheckCheck, ArrowRight } from 'lucide-react'
import VendorLayout from '../../components/layouts/VendorLayout'
import api from '../../lib/api'
import { useAuth } from '../../store/authStore'
import { Button } from '../../components/ui/button'
import { Badge } from '../../components/ui/badge'
import { Textarea } from '../../components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog'

interface Msg {
  id: number
  sender_id: number
  sender_name: string
  body: string
  read_at: string | null
  created_on: string
}

interface Conversation {
  peer_id: number
  peer_name: string
  last_body: string
  last_created_on: string
  last_sender_id: number
  unread: number
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// البائع يراسل «إدارة Ebaz» دائماً — لا يحتاج اختيار محادثة
const VENDOR_PEER = { peer_id: 0, peer_name: 'إدارة Ebaz' }

export default function VendorMessagesPage() {
  const { user, isAdmin } = useAuth()
  const staff = isAdmin()

  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedPeer, setSelectedPeer] = useState<Conversation | null>(null)
  const activePeer = staff ? selectedPeer : VENDOR_PEER
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [broadcastOpen, setBroadcastOpen] = useState(false)
  const [broadcastText, setBroadcastText] = useState('')
  const [broadcasting, setBroadcasting] = useState(false)
  const threadRef = useRef<HTMLDivElement>(null)

  const loadConversations = useCallback(() => {
    return api.get('/messages/conversations/')
      .then(res => {
        const list: Conversation[] = Array.isArray(res.data) ? res.data : []
        setConversations(list)
        return list
      })
      .catch(() => [])
  }, [])

  const loadThread = useCallback((peerId: number) => {
    return api.get('/messages/thread/', { params: { peer: peerId } })
      .then(res => setMessages(Array.isArray(res.data) ? res.data : []))
      .catch(() => {})
  }, [])

  // التحميل الأول + اختيار أول محادثة تلقائياً (للإدارة)
  useEffect(() => {
    loadConversations().then(list => {
      if (staff && list.length > 0) {
        setSelectedPeer(prev => prev ?? list[0])
        loadThread(list[0].peer_id)
      } else if (!staff) {
        loadThread(0) // كل رسائل البائع مع الإدارة
      }
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // استقصاء خفيف كل 20 ثانية — يحدّث الخيط والمحادثات
  useEffect(() => {
    const timer = setInterval(() => {
      loadConversations()
      if (activePeer) loadThread(activePeer.peer_id)
    }, 20000)
    return () => clearInterval(timer)
  }, [activePeer, loadConversations, loadThread])

  // تمرير لأسفل عند وصول رسائل جديدة
  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const selectPeer = (conv: Conversation) => {
    setSelectedPeer(conv)
    setMessages([])
    loadThread(conv.peer_id).then(() => {
      setConversations(prev => prev.map(c => c.peer_id === conv.peer_id ? { ...c, unread: 0 } : c))
    })
  }

  const send = async () => {
    const body = draft.trim()
    if (!body || sending) return
    if (staff && !activePeer) return
    setSending(true)
    try {
      // الإدارة ترسل لمحادثة محددة، والبائع يراسل الإدارة (الخادم يوجهها تلقائياً)
      const payload = staff && activePeer
        ? { recipient_id: activePeer.peer_id, body }
        : { body }
      await api.post('/messages/', payload)
      setDraft('')
      if (activePeer) await loadThread(activePeer.peer_id)
      await loadConversations()
    } catch {
      // تجاهل — رسالة خطأ عبر الحالة
    } finally {
      setSending(false)
    }
  }

  const sendBroadcast = async () => {
    const body = broadcastText.trim()
    if (!body || broadcasting) return
    setBroadcasting(true)
    try {
      await api.post('/messages/', { broadcast: true, body })
      setBroadcastText('')
      setBroadcastOpen(false)
      await loadConversations()
    } catch {
    } finally {
      setBroadcasting(false)
    }
  }

  const myId = user?.id ?? -1

  return (
    <VendorLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 flex items-center gap-2">
            <MessageSquare className="text-primary" /> الرسائل
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {staff ? 'تواصل مباشر مع البائعين' : 'تواصل مباشر مع إدارة المنصة'}
          </p>
        </div>
        {staff && (
          <Button onClick={() => setBroadcastOpen(true)} className="gap-2">
            <Megaphone size={16} /> إرسال للجميع
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 h-[calc(100vh-220px)] min-h-[480px]">
        {/* قائمة المحادثات */}
        <div className={`bg-white rounded-2xl shadow-sm border border-gray-100 overflow-y-auto ${activePeer ? 'hidden lg:block' : ''}`}>
          {loading ? (
            <div className="p-6 text-center text-gray-400"><Loader2 className="mx-auto animate-spin" /></div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-gray-400 text-sm">
              {staff ? 'لا توجد محادثات بعد — ستظهر هنا عند رسالة أول بائع' : 'ابدأ المحادثة بإرسال أول رسالة للإدارة'}
            </div>
          ) : conversations.map(conv => (
            <button key={conv.peer_id} onClick={() => selectPeer(conv)}
              className={`w-full text-right p-4 border-b border-gray-50 transition hover:bg-gray-50 ${activePeer?.peer_id === conv.peer_id ? 'bg-primary/5 border-r-4 border-r-primary' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-gray-800 text-sm">{conv.peer_name}</span>
                {conv.unread > 0 && <Badge className="bg-red-500 hover:bg-red-500">{conv.unread}</Badge>}
              </div>
              <div className="text-xs text-gray-400 mt-1 line-clamp-1">
                {conv.last_sender_id === myId ? 'أنت: ' : ''}{conv.last_body}
              </div>
            </button>
          ))}
        </div>

        {/* الخيط */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
          {!activePeer ? (
            <div className="flex-1 flex items-center justify-center text-gray-300">
              <MessageSquare size={64} />
            </div>
          ) : (
            <>
              {/* رأس الخيط */}
              <div className="flex items-center gap-3 p-4 border-b border-gray-100">
                {staff && (
                  <button onClick={() => setSelectedPeer(null)} className="lg:hidden p-1.5 hover:bg-gray-100 rounded-lg">
                    <ArrowRight size={18} />
                  </button>
                )}
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold">
                  {activePeer.peer_name.charAt(0)}
                </div>
                <div className="font-bold text-gray-800 text-sm">{activePeer.peer_name}</div>
              </div>

              {/* الرسائل */}
              <div ref={threadRef} className="flex-1 overflow-y-auto p-4 space-y-2 bg-gray-50/50">
                {messages.length === 0 && (
                  <div className="text-center text-gray-300 py-10 text-sm">لا رسائل بعد — اكتب أول رسالة</div>
                )}
                {messages.map(m => {
                  const mine = m.sender_id === myId
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        mine ? 'bg-primary text-white rounded-bl-sm' : 'bg-white border border-gray-100 text-gray-800 rounded-br-sm'
                      }`}>
                        <div className="whitespace-pre-wrap break-words">{m.body}</div>
                        <div className={`text-[10px] mt-1 flex items-center gap-1 ${mine ? 'text-white/70' : 'text-gray-400'}`}>
                          {formatTime(m.created_on)}
                          {mine && <CheckCheck size={12} className={m.read_at ? 'text-green-300' : ''} />}
                        </div>
                      </div>
                    </div>
                  )
                })}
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
                  placeholder="اكتب رسالتك… (Enter للإرسال)"
                  rows={1}
                  className="min-h-[44px] max-h-32 resize-none"
                />
                <Button onClick={send} disabled={sending || !draft.trim()} size="icon" className="h-11 w-11 shrink-0">
                  {sending ? <Loader2 className="animate-spin" /> : <Send className="-scale-x-100" />}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* نافذة الإرسال الجماعي */}
      <Dialog open={broadcastOpen} onOpenChange={setBroadcastOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="text-primary" /> إرسال رسالة لجميع البائعين
            </DialogTitle>
            <DialogDescription>
              ستصل نسخة خاصة لكل بائع مفعّل، ويمكنك تتبع من قرأها.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={broadcastText}
            onChange={e => setBroadcastText(e.target.value)}
            placeholder="نص الإعلان…"
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setBroadcastOpen(false)}>إلغاء</Button>
            <Button onClick={sendBroadcast} disabled={broadcasting || !broadcastText.trim()} className="gap-2">
              {broadcasting ? <Loader2 className="animate-spin" /> : <Megaphone size={15} />}
              إرسال للجميع
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </VendorLayout>
  )
}
