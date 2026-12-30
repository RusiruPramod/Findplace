import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send, MessageSquare, Image as ImageIcon, ShieldAlert, BadgeCheck, X, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../services/geo';
import { subscribeConversationMessages, uploadPropertyMedia } from '../services/store';
import { isFirebaseConfigured } from '../config/firebase';
import EmptyState from '../components/common/EmptyState';

export default function MessagesPage() {
  const { state, currentUser, sendMessage, openAuthModal, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const [activeId, setActiveId] = useState(searchParams.get('conv') || '');
  const [liveMessages, setLiveMessages] = useState(null);
  const [draft, setDraft] = useState('');
  const [blockedWarning, setBlockedWarning] = useState(false);
  const [attachedImage, setAttachedImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const endRef = useRef(null);

  const conversations = useMemo(
    () =>
      currentUser
        ? state.conversations
            .filter((c) => c.participants?.includes(currentUser.id))
            .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
        : [],
    [state.conversations, currentUser]
  );

  useEffect(() => {
    if (!activeId && conversations.length > 0) setActiveId(conversations[0].id);
  }, [activeId, conversations]);

  const activeConv = conversations.find((c) => c.id === activeId);

  useEffect(() => {
    setLiveMessages(null);
    if (!isFirebaseConfigured || !activeId) return undefined;
    return subscribeConversationMessages(activeId, (msgs) => {
      if (msgs.length > 0) setLiveMessages(msgs);
    });
  }, [activeId]);

  const displayedMessages = liveMessages || activeConv?.messages || [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedMessages.length]);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={MessageSquare}
          title="Sign in to chat with Service Providers"
          description="Chat is free for registered users and connects you only with registered boarding providers. Numbers are disabled in chat for your safety."
          action={<button onClick={() => openAuthModal('register')} className="btn-primary">Create Free Account</button>}
        />
      </div>
    );
  }

  const numbersBlocked = state.settings.chatNumbersBlocked !== false;

  const handleDraftChange = (e) => {
    const raw = e.target.value;
    if (numbersBlocked && /\p{N}/u.test(raw)) {
      const stripped = raw.replace(/\p{N}/gu, '');
      setDraft(stripped);
      setBlockedWarning(true);
      setTimeout(() => setBlockedWarning(false), 3200);
      return;
    }
    setDraft(raw);
    setBlockedWarning(false);
  };

  const handleAttachPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadPropertyMedia(currentUser.id, `chat-${activeConv?.id || 'thread'}`, file);
      setAttachedImage(url);
    } catch {
      showToast('Could not attach photo', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!draft.trim() && !attachedImage) return;
    const ok = sendMessage(activeConv.id, draft, attachedImage);
    if (ok) {
      setDraft('');
      setAttachedImage('');
      setBlockedWarning(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Messages</h1>
          <p className="text-sm text-slate-500">
            Chat directly with registered Service Providers — text &amp; photos only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
            <Sparkles className="h-3.5 w-3.5" />
            Free First-Time Chat
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200/70">
            <BadgeCheck className="h-3.5 w-3.5" />
            Registered Providers Only
          </span>
        </div>
      </div>

      {conversations.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            description="Open any boarding listing and tap Chat Free with Owner to start messaging."
          />
        </div>
      ) : (
        <div className="card mt-6 grid h-[620px] overflow-hidden md:grid-cols-12">
          {/* Threads */}
          <div className="overflow-y-auto border-b border-slate-100 md:col-span-4 md:border-b-0 md:border-r">
            {conversations.map((conv) => {
              const otherId = conv.participants.find((id) => id !== currentUser.id);
              const otherName = conv.participantNames?.[otherId] || 'Provider';
              const active = conv.id === activeConv?.id;
              return (
                <button
                  key={conv.id}
                  onClick={() => setActiveId(conv.id)}
                  className={`flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3.5 text-left transition-colors ${
                    active ? 'bg-brand-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                    {otherName.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{otherName}</p>
                    <p className="truncate text-[11px] font-medium text-brand-600">{conv.propertyName}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{conv.lastMessage}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chat Area */}
          <div className="flex flex-col md:col-span-8">
            {activeConv ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {activeConv.participantNames?.[activeConv.participants.find((id) => id !== currentUser.id)] || 'Chat'}
                    </p>
                    <p className="text-xs text-brand-600">{activeConv.propertyName}</p>
                  </div>
                  <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600 sm:inline">
                    Text &amp; photos only · No numbers
                  </span>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-5">
                  {displayedMessages.map((msg) => {
                    const mine = msg.senderId === currentUser.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[78%] overflow-hidden rounded-2xl shadow-sm ${
                            mine
                              ? 'rounded-br-md bg-brand-600 text-white'
                              : 'rounded-bl-md border border-slate-100 bg-white text-slate-800'
                          }`}
                        >
                          {msg.image && (
                            <img
                              src={msg.image}
                              alt="Chat attachment"
                              className="max-h-60 w-full object-cover"
                            />
                          )}
                          {msg.text && <p className="px-4 py-2.5 text-sm">{msg.text}</p>}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-slate-400">{formatDateTime(msg.createdAt)}</span>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>

                {/* Safety Notice */}
                {blockedWarning && (
                  <div className="flex items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>Numbers are disabled in chat. Please send text messages or photos only.</span>
                  </div>
                )}

                {/* Pending Photo Preview */}
                {attachedImage && (
                  <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50 px-4 py-2">
                    <div className="relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200">
                      <img src={attachedImage} alt="Preview" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAttachedImage('')}
                        className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/80 p-0.5 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-xs font-medium text-slate-600">Photo ready to send</span>
                  </div>
                )}

                <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 bg-white p-3.5">
                  <label
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-600"
                    title="Send a photo"
                  >
                    <ImageIcon className={`h-4 w-4 ${uploading ? 'animate-pulse' : ''}`} />
                    <input type="file" accept="image/*" onChange={handleAttachPhoto} className="hidden" />
                  </label>
                  <input
                    type="text"
                    value={draft}
                    onChange={handleDraftChange}
                    onKeyDown={(e) => {
                      if (numbersBlocked && /^[0-9]$/.test(e.key)) {
                        e.preventDefault();
                        setBlockedWarning(true);
                        setTimeout(() => setBlockedWarning(false), 3200);
                      }
                    }}
                    placeholder="Write a message (text only — no numbers)..."
                    className="input-field flex-1"
                  />
                  <button type="submit" disabled={uploading} className="btn-primary shrink-0 px-4">
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
                Select a conversation
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
