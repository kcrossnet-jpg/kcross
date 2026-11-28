import { OrderEmailNotification, OrderRecord } from '../types/store';
import {
  buildOrderStatusEmailPayload,
  createOrderEmailNotificationRecord,
} from '../utils/storeLogic';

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
      },
      body: JSON.stringify({
        orderNumber: payload.orderNumber,
        status: payload.status,
        recipientEmail: payload.recipientEmail,
        customerName: payload.customerName,
        total: payload.total,
        paymentMethod: payload.paymentMethod,
        itemsSummary: payload.itemsSummary,
        estimatedDelivery: payload.estimatedDelivery,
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
