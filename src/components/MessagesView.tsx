import { MessageSquare, Plus, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, getAuthIdentifierEmail, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatTimeShort,
  formatTimestamp,
  LIMITS,
  sanitizeId,
  type ConversationRecord,
  type MessageRecord,
  type OrderRecord,
} from '../types';

interface MessagesViewProps {
  user: { uid: string; displayName: string | null; email: string | null; phoneNumber?: string | null } | null;
  isAdmin: boolean;
  conversations: ConversationRecord[];
  orders: OrderRecord[];
  loading: boolean;
  onSignIn: () => Promise<void>;
  initialConvoId?: string | null;
  draftOrderRef?: OrderRecord | null;
  onClearDraftOrder?: () => void;
}

export function MessagesView({
  user,
  isAdmin,
  conversations,
  orders,
  loading,
  onSignIn,
  initialConvoId,
  draftOrderRef,
  onClearDraftOrder,
}: MessagesViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(initialConvoId || null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const [showNewForm, setShowNewForm] = useState(Boolean(draftOrderRef));
  const [newSubject, setNewSubject] = useState(
    draftOrderRef ? `Question about ${draftOrderRef.orderNumber}` : ''
  );
  const [newOrderId, setNewOrderId] = useState(draftOrderRef?.id || '');
  const [newBody, setNewBody] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (draftOrderRef) {
      const existing = conversations.find((c) => c.orderId === draftOrderRef.id);
      if (existing) {
        setSelectedId(existing.id);
        setShowNewForm(false);
      } else {
        setNewOrderId(draftOrderRef.id);
        setNewSubject(`Question about ${draftOrderRef.orderNumber}`);
        setShowNewForm(true);
      }
      onClearDraftOrder?.();
    }
  }, [draftOrderRef, conversations, onClearDraftOrder]);

  useEffect(() => {
    if (initialConvoId) {
      setSelectedId(initialConvoId);
      setShowNewForm(false);
    } else if (!selectedId && !showNewForm && conversations.length > 0) {
      setSelectedId(conversations[0].id);
    }
  }, [initialConvoId, conversations, selectedId, showNewForm]);

  const activeConvo = conversations.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (!user || !activeConvo) {
      setMessages([]);
      return;
    }

    const msgPath = `conversations/${activeConvo.id}/messages`;
    const q = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessageRecord, 'id'>) }))
        );
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, msgPath);
      }
    );

    // Clear unread flag if applicable
    if (isAdmin && activeConvo.unreadByStudio) {
      updateDoc(doc(db, 'conversations', activeConvo.id), {
        unreadByStudio: false,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } else if (!isAdmin && activeConvo.unreadByCustomer) {
      updateDoc(doc(db, 'conversations', activeConvo.id), {
        unreadByCustomer: false,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }

    return unsubscribe;
  }, [user, activeConvo?.id, isAdmin]);

  const handleStartConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg('');

    if (newSubject.trim().length < 2 || newBody.trim().length < 2) {
      setErrorMsg('Please enter both a subject and a message.');
      return;
    }

    setSending(true);
    try {
      const convoId = sanitizeId(`conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const linkedOrder = orders.find((o) => o.id === newOrderId);
      const batch = writeBatch(db);

      const convoPayload: Record<string, unknown> = {
        customerId: user.uid,
        customerName: (user.displayName || user.phoneNumber || 'Customer').slice(0, LIMITS.NAME_MAX),
        customerEmail: getAuthIdentifierEmail(user),
        subject: newSubject.trim().slice(0, LIMITS.SUBJECT_MAX),
        lastMessagePreview: newBody.trim().slice(0, 190),
        lastSenderRole: 'customer',
        status: 'open',
        unreadByStudio: true,
        unreadByCustomer: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (linkedOrder) {
        convoPayload.orderId = linkedOrder.id;
        convoPayload.orderNumber = linkedOrder.orderNumber;
      }

      batch.set(doc(db, 'conversations', convoId), convoPayload);
      batch.set(doc(db, 'conversations', convoId, 'messages', sanitizeId(`msg_${Date.now()}`)), {
        senderId: user.uid,
        senderName: (user.displayName || user.phoneNumber || 'Customer').slice(0, LIMITS.NAME_MAX),
        senderRole: 'customer',
        body: newBody.trim().slice(0, LIMITS.MESSAGE_MAX),
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setSelectedId(convoId);
      setShowNewForm(false);
      setNewSubject('');
      setNewBody('');
      setNewOrderId('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'conversations');
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeConvo || !replyText.trim()) return;
    setSending(true);
    setErrorMsg('');

    try {
      const role = isAdmin ? 'studio' : 'customer';
      const batch = writeBatch(db);
      const msgBody = replyText.trim().slice(0, LIMITS.MESSAGE_MAX);

      batch.set(
        doc(db, 'conversations', activeConvo.id, 'messages', sanitizeId(`msg_${Date.now()}`)),
        {
          senderId: user.uid,
          senderName: (isAdmin ? 'KalaKritti Studio' : user.displayName || 'Customer').slice(0, LIMITS.NAME_MAX),
          senderRole: role,
          body: msgBody,
          createdAt: serverTimestamp(),
        }
      );

      batch.update(doc(db, 'conversations', activeConvo.id), {
        lastMessagePreview: msgBody.slice(0, 190),
        lastSenderRole: role,
        unreadByStudio: role === 'customer',
        unreadByCustomer: role === 'studio',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setReplyText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `conversations/${activeConvo.id}/messages`);
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-5 py-20 text-center">
        <div className="w-14 h-14 rounded-full bg-[#F177A4] border-2 border-[#07002F] flex items-center justify-center mx-auto mb-5">
          <MessageSquare className="w-7 h-7 text-[#07002F]" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-ink tracking-[-0.025em] mb-3">
          Studio Messages
        </h1>
        <p className="text-sm sm:text-base text-clay leading-relaxed mb-7">
          Sign in with your mobile number to message KalaKritti Crafts directly about DIY kit colors, Tempera refills, or order progress.
        </p>
        <button
          type="button"
          onClick={() => onSignIn()}
          className="px-7 py-3.5 rounded-full bg-[#07002F] dark:bg-[#50B3FF] text-[#FAFAFA] dark:text-[#07002F] text-sm font-bold hover:bg-[#9D2F55] dark:hover:bg-[#F177A4] transition-colors cursor-pointer"
        >
          Sign in with Mobile Number
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-sm text-clay mb-2">{isAdmin ? 'Studio Inbox' : 'Direct Support'}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            Messages
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowNewForm(true);
            setSelectedId(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sage text-white text-sm font-medium hover:bg-sage-deep transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Message
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[520px]">
        {/* Conversation List */}
        <div className="lg:col-span-4 bg-card border border-oat rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-oat text-xs font-semibold text-clay">
            Conversations ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-oat/70">
            {loading ? (
              <p className="p-6 text-sm text-clay">Loading messages...</p>
            ) : conversations.length === 0 ? (
              <p className="p-6 text-sm text-clay leading-relaxed">
                No threads yet. Start a message to ask about custom colors, brushes, or an active order.
              </p>
            ) : (
              conversations.map((c) => {
                const active = activeConvo?.id === c.id && !showNewForm;
                const unread = isAdmin ? c.unreadByStudio : c.unreadByCustomer;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(c.id);
                      setShowNewForm(false);
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      active ? 'bg-sage-soft/70' : 'hover:bg-linen/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`text-sm truncate ${unread ? 'font-bold text-ink' : 'font-semibold text-ink'}`}>
                        {c.subject}
                      </span>
                      <span className="text-[11px] text-clay whitespace-nowrap shrink-0">
                        {formatTimestamp(c.updatedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-clay truncate">
                      {isAdmin ? `${c.customerName} · ` : ''}
                      {c.orderNumber ? `${c.orderNumber} · ` : ''}
                      {unread ? 'Unread' : c.status}
                    </p>
                    <p className="text-xs text-clay/90 mt-1 line-clamp-1">
                      {c.lastMessagePreview}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Thread Panel or New Form */}
        <div className="lg:col-span-8 bg-card border border-oat rounded-2xl flex flex-col overflow-hidden">
          {showNewForm ? (
            <form onSubmit={handleStartConversation} className="p-6 sm:p-8 flex flex-col h-full space-y-4">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Start a conversation with KalaKritti
              </h2>
              <div>
                <label htmlFor="msg-subject" className="block text-xs font-semibold text-ink mb-1.5">
                  Subject
                </label>
                <input
                  id="msg-subject"
                  type="text"
                  required
                  maxLength={LIMITS.SUBJECT_MAX}
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g., Pastel palette request for Blossom Muse Kit"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-oat bg-paper text-sm text-ink focus:outline-none focus:border-sage"
                />
              </div>

              {orders.length > 0 ? (
                <div>
                  <label htmlFor="msg-order" className="block text-xs font-semibold text-ink mb-1.5">
                    Link to an Order (optional)
                  </label>
                  <select
                    id="msg-order"
                    value={newOrderId}
                    onChange={(e) => setNewOrderId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-oat bg-paper text-sm text-ink focus:outline-none focus:border-sage"
                  >
                    <option value="">General question (no order linked)</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.itemsSummary}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="flex-1 flex flex-col">
                <label htmlFor="msg-body" className="block text-xs font-semibold text-ink mb-1.5">
                  Message
                </label>
                <textarea
                  id="msg-body"
                  required
                  rows={6}
                  maxLength={LIMITS.MESSAGE_MAX}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Write your question, color tweak, or gift request here..."
                  className="w-full flex-1 px-3.5 py-2.5 rounded-lg border border-oat bg-paper text-sm text-ink focus:outline-none focus:border-sage resize-none"
                />
              </div>

              {errorMsg ? <p className="text-xs text-rust font-medium">{errorMsg}</p> : null}

              <div className="flex items-center justify-end gap-3 pt-2">
                {conversations.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowNewForm(false)}
                    className="px-4 py-2.5 rounded-lg border border-oat text-sm font-medium text-clay hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sage text-white text-sm font-medium hover:bg-sage-deep disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {sending ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          ) : activeConvo ? (
            <>
              <div className="px-6 py-4 border-b border-oat flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-semibold text-ink truncate">
                    {activeConvo.subject}
                  </h2>
                  <p className="text-xs text-clay">
                    {activeConvo.customerName}
                    {activeConvo.orderNumber ? ` · Order ${activeConvo.orderNumber}` : ''}
                    {` · ${activeConvo.status}`}
                  </p>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateDoc(doc(db, 'conversations', activeConvo.id), {
                        status: activeConvo.status === 'open' ? 'resolved' : 'open',
                        updatedAt: serverTimestamp(),
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-oat text-xs font-medium text-ink hover:bg-linen transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {activeConvo.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                  </button>
                ) : null}
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-paper/50 max-h-[400px]">
                {messages.map((m) => {
                  const mine = isAdmin ? m.senderRole === 'studio' : m.senderRole === 'customer';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-clay mb-1 px-1">
                        {m.senderName} · {formatTimeShort(m.createdAt)}
                      </span>
                      <div
                        className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                          mine
                            ? 'bg-sage text-white rounded-br-sm'
                            : 'bg-card border border-oat text-ink rounded-bl-sm'
                        }`}
                      >
                        {m.body}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSendReply} className="p-4 border-t border-oat bg-card flex items-end gap-3">
                <textarea
                  rows={1}
                  maxLength={LIMITS.MESSAGE_MAX}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply(e);
                    }
                  }}
                  placeholder={isAdmin ? 'Reply as KalaKritti Studio...' : 'Write a reply...'}
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-oat bg-paper text-sm text-ink focus:outline-none focus:border-sage resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-sage text-white text-sm font-medium hover:bg-sage-deep disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <MessageSquare className="w-9 h-9 text-clay mb-3" />
              <p className="font-display text-xl text-ink mb-2">Select a conversation</p>
              <p className="text-sm text-clay">
                Choose a thread on the left or click New Message to contact the studio.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
