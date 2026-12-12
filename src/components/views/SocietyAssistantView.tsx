import React, { useMemo, useRef, useState } from 'react';
import { Bot, Check, Copy, RotateCcw, Send, User } from 'lucide-react';
import { DEFAULT_GUARD_STATIONS, selectNearestAndBackupGuards } from '../../lib/seedData';
import {
  BulkService,
  DailySupply,
  FlatBill,
  FlatListing,
  GuardStation,
  SocietyNotice,
  UserProfile,
  UserRoleView,
  formatInr,
} from '../../types/resinet';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface SocietyAssistantViewProps {
  profile: UserProfile;
  isAdmin: boolean;
  activeRoleView: UserRoleView;
  supplies: DailySupply[];
  bills: FlatBill[];
  notices: SocietyNotice[];
  guards: GuardStation[];
  listings: FlatListing[];
  bulkServices: BulkService[];
  compact?: boolean;
}

export const SocietyAssistantView: React.FC<SocietyAssistantViewProps> = ({
  profile,
  isAdmin,
  activeRoleView,
  supplies,
  bills,
  notices,
  guards,
  listings,
  bulkServices,
  compact = false,
}) => {
  const isAdminMode = isAdmin && activeRoleView === 'admin';

  const initialGreeting = useMemo<AssistantMessage>(
    () => ({
      id: 'welcome-msg',
      role: 'assistant',
      content: isAdminMode
        ? `Hello ${profile.displayName}. I can help you draft tower notices, summarize pending maintenance dues across flats, organize bulk vendor campaigns, or review guard dispatch readiness.`
        : `Hello ${profile.displayName} (Flat ${profile.flatNumber}). Ask me about your milk, newspaper, and grocery deliveries, maintenance bills, nearest-guard SOS escalation, flat listings, or help drafting a society message.`,
    }),
    [isAdminMode, profile.displayName, profile.flatNumber]
  );

  const [messages, setMessages] = useState<AssistantMessage[]>([initialGreeting]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const quickPrompts = isAdminMode
    ? [
        'Summarize open maintenance dues & collection priority',
        'Draft an urgent water tank cleaning notice for Tower B',
        'Draft a bulk AC service group offer announcement',
        'Check nearest guard coverage and SOS readiness',
      ]
    : [
        'Summarize my pending flat bills and due dates',
        'Calculate my monthly milk, newspaper & grocery spend',
        'How does nearest-guard SOS backup escalation work?',
        'Draft a clean 3BHK flat listing description for sale',
      ];

  const buildSocietyContext = () => {
    const activeSupplies = supplies.filter((s) => s.status !== 'paused');
    const pendingBills = bills.filter((b) => b.status === 'pending' || b.status === 'overdue');
    const pendingTotal = pendingBills.reduce((acc, b) => acc + b.amount, 0);
    const activeStations = guards.length > 0 ? guards : DEFAULT_GUARD_STATIONS;
    const { nearest, backup } = selectNearestAndBackupGuards(profile.tower, activeStations);

    return {
      roleView: isAdminMode ? 'admin' : 'resident',
      tower: profile.tower,
      flatNumber: profile.flatNumber,
      suppliesSummary:
        supplies.length === 0
          ? 'No daily supplies configured yet.'
          : `${activeSupplies.length} active of ${supplies.length} total (${supplies
              .slice(0, 6)
              .map((s) => `${s.itemName} x${s.quantity} [${s.status}, ${s.schedule}, ₹${s.unitPrice}]`)
              .join('; ')})`,
      billsSummary:
        bills.length === 0
          ? 'No bills recorded yet.'
          : `${pendingBills.length} unpaid totaling ${formatInr(pendingTotal)} (${pendingBills
              .slice(0, 5)
              .map((b) => `${b.title}: ${formatInr(b.amount)} due ${b.dueDate} [${b.status}]`)
              .join('; ')})`,
      noticesSummary:
        notices.length === 0
          ? 'No notices posted.'
          : notices
              .slice(0, 4)
              .map((n) => `[${n.targetTower}/${n.priority}] ${n.title}`)
              .join('; '),
      guardsSummary: `Nearest for ${profile.tower}: ${nearest.name} (${nearest.post}, ~${nearest.responseTimeSec}s, ${nearest.status}). Backup: ${backup.name} (${backup.post}).`,
      listingsSummary: `${listings.filter((l) => l.status !== 'closed').length} active flat listings.`,
      bulkServicesSummary:
        bulkServices.length === 0
          ? 'No active bulk campaigns.'
          : bulkServices
              .slice(0, 4)
              .map(
                (bs) =>
                  `${bs.serviceTitle} at ${formatInr(bs.bulkPrice)} (${bs.joinedCount}/${bs.targetFlats} flats)`
              )
              .join('; '),
    };
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg(null);
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const assistantPlaceholderId = `a-${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];

    setMessages([...nextHistory, { id: assistantPlaceholderId, role: 'assistant', content: '' }]);
    setInput('');
    setIsStreaming(true);

    try {
      const response = await fetch('/api/society-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          societyContext: buildSocietyContext(),
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Assistant request failed (${response.status}).`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Unable to read assistant stream.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payloadStr = line.slice(6).trim();
          if (!payloadStr) continue;

          const parsed = JSON.parse(payloadStr) as {
            text?: string;
            error?: string;
            done?: boolean;
          };

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (parsed.text) {
            accumulated += parsed.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantPlaceholderId ? { ...m, content: accumulated } : m
              )
            );
          }
        }
      }

      if (!accumulated) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholderId
              ? { ...m, content: 'No response returned. Please try asking again.' }
              : m
          )
        );
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to reach Society Assistant.';
      setErrorMsg(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantPlaceholderId));
    } finally {
      setIsStreaming(false);
      setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleReset = () => {
    if (isStreaming) return;
    setMessages([initialGreeting]);
    setErrorMsg(null);
  };

  return (
    <div className={compact ? 'flex flex-col h-full' : 'space-y-6'}>
      {!compact && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-700 mb-1">
              {isAdminMode ? 'Admin Productivity Assistant' : `Flat ${profile.flatNumber} Helper`}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              RESINET Society Assistant
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Get instant help with daily supply math, dues summaries, notice drafting, flat
              listings, and emergency protocols.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={isStreaming}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Conversation
          </button>
        </div>
      )}

      <div
        className={`bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden ${
          compact ? 'flex-1 border-0 rounded-none' : 'min-h-[540px] max-h-[680px]'
        }`}
      >
        {/* Quick Prompt Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isStreaming}
              onClick={() => void sendMessage(prompt)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors text-left cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    isUser
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div
                  className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.content || (isStreaming ? 'Thinking...' : '')}
                  {!isUser && msg.content && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-700" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={scrollEndRef} />
        </div>

        {errorMsg && (
          <div className="mx-4 sm:mx-6 mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
            maxLength={1500}
            placeholder={
              isAdminMode
                ? 'Ask to draft a notice, analyze dues, or plan vendor schedules...'
                : 'Ask about your supplies, bills, SOS fallback, or flat listings...'
            }
            className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {isStreaming ? 'Replying...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
};
