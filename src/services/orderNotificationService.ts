import { OrderEmailNotification, OrderRecord } from '../types/store';
import {
  buildOrderStatusEmailPayload,
  createOrderEmailNotificationRecord,
} from '../utils/storeLogic';

export interface LinkedNotifyEndpointStatus {
  ok: boolean;
  connected: boolean;
  targetOrigin: string | null;
  targetPath: string | null;
  linkedUrl: string | null;
}

export async function getLinkedOrderNotifyStatus(): Promise<LinkedNotifyEndpointStatus | null> {
  try {
    const response = await fetch('/api/orders/notify/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<LinkedNotifyEndpointStatus>;
    if (typeof data.ok === 'boolean' && typeof data.connected === 'boolean') {
      return {
        ok: data.ok,
        connected: data.connected,
        targetOrigin: data.targetOrigin ?? null,
        targetPath: data.targetPath ?? null,
        linkedUrl: data.linkedUrl ?? null,
      };
    }
  } catch {
    // Ignore status lookup failures cleanly
  }
  return null;
}

export async function dispatchOrderStatusEmail(
  order: OrderRecord,
  targetStatus: OrderRecord['status'] = order.status
): Promise<OrderEmailNotification> {
  const payload = buildOrderStatusEmailPayload(order, targetStatus);

  try {
    const response = await fetch('/api/orders/notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        orderNumber: payload.orderNumber,
        status: payload.status,
        stage: payload.stage,
        recipientEmail: payload.recipientEmail,
        customerName: payload.customerName,
        total: payload.total,
        paymentMethod: payload.paymentMethod,
        itemsSummary: payload.itemsSummary,
        estimatedDelivery: payload.estimatedDelivery,
        subject: payload.subject,
        previewText: payload.previewText,
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        ok?: boolean;
        notification?: OrderEmailNotification;
      };
      if (data.ok && data.notification) {
        return data.notification;
      }
    }
  } catch {
    // Fallback cleanly to deterministic dispatch record if network endpoint is offline
  }

  return createOrderEmailNotificationRecord(order, targetStatus, 'automated-dispatch');
}

