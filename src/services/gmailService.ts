import { PRODUCTS } from '../data/catalog';
import { clearGmailAccessToken } from '../firebase';
import { OrderEmailNotification, OrderRecord, Product } from '../types/store';
import {
  buildOrderGmailTemplate,
  buildRawGmailMimeMessage,
  DEFAULT_STORE_REPLY_TO_EMAIL,
  validateGmailComposeInput,
} from '../utils/gmailMime';
import { buildOrderPdfBytes, getOrderPdfFilename } from '../utils/orderPdf';
import { getOrderStageLabel } from '../utils/storeLogic';

export interface SendOrderGmailParams {
  accessToken: string;
  order: OrderRecord;
  targetStatus?: OrderRecord['status'];
  fromEmail?: string;
  replyToEmail?: string;
  toEmail?: string;
  subject?: string;
  bodyText?: string;
  attachInvoicePdf?: boolean;
  catalog?: Product[];
}

export interface GmailApiSendResponse {
  id?: string;
  threadId?: string;
  labelIds?: string[];
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export async function sendOrderEmailViaGmailApi(
  params: SendOrderGmailParams
): Promise<OrderEmailNotification> {
  const token = params.accessToken?.trim();
  if (!token) {
    throw new Error('Connect Google / Gmail before sending an order email.');
  }

  const targetStatus = params.targetStatus ?? params.order.status;
  const catalog = params.catalog ?? PRODUCTS;
  const template = buildOrderGmailTemplate(params.order, {
    fromEmail: params.fromEmail,
    replyToEmail: params.replyToEmail ?? DEFAULT_STORE_REPLY_TO_EMAIL,
    targetStatus,
    catalog,
  });

  const toEmail = (params.toEmail ?? template.toEmail).trim();
  const fromEmail = (params.fromEmail ?? '').trim();
  const replyToEmail = (params.replyToEmail ?? template.replyToEmail).trim();
  const subject = (params.subject ?? template.subject).trim();
  const bodyText = (params.bodyText ?? template.bodyText).trim();

  const validationErrors = validateGmailComposeInput({
    ...(fromEmail ? { fromEmail } : {}),
    ...(replyToEmail ? { replyToEmail } : {}),
    toEmail,
    subject,
    bodyText,
  });
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const shouldAttachPdf = params.attachInvoicePdf ?? true;
  const pdfAttachment = shouldAttachPdf
    ? {
        filename: getOrderPdfFilename(params.order.orderNumber),
        contentType: 'application/pdf',
        bytes: buildOrderPdfBytes(params.order, catalog),
      }
    : undefined;

  const builtMime = buildRawGmailMimeMessage({
    ...(fromEmail ? { fromEmail } : {}),
    ...(replyToEmail ? { replyToEmail } : {}),
    toEmail,
    subject,
    bodyText,
    ...(pdfAttachment ? { attachment: pdfAttachment } : {}),
  });

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: builtMime.rawBase64Url,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as GmailApiSendResponse;

  if (!response.ok) {
    if (response.status === 401) {
      clearGmailAccessToken();
      throw new Error(
        'Gmail session expired. Please click Sign in with Google again to authorize sending.'
      );
    }
    const apiMessage = payload?.error?.message?.trim();
    if (response.status === 403) {
      throw new Error(
        apiMessage ||
          'Gmail send permission was not granted. Please sign in with Google and allow Gmail sending.'
      );
    }
    throw new Error(apiMessage || `Gmail API error (${response.status}).`);
  }

  const stage = getOrderStageLabel(targetStatus);
  return {
    id: `GML-${params.order.orderNumber}-${stage.toUpperCase()}-${Date.now().toString(36)}`,
    orderNumber: params.order.orderNumber,
    stage,
    status: targetStatus,
    recipientEmail: toEmail,
    subject,
    previewText: `Order & Delivery Schedule sent via Gmail (${template.schedule.estimatedDeliveryWindow})`,
    sentAt: new Date().toISOString(),
    deliveryChannel: 'gmail-api',
    ...(payload.id ? { gmailMessageId: payload.id } : {}),
    ...(fromEmail ? { senderEmail: fromEmail } : {}),
    deliveryWindow: template.schedule.estimatedDeliveryWindow,
  };
}
