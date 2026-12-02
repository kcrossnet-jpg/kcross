import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  FileText,
  Mail,
  Paperclip,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PRODUCTS } from '../data/catalog';
import {
  clearGmailSession,
  connectGmailAccount,
  createGmailOrderDraft,
  getGmailSession,
  GmailDispatchResult,
  GmailSession,
  sendGmailOrderMessage,
  subscribeGmailSession,
} from '../services/gmailService';
import { OrderRecord } from '../types/store';
import {
  buildOrderGmailTemplate,
  DEFAULT_STORE_FROM_EMAIL,
  DEFAULT_STORE_REPLY_TO_EMAIL,
  validateGmailComposeInput,
} from '../utils/gmailMime';
import { getOrderPdfFilename, triggerOrderPdfDownload } from '../utils/orderPdf';
import { formatINR, getOrderStageLabel, ORDER_TIMELINE_STEPS } from '../utils/storeLogic';

interface GmailOrderComposerModalProps {
  order: OrderRecord | null;
  onClose: () => void;
  onSuccess?: (result: GmailDispatchResult) => void;
}

export const GmailOrderComposerModal: React.FC<GmailOrderComposerModalProps> = ({
  order,
  onClose,
  onSuccess,
}) => {
  const [gmailSession, setGmailSession] = useState<GmailSession | null>(() => getGmailSession());
  const [selectedStatus, setSelectedStatus] = useState<OrderRecord['status']>('Confirmed');
  const [fromEmail, setFromEmail] = useState(DEFAULT_STORE_FROM_EMAIL);
  const [replyToEmail, setReplyToEmail] = useState(DEFAULT_STORE_REPLY_TO_EMAIL);
  const [toEmail, setToEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [attachPdf, setAttachPdf] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [pendingConfirmMode, setPendingConfirmMode] = useState<'send' | 'draft' | null>(null);
  const [dispatchResult, setDispatchResult] = useState<GmailDispatchResult | null>(null);

  useEffect(() => {
    setGmailSession(getGmailSession());
    return subscribeGmailSession((next) => {
      setGmailSession(next);
    });
  }, []);

  useEffect(() => {
    if (!order) return;
    const activeSession = getGmailSession();
    const initialFrom = activeSession?.email || DEFAULT_STORE_FROM_EMAIL;
    const template = buildOrderGmailTemplate(order, {
      fromEmail: initialFrom,
      replyToEmail: DEFAULT_STORE_REPLY_TO_EMAIL,
      targetStatus: order.status,
      catalog: PRODUCTS,
    });
    setSelectedStatus(order.status);
    setFromEmail(template.fromEmail);
    setReplyToEmail(template.replyToEmail);
    setToEmail(template.toEmail);
    setSubject(template.subject);
    setBodyText(template.bodyText);
    setAttachPdf(true);
    setFieldErrors({});
    setActionError(null);
    setPendingConfirmMode(null);
    setDispatchResult(null);
  }, [order]);

  const pdfFilename = useMemo(
    () => (order ? getOrderPdfFilename(order.orderNumber) : 'kcross-order-invoice.pdf'),
    [order]
  );

  if (!order) return null;

  const handleConnectGoogle = async (): Promise<GmailSession | null> => {
    setActionError(null);
    setIsConnecting(true);
    try {
      const session = await connectGmailAccount();
      setGmailSession(session);
      if (
        session.email &&
        (!fromEmail.trim() || fromEmail.trim() === DEFAULT_STORE_FROM_EMAIL)
      ) {
        setFromEmail(session.email);
      }
      return session;
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to connect your Google account.'
      );
      return null;
    } finally {
      setIsConnecting(false);
    }
  };

  const handleRebuildTemplate = (statusOverride?: OrderRecord['status']) => {
    const nextStatus = statusOverride ?? selectedStatus;
    const template = buildOrderGmailTemplate(order, {
      fromEmail: fromEmail.trim() || gmailSession?.email || DEFAULT_STORE_FROM_EMAIL,
      replyToEmail: replyToEmail.trim() || DEFAULT_STORE_REPLY_TO_EMAIL,
      targetStatus: nextStatus,
      catalog: PRODUCTS,
    });
    setSubject(template.subject);
    setBodyText(template.bodyText);
    if (!toEmail.trim()) {
      setToEmail(template.toEmail);
    }
    setFieldErrors({});
    setActionError(null);
  };

  const handleRequestAction = (mode: 'send' | 'draft') => {
    setActionError(null);
    setDispatchResult(null);
    const errors = validateGmailComposeInput({
      fromEmail,
      replyToEmail,
      toEmail,
      subject,
      bodyText,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setPendingConfirmMode(mode);
  };

  const handleConfirmExecute = async () => {
    if (!pendingConfirmMode) return;
    setActionError(null);

    if (!getGmailSession()?.accessToken) {
      const connected = await handleConnectGoogle();
      if (!connected) return;
    }

    setIsDispatching(true);
    try {
      const payload = {
        order,
        fromEmail: fromEmail.trim(),
        replyToEmail: replyToEmail.trim(),
        toEmail: toEmail.trim(),
        subject: subject.trim(),
        bodyText,
        attachPdf,
      };
      const result =
        pendingConfirmMode === 'send'
          ? await sendGmailOrderMessage(payload)
          : await createGmailOrderDraft(payload);

      setDispatchResult(result);
      setPendingConfirmMode(null);
      if (onSuccess) {
        onSuccess(result);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to complete Gmail request right now.'
      );
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241115]/55 p-3 sm:p-5 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDispatching) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gmail-composer-title"
        className="w-full max-w-2xl rounded-2xl border border-[#EFE3E3] bg-[#FDFBF9] shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EFE3E3] bg-white px-5 sm:px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Gmail Website Order Mailer</span>
            </div>
            <h2
              id="gmail-composer-title"
              className="mt-1 font-display text-xl sm:text-2xl font-medium text-[#241115] truncate"
            >
              Order #{order.orderNumber} · {formatINR(order.total)}
            </h2>
            <p className="text-xs text-[#755A60]">
              Build, customize sender / alias email ID, attach PDF receipt, and send or save to Gmail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDispatching}
            aria-label="Close Gmail order composer"
            className="rounded-lg border border-[#EFE3E3] bg-white p-2 text-[#593E43] hover:border-[#241115] hover:text-[#241115] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Google / Gmail Connection Card */}
          <div className="rounded-xl border border-[#EFE3E3] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            {gmailSession ? (
              <>
                <div className="min-w-0 space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E462A]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Gmail Connected</span>
                  </div>
                  <p className="text-xs text-[#593E43] truncate">
                    Signed in as <strong className="text-[#241115]">{gmailSession.email}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleConnectGoogle()}
                    disabled={isConnecting || isDispatching}
                    className="rounded-lg border border-[#EFE3E3] bg-white px-3 py-1.5 text-xs font-semibold text-[#241115] hover:border-[#241115] disabled:opacity-60"
                  >
                    {isConnecting ? 'Switching...' : 'Switch Gmail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => clearGmailSession()}
                    disabled={isDispatching}
                    className="rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-1.5 text-xs font-semibold text-[#755A60] hover:text-[#241115] disabled:opacity-60"
                  >
                    Disconnect
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-semibold text-[#241115]">
                    Connect your Gmail account to send emails or save drafts
                  </p>
                  <p className="text-[11px] text-[#755A60]">
                    Your Google authorization stays in browser memory only and clears when you sign out.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleConnectGoogle()}
                  disabled={isConnecting || isDispatching}
                  aria-label="Sign in with Google to connect Gmail"
                  className="gsi-material-button inline-flex items-center gap-2.5 rounded-lg border border-[#747775]/40 bg-white px-4 py-2 text-xs font-semibold text-[#1F1F1F] shadow-sm transition-colors hover:border-[#241115] hover:bg-[#F8FAFD] disabled:opacity-60 shrink-0"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{isConnecting ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>
              </>
            )}
          </div>

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#F5C2C7] bg-[#FDF2F2] p-3.5 text-xs text-[#842029]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}

          {dispatchResult && (
            <div
              role="status"
              className="rounded-xl border border-[#C6DFCB] bg-[#F3FAF5] p-4 space-y-1.5 text-xs text-[#1E462A]"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {dispatchResult.mode === 'send'
                    ? `Order email sent to ${dispatchResult.toEmail}`
                    : `Draft saved in Gmail (${dispatchResult.senderAccountEmail})`}
                </span>
              </div>
              <p className="text-[#2D5A3B]">
                Gmail {dispatchResult.mode === 'send' ? 'Message ID' : 'Draft ID'}:{' '}
                <strong className="font-mono-num">{dispatchResult.id}</strong>
                {dispatchResult.attachmentFilename
                  ? ` · Attached ${dispatchResult.attachmentFilename}`
                  : ''}
              </p>
            </div>
          )}

          {/* Mandatory Confirmation Step before Mutating Gmail (Send / Create Draft) */}
          {pendingConfirmMode ? (
            <div className="rounded-xl border-2 border-[#B91C1C] bg-white p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-medium text-[#241115]">
                    {pendingConfirmMode === 'send'
                      ? 'Confirm Sending Order Email via Gmail?'
                      : 'Confirm Saving Order Draft in Gmail?'}
                  </h3>
                  <p className="text-xs text-[#755A60] mt-0.5">
                    {pendingConfirmMode === 'send'
                      ? 'Please verify the sender, recipient, and order details below before sending.'
                      : 'Review the draft details below before saving it to your Gmail drafts folder.'}
                  </p>
                </div>
              </div>

              <dl className="rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] p-3.5 space-y-1.5 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <dt className="font-semibold text-[#755A60] w-24 shrink-0">From Email ID:</dt>
                  <dd className="text-[#241115] font-medium break-all">
                    {fromEmail.trim() || gmailSession?.email || 'Signed-in Gmail account'}
                  </dd>
                </div>
                {replyToEmail.trim() && (
                  <div className="flex flex-wrap gap-1.5">
                    <dt className="font-semibold text-[#755A60] w-24 shrink-0">Reply-To:</dt>
                    <dd className="text-[#241115] break-all">{replyToEmail.trim()}</dd>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  <dt className="font-semibold text-[#755A60] w-24 shrink-0">To Customer:</dt>
                  <dd className="text-[#241115] font-semibold break-all">{toEmail.trim()}</dd>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <dt className="font-semibold text-[#755A60] w-24 shrink-0">Subject:</dt>
                  <dd className="text-[#241115]">{subject.trim()}</dd>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <dt className="font-semibold text-[#755A60] w-24 shrink-0">Attachment:</dt>
                  <dd className="text-[#241115]">
                    {attachPdf ? `${pdfFilename} (Tax Invoice PDF)` : 'None'}
                  </dd>
                </div>
              </dl>

              {!gmailSession && (
                <p className="text-xs text-[#991B1B]">
                  You will be asked to authorize your Google account so Gmail can complete this
                  request.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isDispatching || isConnecting}
                  onClick={() => setPendingConfirmMode(null)}
                  className="rounded-lg border border-[#EFE3E3] bg-white px-4 py-2.5 text-xs font-semibold text-[#241115] hover:border-[#241115] disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isDispatching || isConnecting}
                  onClick={() => void handleConfirmExecute()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isDispatching || isConnecting
                      ? pendingConfirmMode === 'send'
                        ? 'Sending...'
                        : 'Saving Draft...'
                      : pendingConfirmMode === 'send'
                        ? 'Confirm & Send Email'
                        : 'Confirm & Save Draft'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Order Stage Template Builder Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE3E3] bg-white px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label htmlFor="gmail-order-stage" className="font-semibold text-[#241115]">
                    Build Message for Stage:
                  </label>
                  <select
                    id="gmail-order-stage"
                    value={selectedStatus}
                    onChange={(e) => {
                      const next = e.target.value as OrderRecord['status'];
                      setSelectedStatus(next);
                      handleRebuildTemplate(next);
                    }}
                    className="rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-2.5 py-1.5 text-xs font-medium text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                  >
                    {ORDER_TIMELINE_STEPS.map((step) => (
                      <option key={step.status} value={step.status}>
                        {step.stage} ({step.status})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => handleRebuildTemplate()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-1.5 text-xs font-semibold text-[#241115] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rebuild from Order ({getOrderStageLabel(selectedStatus)})</span>
                </button>
              </div>

              {/* From + Reply-To (Send from another mail ID) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="gmail-from-email"
                    className="block text-xs font-semibold text-[#241115] mb-1"
                  >
                    From Email ID (Gmail or Verified Alias)
                  </label>
                  <input
                    id="gmail-from-email"
                    type="email"
                    value={fromEmail}
                    onChange={(e) => {
                      setFromEmail(e.target.value);
                      setFieldErrors((p) => ({ ...p, fromEmail: '' }));
                    }}
                    placeholder={gmailSession?.email || DEFAULT_STORE_FROM_EMAIL}
                    className="w-full rounded-lg border border-[#EFE3E3] bg-white px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                  />
                  {fieldErrors.fromEmail && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.fromEmail}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                    {gmailSession?.email && (
                      <button
                        type="button"
                        onClick={() => setFromEmail(gmailSession.email)}
                        className="rounded border border-[#EFE3E3] bg-white px-2 py-0.5 text-[#593E43] hover:border-[#B91C1C] hover:text-[#241115]"
                      >
                        Use {gmailSession.email}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setFromEmail(DEFAULT_STORE_FROM_EMAIL)}
                      className="rounded border border-[#EFE3E3] bg-white px-2 py-0.5 text-[#593E43] hover:border-[#B91C1C] hover:text-[#241115]"
                    >
                      Use {DEFAULT_STORE_FROM_EMAIL}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="gmail-reply-to"
                    className="block text-xs font-semibold text-[#241115] mb-1"
                  >
                    Reply-To Email ID (optional)
                  </label>
                  <input
                    id="gmail-reply-to"
                    type="email"
                    value={replyToEmail}
                    onChange={(e) => {
                      setReplyToEmail(e.target.value);
                      setFieldErrors((p) => ({ ...p, replyToEmail: '' }));
                    }}
                    placeholder={DEFAULT_STORE_REPLY_TO_EMAIL}
                    className="w-full rounded-lg border border-[#EFE3E3] bg-white px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                  />
                  {fieldErrors.replyToEmail && (
                    <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.replyToEmail}</p>
                  )}
                  <p className="mt-1.5 text-[11px] text-[#755A60]">
                    Routes customer replies to your store or alternate mailbox.
                  </p>
                </div>
              </div>

              <p className="rounded-lg border border-[#EFE3E3] bg-white px-3 py-2 text-[11px] text-[#593E43]">
                To send directly from another mail ID (like <strong>orders@kcrossindia.store</strong>),
                add it under Gmail Settings → Accounts → Send mail as, or keep your signed-in Gmail in{' '}
                <strong>From</strong> and your alternate address in <strong>Reply-To</strong>.
              </p>

              {/* To Customer Email */}
              <div>
                <label
                  htmlFor="gmail-to-email"
                  className="block text-xs font-semibold text-[#241115] mb-1"
                >
                  To Customer Email ID
                </label>
                <input
                  id="gmail-to-email"
                  type="email"
                  value={toEmail}
                  onChange={(e) => {
                    setToEmail(e.target.value);
                    setFieldErrors((p) => ({ ...p, toEmail: '' }));
                  }}
                  placeholder="customer@example.com"
                  className="w-full rounded-lg border border-[#EFE3E3] bg-white px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {fieldErrors.toEmail && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.toEmail}</p>
                )}
              </div>

              {/* Subject */}
              <div>
                <label
                  htmlFor="gmail-subject"
                  className="block text-xs font-semibold text-[#241115] mb-1"
                >
                  Subject
                </label>
                <input
                  id="gmail-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setFieldErrors((p) => ({ ...p, subject: '' }));
                  }}
                  className="w-full rounded-lg border border-[#EFE3E3] bg-white px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {fieldErrors.subject && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.subject}</p>
                )}
              </div>

              {/* Body */}
              <div>
                <label
                  htmlFor="gmail-body"
                  className="block text-xs font-semibold text-[#241115] mb-1"
                >
                  Order Email Message
                </label>
                <textarea
                  id="gmail-body"
                  rows={8}
                  value={bodyText}
                  onChange={(e) => {
                    setBodyText(e.target.value);
                    setFieldErrors((p) => ({ ...p, bodyText: '' }));
                  }}
                  className="w-full rounded-lg border border-[#EFE3E3] bg-white px-3 py-2.5 text-xs sm:text-sm leading-relaxed text-[#241115] focus:border-[#B91C1C] focus:outline-none"
                />
                {fieldErrors.bodyText && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.bodyText}</p>
                )}
              </div>

              {/* Attachment option + PDF preview download */}
              <div className="rounded-xl border border-[#EFE3E3] bg-white px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#241115] cursor-pointer">
                  <input
                    id="gmail-attach-pdf"
                    type="checkbox"
                    checked={attachPdf}
                    onChange={(e) => setAttachPdf(e.target.checked)}
                    className="h-4 w-4 accent-[#B91C1C]"
                  />
                  <Paperclip className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
                  <span>
                    Attach Tax Invoice PDF (<strong className="font-mono-num">{pdfFilename}</strong>)
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => triggerOrderPdfDownload(order, PRODUCTS)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#241115] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
                  <span>Preview PDF</span>
                </button>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EFE3E3] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#EFE3E3] bg-white px-4 py-2.5 text-xs font-semibold text-[#241115] hover:border-[#241115]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestAction('draft')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#241115] bg-white px-4 py-2.5 text-xs font-semibold text-[#241115] hover:bg-[#241115] hover:text-white transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save Draft in Gmail</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestAction('send')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991B1B] transition-colors"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send Order Email</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
