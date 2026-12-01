import React, { useMemo, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronUp, FileDown, Mail, MapPin, Package } from 'lucide-react';
import { PRODUCTS } from '../data/catalog';
import { OrderRecord } from '../types/store';
import { triggerOrderPdfDownload } from '../utils/orderPdf';
import {
  formatINR,
  formatOrderDate,
  getOrderStageLabel,
  resolveOrderItemsWithCatalog,
} from '../utils/storeLogic';
import { ProductArt } from './ProductArt';

interface OrderHistoryListProps {
  orders: OrderRecord[];
  onBrowseCatalog: () => void;
  onTrackOrder: (orderNumber: string) => void;
  onOpenGmailComposer?: (order: OrderRecord) => void;
}

const STATUS_BADGE_STYLES: Record<OrderRecord['status'], string> = {
  Confirmed: 'border-[#FDBA74]/60 bg-[#FFF3EB] text-[#C2410C]',
  Packed: 'border-[#FDE68A] bg-[#FEF9C3] text-[#854D0E]',
  'In Transit': 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  Delivered: 'border-[#C6DFCB] bg-[#F3FAF5] text-[#1E462A]',
};

const INITIAL_VISIBLE_COUNT = 5;

export const OrderHistoryList: React.FC<OrderHistoryListProps> = ({
  orders,
  onBrowseCatalog,
  onTrackOrder,
  onOpenGmailComposer,
}) => {
  const [showAll, setShowAll] = useState(false);
  const [downloadedOrderNumber, setDownloadedOrderNumber] = useState<string | null>(null);

  const handleDownloadPdf = (ord: OrderRecord) => {
    triggerOrderPdfDownload(ord, PRODUCTS);
    setDownloadedOrderNumber(ord.orderNumber);
    window.setTimeout(() => {
      setDownloadedOrderNumber((curr) => (curr === ord.orderNumber ? null : curr));
    }, 2200);
  };

  const sortedOrders = useMemo(
    () => [...orders].sort((a, b) => b.placedAt.localeCompare(a.placedAt)),
    [orders]
  );

  const visibleOrders = showAll
    ? sortedOrders
    : sortedOrders.slice(0, INITIAL_VISIBLE_COUNT);

  return (
    <div className="rounded-2xl border border-[#EAE1D8] bg-white p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-medium text-[#1C1613]">Order History</h2>
          {sortedOrders.length > 0 && (
            <p className="mt-0.5 text-xs text-[#6E6058]">
              {sortedOrders.length} past order{sortedOrders.length === 1 ? '' : 's'} with status,
              date &amp; product details
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="text-xs font-semibold text-[#C2410C] hover:underline"
        >
          Shop Catalog →
        </button>
      </div>

      {sortedOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#EAE1D8] bg-[#FCF9F5] p-6 text-center space-y-2">
          <Package className="h-6 w-6 text-[#C2410C] mx-auto" aria-hidden="true" />
          <p className="text-sm text-[#6E6058]">
            No orders yet. Add skincare, haircare, or fragrances to your bag to place your first
            order.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((ord) => {
            const resolvedItems = resolveOrderItemsWithCatalog(ord.items, PRODUCTS);
            const totalUnits = resolvedItems.reduce((sum, it) => sum + (it.quantity || 1), 0);
            const statusStyle =
              STATUS_BADGE_STYLES[ord.status] ??
              'border-[#EAE1D8] bg-white text-[#1C1613]';
            const stageLabel = getOrderStageLabel(ord.status);

            return (
              <article
                key={ord.orderNumber}
                className="rounded-xl border border-[#EAE1D8] bg-[#FCF9F5] p-4 sm:p-5 space-y-4"
              >
                {/* Order Header: Number, Status, Date, Total, Track */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE1D8]/80 pb-3.5">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-[#1C1613]">
                        {ord.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusStyle}`}
                      >
                        {stageLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6058]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Placed {formatOrderDate(ord.placedAt)}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ord.paymentMethod}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {totalUnits} item{totalUnits === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                    <div className="text-right mr-0.5">
                      <p className="text-[11px] text-[#6E6058]">Order Total</p>
                      <p className="text-base font-bold text-[#1C1613] tabular-nums">
                        {formatINR(ord.total)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(ord)}
                      aria-label={`Download PDF invoice for order ${ord.orderNumber}`}
                      title="Download Tax Invoice PDF"
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        downloadedOrderNumber === ord.orderNumber
                          ? 'border-[#C6DFCB] bg-[#F3FAF5] text-[#1E462A]'
                          : 'border-[#D8CEC4] bg-white text-[#1C1613] hover:border-[#C2410C] hover:text-[#C2410C]'
                      }`}
                    >
                      {downloadedOrderNumber === ord.orderNumber ? (
                        <Check className="h-4 w-4 shrink-0 text-[#1E462A]" aria-hidden="true" />
                      ) : (
                        <FileDown className="h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">
                        {downloadedOrderNumber === ord.orderNumber ? 'Saved' : 'Invoice'}
                      </span>
                    </button>
                    {onOpenGmailComposer && (
                      <button
                        type="button"
                        onClick={() => onOpenGmailComposer(ord)}
                        aria-label={`Compose and send Gmail email for order ${ord.orderNumber}`}
                        title="Send via Gmail"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D8CEC4] bg-white px-2.5 py-2 text-xs font-semibold text-[#1C1613] hover:border-[#C2410C] hover:text-[#C2410C] transition-colors"
                      >
                        <Mail className="h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                        <span className="hidden sm:inline">Gmail</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onTrackOrder(ord.orderNumber)}
                      className="rounded-lg border border-[#1C1613] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1613] hover:bg-[#1C1613] hover:text-white transition-colors"
                    >
                      Track
                    </button>
                  </div>
                </div>

                {/* Product Thumbnails & Line Items */}
                <ul className="space-y-2.5">
                  {resolvedItems.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center gap-3 rounded-lg border border-[#EAE1D8]/80 bg-white p-2.5"
                    >
                      <ProductArt
                        form={item.visualForm}
                        brand={item.brand}
                        surfaceTone={item.surfaceTone}
                        accentTone={item.accentTone}
                        imageUrl={item.imageUrl}
                        imageAlt={item.name}
                        className="h-14 w-14 rounded-lg border border-[#EAE1D8] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6058] truncate">
                          {item.brand}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-[#1C1613] line-clamp-1">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[#6E6058] truncate">
                          {item.variantLabel} · Qty{' '}
                          <span className="font-mono-num font-semibold text-[#1C1613]">
                            {item.quantity}
                          </span>
                        </p>
                      </div>
                      {item.price > 0 && (
                        <div className="text-right shrink-0">
                          <span className="text-xs sm:text-sm font-semibold text-[#1C1613] tabular-nums">
                            {formatINR(item.price * item.quantity)}
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>

                {/* Delivery Summary Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#6E6058]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MapPin className="h-3.5 w-3.5 text-[#C2410C] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {[ord.city, ord.pinCode].filter(Boolean).join(' — ') || 'Delivery address saved'}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {ord.couponCode && ord.couponDiscount > 0 && (
                      <span className="font-semibold text-[#2E6F40] tabular-nums">
                        Saved {formatINR(ord.couponDiscount)} ({ord.couponCode})
                      </span>
                    )}
                    <span className="text-[#574B44]">{ord.estimatedDelivery}</span>
                  </div>
                </div>
              </article>
            );
          })}

          {sortedOrders.length > INITIAL_VISIBLE_COUNT && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EAE1D8] bg-[#FCF9F5] px-4 py-2.5 text-xs font-semibold text-[#1C1613] hover:border-[#1C1613] transition-colors"
            >
              <span>
                {showAll
                  ? 'Show fewer orders'
                  : `Show all ${sortedOrders.length} orders`}
              </span>
              {showAll ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
