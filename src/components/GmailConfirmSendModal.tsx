import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Mail,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PRODUCTS } from '../data/catalog';
import { OrderEmailNotification, OrderRecord } from '../types/store';
import {
  buildOrderGmailTemplate,
  validateGmailComposeInput,
} from '../utils/gmailMime';
import { formatINR, getOrderStageLabel } from '../utils/storeLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GmailConfirmSendModalProps {
  order: OrderRecord | null;
  targetStatus?: OrderRecord['status'];
  hasGmailToken: boolean;
  gmailSenderEmail: string | null;
  isConnectingGmail: boolean;
  onConnectGmail: () => Promise<boolean>;
  onConfirmSend: (payload: {
    order: OrderRecord;
    targetStatus: OrderRecord['status'];
    toEmail: string;
    subject: string;
    bodyText: string;
    attachInvoicePdf: boolean;
  }) => Promise<OrderEmailNotification>;
  onClose: () => void;
}

export const GmailConfirmSendModal: React.FC<GmailConfirmSendModalProps> = ({
  order,
  targetStatus,
  hasGmailToken,
  gmailSenderEmail,
  isConnectingGmail,
  onConnectGmail,
  onConfirmSend,
  onClose,
}) => {
  const effectiveStatus = targetStatus ?? order?.status ?? 'Confirmed';

  const template = useMemo(() => {
    if (!order) return null;
    return buildOrderGmailTemplate(order, {
      fromEmail: gmailSenderEmail || undefined,
      targetStatus: effectiveStatus,
      catalog: PRODUCTS,
    });
  }, [order, gmailSenderEmail, effectiveStatus]);

  const [toEmail, setToEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [attachInvoicePdf, setAttachInvoicePdf] = useState(true);
  const [showFullBody, setShowFullBody] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!template) return;
    setToEmail(template.toEmail);
    setSubject(template.subject);
    setBodyText(template.bodyText);
    setAttachInvoicePdf(true);
    setShowFullBody(false);
    setErrorMsg(null);
    setFieldErrors({});
  }, [order?.orderNumber, effectiveStatus]);

  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSending) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, isSending, onClose]);

  if (!order || !template) return null;

  const stageLabel = getOrderStageLabel(effectiveStatus);

  const handleConfirmClick = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const validation = validateGmailComposeInput({
      ...(gmailSenderEmail ? { fromEmail: gmailSenderEmail } : {}),
      toEmail,
      subject,
      bodyText,
    });
    setFieldErrors(validation);
    if (Object.keys(validation).length > 0) return;

    if (!hasGmailToken) {
      setErrorMsg('Please sign in with Google above to authorize Gmail before sending.');
      return;
    }

    setIsSending(true);
    try {
      await onConfirmSend({
        order,
        targetStatus: effectiveStatus,
        toEmail: toEmail.trim(),
        subject: subject.trim(),
        bodyText: bodyText.trim(),
        attachInvoicePdf,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not send Gmail email right now. Please try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#241115]/60 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
      onClick={() => {
        if (!isSending) onClose();
      }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#EFE3E3] bg-[#FDFBF9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[#EFE3E3] bg-white px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Gmail Order &amp; Delivery Schedule</span>
            </div>
            <h2
              id="gmail-confirm-title"
              className="mt-1 font-display text-xl sm:text-2xl font-medium text-[#241115]"
            >
              Confirm Sending Order Email via Gmail?
            </h2>
            <p className="mt-0.5 text-xs text-[#755A60]">
              Review the recipient, order summary, and delivery schedule before sending via your
              connected Google account.
            </p>
          </div>
          <button
            type="button"
            disabled={isSending}
            onClick={onClose}
            aria-label="Cancel and close Gmail confirmation"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EFE3E3] text-[#241115] hover:bg-[#F7EAEC] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmClick} noValidate className="p-5 sm:p-6 space-y-5">
          {/* Gmail Account Connection State */}
          {hasGmailToken ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C6DFCB] bg-[#F3FAF5] px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-[#1E462A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Sending via Gmail:{' '}
                  <strong className="font-mono-num">
                    {gmailSenderEmail || 'Connected Google Account'}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                disabled={isConnectingGmail || isSending}
                onClick={() => void onConnectGmail()}
                className="font-semibold text-[#1E462A] underline hover:no-underline disabled:opacity-60"
              >
                {isConnectingGmail ? 'Connecting...' : 'Switch Google Account'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-[#F2C6C6] bg-[#FDF2F4] p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#241115]">
                  Connect Gmail to send this order &amp; delivery schedule email
                </p>
                <p className="text-xs text-[#593E43]">
                  Authorize Google below to send this confirmation email directly from Gmail to{' '}
                  <strong className="text-[#241115]">{toEmail || order.email}</strong>.
                </p>
              </div>
              <GoogleSignInButton
                onClick={() => void onConnectGmail()}
                disabled={isConnectingGmail || isSending}
                label={isConnectingGmail ? 'Connecting Google...' : 'Sign in with Google'}
              />
            </div>
          )}

          {/* Recipient & Subject */}
          <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-[#EFE3E3] bg-white p-4">
            <div>
              <label
                htmlFor="gmail-to-email"
                className="block text-xs font-semibold text-[#241115] mb-1"
              >
                Customer Recipient Email ID (To)
              </label>
              <input
                id="gmail-to-email"
                type="email"
                value={toEmail}
                onChange={(e) => {
                  setToEmail(e.target.value);
                  if (fieldErrors.toEmail) {
                    setFieldErrors((prev) => ({ ...prev, toEmail: '' }));
                  }
                }}
                placeholder="customer@example.com"
                className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
              />
              {fieldErrors.toEmail && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.toEmail}</p>
              )}
            </div>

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
                  if (fieldErrors.subject) {
                    setFieldErrors((prev) => ({ ...prev, subject: '' }));
                  }
                }}
                className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] px-3 py-2 text-sm text-[#241115] focus:border-[#B91C1C] focus:outline-none"
              />
              {fieldErrors.subject && (
                <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.subject}</p>
              )}
            </div>
          </div>

          {/* Order Summary & Delivery Schedule Preview */}
          <div className="rounded-xl border border-[#EFE3E3] bg-white p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F7EAEC] pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#241115]">
                <CalendarClock className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
                <span>
                  Order #{order.orderNumber} ({stageLabel}) · {formatINR(order.total)}
                </span>
              </div>
              <span className="rounded-md border border-[#F2C6C6] bg-[#FDF2F4] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                {order.items.reduce((s, it) => s + Math.max(1, it.quantity || 1), 0)} item(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#F7EAEC] bg-[#FDFBF9] p-3">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#755A60]">
                  Estimated Delivery Window
                </span>
                <p className="mt-1 font-semibold text-[#241115]">
                  {template.schedule.estimatedDeliveryWindow}
                </p>
              </div>
              <div className="rounded-lg border border-[#F7EAEC] bg-[#FDFBF9] p-3">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#755A60]">
                  Dispatch Cutoff
                </span>
                <p className="mt-1 font-semibold text-[#241115]">
                  {template.schedule.dispatchCutoffLabel}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#755A60]">
                Delivery Schedule Included in Email
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {template.schedule.milestones.map((step, idx) => (
                  <div
                    key={step.stage}
                    className={`rounded-lg border px-3 py-2 ${
                      step.state === 'completed'
                        ? 'border-[#C6DFCB] bg-[#F3FAF5]'
                        : step.state === 'current'
                          ? 'border-[#F2C6C6] bg-[#FDF2F4]'
                          : 'border-[#EFE3E3] bg-[#FDFBF9]'
                    }`}
                  >
                    <p className="font-semibold text-[#241115]">
                      {idx + 1}. {step.stage}{' '}
                      <span className="text-[10px] font-medium uppercase text-[#755A60]">
                        ({step.state})
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#593E43]">{step.scheduleWindow}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F7EAEC] pt-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#241115] cursor-pointer">
                <input
                  type="checkbox"
                  checked={attachInvoicePdf}
                  onChange={(e) => setAttachInvoicePdf(e.target.checked)}
                  className="h-4 w-4 accent-[#B91C1C]"
                />
                <FileText className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
                <span>Attach Tax Invoice PDF ({template.suggestedFilename})</span>
              </label>

              <button
                type="button"
                onClick={() => setShowFullBody((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
              >
                <span>{showFullBody ? 'Hide Full Message' : 'Preview / Edit Message'}</span>
                {showFullBody ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {showFullBody && (
              <div>
                <label htmlFor="gmail-body-text" className="sr-only">
                  Email Message Body
                </label>
                <textarea
                  id="gmail-body-text"
                  rows={10}
                  value={bodyText}
                  onChange={(e) => {
                    setBodyText(e.target.value);
                    if (fieldErrors.bodyText) {
                      setFieldErrors((prev) => ({ ...prev, bodyText: '' }));
                    }
                  }}
                  className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] p-3 font-mono-num text-xs text-[#241115] leading-relaxed focus:border-[#B91C1C] focus:outline-none"
                />
                {fieldErrors.bodyText && (
                  <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.bodyText}</p>
                )}
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5C2C7] bg-[#FDF2F2] px-4 py-3 text-xs text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          {/* Confirmation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE3E3] pt-4">
            <div className="flex items-center gap-1.5 text-[11px] text-[#755A60]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1E462A] shrink-0" aria-hidden="true" />
              <span>Sent directly via Gmail API only after you confirm.</span>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                disabled={isSending}
                onClick={onClose}
                className="rounded-lg border border-[#EFE3E3] bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#241115] hover:border-[#241115] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!hasGmailToken || isSending || isConnectingGmail}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSending ? 'Sending via Gmail...' : 'Confirm & Send via Gmail'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
