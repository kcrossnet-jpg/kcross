import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthProvider,
  ConfirmationResult,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  reload,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  useDeviceLanguage,
  User,
} from 'firebase/auth';
import { Heart, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { CATEGORIES, PRODUCTS } from './data/catalog';
import {
  auth,
  googleProvider,
  missingFirebaseEnvVars,
} from './firebase';
import {
  ActiveView,
  CartItem,
  CategoryId,
  CustomerProfile,
  OrderEmailNotification,
  OrderRecord,
  OrderStatusEvent,
  PendingCheckoutDraft,
  Product,
  ServiceBooking,
} from './types/store';
import {
  calculateCartTotals,
  canPlaceOrder,
  getOrderStageLabel,
  getUserScopedStorageKey,
  LEGACY_SHARED_USER_STORAGE_KEYS,
  mapFirebaseAuthError,
  normalizePhoneNumberWithCountry,
  ORDER_TIMELINE_STEPS,
  OrderMetadataOverride,
  resolveBrandAutoDepartment,
  selectUserOnlyBookings,
  selectUserOnlyOrders,
  validateOtpCodeInput,
} from './utils/storeLogic';
import {
  deleteBookingFromCloud,
  ensureCustomerDocs,
  saveBookingToCloud,
  saveCustomerDeliveryProfile,
  saveOrderToCloud,
  subscribeCustomerData,
  syncWishlistToCloud,
} from './services/customerAccountService';
import { submitOrderToCommerceBackend } from './services/commerceBackendService';
import { dispatchOrderStatusEmail } from './services/orderNotificationService';
import { clearGmailSession } from './services/gmailService';
import { BagDrawer } from './components/BagDrawer';
import { BrandsView } from './components/BrandsView';
import { CatalogView } from './components/CatalogView';
import { CustomerAuthView } from './components/CustomerAuthView';
import { GmailOrderComposerModal } from './components/GmailOrderComposerModal';
import {
  ContactView,
  EditorialPolicyView,
  FaqView,
  TrackOrderView,
  WishlistView,
} from './components/HelpAndInfoViews';
import { HomeView } from './components/HomeView';
import { GiftCardsView, GiftCardStyleSelection, OffersView } from './components/OffersAndGiftCardsView';
import {
  AppStoreFooterBadges,
  OfflineIndicator,
  PWAInstallButton,
} from './components/MobileAppInstall';
import { PaymentGatewayView } from './components/PaymentGatewayView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ServicesView } from './components/ServicesView';
import { SocialMediaLinks } from './components/SocialMediaLinks';

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
    confirmationResult?: ConfirmationResult;
  }
}
function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [view, setView] = useState<ActiveView>('home');
  const [category, setCategory] = useState<CategoryId>('all');
  const [subCategory, setSubCategory] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dealOnly, setDealOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount'>(
    'featured'
  );

  const [cart, setCart] = useState<CartItem[]>(() => loadStored('bf_cart', []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => loadStored('bf_wishlist', []));
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(() =>
    loadStored('bf_coupon', null)
  );

  const [isBagOpen, setIsBagOpen] = useState(false);
  const [bagInitialStep, setBagInitialStep] = useState<'bag' | 'checkout'>('bag');
  const [pendingCheckoutDraft, setPendingCheckoutDraft] = useState<PendingCheckoutDraft | null>(
    null
  );
  const [orderOverrides, setOrderOverrides] = useState<Record<string, OrderMetadataOverride>>({});
  const [latestPaymentNotification, setLatestPaymentNotification] =
    useState<OrderEmailNotification | null>(null);
  const [pendingOrderLogin, setPendingOrderLogin] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [gmailComposerOrder, setGmailComposerOrder] = useState<OrderRecord | null>(null);
  const [trackOrderSeed, setTrackOrderSeed] = useState<string>('');
  const [showPromoBar, setShowPromoBar] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [cloudOrders, setCloudOrders] = useState<OrderRecord[]>([]);
  const [cloudBookings, setCloudBookings] = useState<ServiceBooking[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [pendingOtpConfirmation, setPendingOtpConfirmation] = useState<ConfirmationResult | null>(
    null
  );
  const [pendingPhoneLabel, setPendingPhoneLabel] = useState<string | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerElRef = useRef<HTMLElement | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const prevUidRef = useRef<string | null>(null);
  const activeUid = authUser?.uid ?? null;

  const clearRecaptcha = (containerEl?: HTMLElement | null) => {
    const targetEl = containerEl ?? recaptchaContainerElRef.current;
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore already-cleared widget errors
      }
      recaptchaVerifierRef.current = null;
    }
    if (window.recaptchaVerifier) {
      window.recaptchaVerifier = undefined;
    }
    if (targetEl) {
      targetEl.replaceChildren();
    }
  };

  useEffect(() => {
    try {
      for (const legacyKey of LEGACY_SHARED_USER_STORAGE_KEYS) {
        localStorage.removeItem(legacyKey);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        clearGmailSession();
        setCustomerProfile(null);
        setCloudOrders([]);
        setCloudBookings([]);
      }
    });
    return () => {
      unsub();
      clearRecaptcha();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const prevUid = prevUidRef.current;

    if (prevUid !== activeUid) {
      clearGmailSession();
      setCloudOrders([]);
      setCloudBookings([]);
      setCustomerProfile(null);
      setPendingCheckoutDraft(null);
      setTrackOrderSeed('');
      setGmailComposerOrder(null);
      setLatestPaymentNotification(null);
      setAuthError(null);
    }

    if (activeUid) {
      const ordersKey = getUserScopedStorageKey('bf_orders', activeUid);
      const overridesKey = getUserScopedStorageKey('bf_order_meta', activeUid);
      const bookingsKey = getUserScopedStorageKey('bf_bookings', activeUid);
      const wishlistKey = getUserScopedStorageKey('bf_wishlist', activeUid);

      const scopedOrders = ordersKey
        ? loadStored<OrderRecord[]>(ordersKey, []).filter((o) => Boolean(o) && o.uid === activeUid)
        : [];
      const scopedOverrides = overridesKey
        ? loadStored<Record<string, OrderMetadataOverride>>(overridesKey, {})
        : {};
      const scopedBookings = bookingsKey
        ? loadStored<ServiceBooking[]>(bookingsKey, []).filter(
            (b) => Boolean(b) && b.uid === activeUid
          )
        : [];

      const storedScopedWishlist = wishlistKey ? loadStored<string[]>(wishlistKey, []) : [];
      const guestWishlist = prevUid === null ? loadStored<string[]>('bf_wishlist', []) : [];
      const mergedWishlist = Array.from(
        new Set([...storedScopedWishlist, ...guestWishlist])
      ).slice(0, 50);

      try {
        localStorage.removeItem('bf_wishlist');
      } catch {
        // Ignore storage errors
      }

      setOrders(scopedOrders);
      setOrderOverrides(scopedOverrides);
      setBookings(scopedBookings);
      setWishlistIds(mergedWishlist);
      hydratedUidRef.current = activeUid;
    } else {
      hydratedUidRef.current = null;
      setOrders([]);
      setOrderOverrides({});
      setBookings([]);
      if (prevUid !== null) {
        setWishlistIds([]);
        try {
          localStorage.removeItem('bf_wishlist');
        } catch {
          // Ignore storage errors
        }
      }
    }

    prevUidRef.current = activeUid;
  }, [authReady, activeUid]);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    let unsubData: (() => void) | null = null;
    const subscribedUid = authUser.uid;
    const wishlistKey = getUserScopedStorageKey('bf_wishlist', subscribedUid);
    const initialWishlist = wishlistKey
      ? loadStored<string[]>(wishlistKey, [])
      : [];

    ensureCustomerDocs(authUser, initialWishlist)
      .then(() => {
        if (!active) return;
        unsubData = subscribeCustomerData(authUser, {
          onProfile: (prof) => {
            if (!active || prof.uid !== subscribedUid) return;
            setCustomerProfile(prof);
            if (prof.wishlistIds.length > 0) {
              setWishlistIds((prev) =>
                Array.from(new Set([...prev, ...prof.wishlistIds])).slice(0, 50)
              );
            }
          },
          onOrders: (ordList) => {
            if (!active) return;
            setCloudOrders(ordList.filter((o) => o.uid === subscribedUid));
          },
          onBookings: (bkList) => {
            if (!active) return;
            setCloudBookings(bkList.filter((b) => b.uid === subscribedUid));
          },
          onError: (err) => {
            if (!active) return;
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.includes('Quota exceeded') || msg.includes('resource-exhausted')) {
              setAuthError('Firestore daily quota reached. Your local session continues to work.');
            } else if (
              msg.includes('Missing or insufficient permissions') ||
              msg.includes('permission-denied')
            ) {
              setAuthError('Cloud sync unavailable right now. Please sign out and sign in again.');
            }
          },
        });
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Quota exceeded')) {
          setAuthError('Firestore daily quota reached. Your local session continues to work.');
        } else if (msg.includes('Missing or insufficient permissions')) {
          setAuthError('Cloud sync unavailable right now. Please sign out and sign in again.');
        }
      });

    return () => {
      active = false;
      if (unsubData) unsubData();
    };
  }, [authReady, authUser, authRevision]);

  useEffect(() => {
    if (authReady && authUser && pendingOrderLogin) {
      setPendingOrderLogin(false);
      if (cart.length > 0) {
        setIsBagOpen(true);
      }
    }
  }, [authReady, authUser, pendingOrderLogin, cart.length]);

  useEffect(() => {
    try {
      localStorage.setItem('bf_cart', JSON.stringify(cart));
      localStorage.setItem('bf_coupon', JSON.stringify(appliedCoupon));

      if (!authReady) return;

      if (!activeUid) {
        if (hydratedUidRef.current === null && prevUidRef.current === null) {
          localStorage.setItem('bf_wishlist', JSON.stringify(wishlistIds));
        }
        return;
      }

      if (hydratedUidRef.current !== activeUid) return;

      const ordersKey = getUserScopedStorageKey('bf_orders', activeUid);
      const overridesKey = getUserScopedStorageKey('bf_order_meta', activeUid);
      const bookingsKey = getUserScopedStorageKey('bf_bookings', activeUid);
      const wishlistKey = getUserScopedStorageKey('bf_wishlist', activeUid);

      if (ordersKey) {
        localStorage.setItem(
          ordersKey,
          JSON.stringify(orders.filter((o) => o.uid === activeUid))
        );
      }
      if (overridesKey) {
        localStorage.setItem(overridesKey, JSON.stringify(orderOverrides));
      }
      if (bookingsKey) {
        localStorage.setItem(
          bookingsKey,
          JSON.stringify(bookings.filter((b) => b.uid === activeUid))
        );
      }
      if (wishlistKey) {
        localStorage.setItem(wishlistKey, JSON.stringify(wishlistIds));
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [cart, wishlistIds, orders, orderOverrides, bookings, appliedCoupon, authReady, activeUid]);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const navigate = (nextView: ActiveView) => {
    setView(nextView);
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateCategory = (cat: CategoryId, deals = false) => {
    setCategory(cat);
    setSubCategory('all');
    setBrandFilter('all');
    setDealOnly(deals);
    setView('catalog');
    setIsMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectBrand = (brandName: string, preferredCategory?: CategoryId) => {
    const nextCategory = resolveBrandAutoDepartment(PRODUCTS, brandName, preferredCategory);
    setCategory(nextCategory);
    setSubCategory('all');
    setBrandFilter(brandName);
    setDealOnly(false);
    setSearchQuery('');
    setView('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setCategory('all');
    setSubCategory('all');
    setBrandFilter('all');
    setSearchQuery('');
    setDealOnly(false);
    setSortBy('featured');
  };

  const addProductToBag = (product: Product, variantIndex = 0, qty = 1) => {
    const variant = product.variants[variantIndex] ?? product.variants[0];
    const key = `${product.id}::${variant.label}`;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          brand: product.brand,
          name: product.name,
          variantLabel: variant.label,
          price: variant.price,
          mrp: variant.mrp,
          quantity: qty,
          visualForm: product.visualForm,
          imageUrl: product.imageUrl,
          surfaceTone: product.surfaceTone,
          accentTone: product.accentTone,
        },
      ];
    });
    notify(`Added ${product.name} to bag`);
  };

  const handleAddGiftCard = (
    amount: number,
    recipientEmail: string,
    message: string,
    cardStyle?: GiftCardStyleSelection
  ) => {
    const editionLabel = cardStyle?.editionLabel || 'Crimson Holiday';
    const key = `gift-${amount}-${recipientEmail}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setCart((prev) => [
      ...prev,
      {
        key,
        productId: 'gift-card',
        brand: 'kcross india store',
        name: `kcross india store ${editionLabel} Gift Card`,
        variantLabel: `For ${recipientEmail}`,
        price: amount,
        mrp: null,
        quantity: 1,
        visualForm: 'giftcard',
        surfaceTone: cardStyle?.surfaceTone || '#FDF2F4',
        accentTone: cardStyle?.accentTone || '#B91C1C',
        isGiftCard: true,
        giftRecipientEmail: recipientEmail,
        giftMessage: message,
      },
    ]);
    notify(`Added ₹${amount.toLocaleString('en-IN')} Gift Card to bag`);
    setIsBagOpen(true);
  };

  const handleUpdateQuantity = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleToggleWishlist = (productId: string) => {
    const exists = wishlistIds.includes(productId);
    const next = exists ? wishlistIds.filter((id) => id !== productId) : [...wishlistIds, productId];
    setWishlistIds(next);
    notify(exists ? 'Removed from wishlist' : 'Saved to wishlist');
    if (authReady && authUser) {
      void syncWishlistToCloud(authUser.uid, next).catch(() => {});
    }
  };

  const handleRequireLoginForOrder = () => {
    setPendingOrderLogin(true);
    setIsBagOpen(false);
    notify('Please sign in to place your order');
    navigate('login');
  };

  const appendOrderNotificationMeta = (
    orderNumber: string,
    notif: OrderEmailNotification,
    nextStatus?: OrderRecord['status'],
    newEvent?: OrderStatusEvent
  ) => {
    setOrderOverrides((prev) => {
      const existingMeta = prev[orderNumber] || {};
      const nextHistory = newEvent
        ? [
            ...(existingMeta.statusHistory || []).filter((ev) => ev.status !== newEvent.status),
            newEvent,
          ]
        : existingMeta.statusHistory;
      const nextNotifs = [notif, ...(existingMeta.emailNotifications || [])].slice(0, 12);
      return {
        ...prev,
        [orderNumber]: {
          ...existingMeta,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(nextHistory ? { statusHistory: nextHistory } : {}),
          emailNotifications: nextNotifs,
        },
      };
    });

    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === orderNumber
          ? {
              ...o,
              ...(nextStatus ? { status: nextStatus } : {}),
              ...(newEvent
                ? {
                    statusHistory: [
                      ...(o.statusHistory || []).filter((ev) => ev.status !== newEvent.status),
                      newEvent,
                    ],
                  }
                : {}),
              emailNotifications: [notif, ...(o.emailNotifications || [])].slice(0, 12),
            }
          : o
      )
    );
  };

  const handleProceedToPayment = (draft: PendingCheckoutDraft) => {
    const orderGate = canPlaceOrder({
      authReady,
      isAuthenticated: Boolean(authUser),
      itemCount: cart.length,
    });
    if (!orderGate.allowed) {
      handleRequireLoginForOrder();
      return;
    }
    setPendingCheckoutDraft(draft);
    setBagInitialStep('bag');
    setIsBagOpen(false);
    navigate('payment');
  };

  const handlePlaceOrder = (order: OrderRecord): boolean => {
    const orderGate = canPlaceOrder({
      authReady,
      isAuthenticated: Boolean(authUser),
      itemCount: order.items.length,
    });
    if (!orderGate.allowed || !authUser) {
      handleRequireLoginForOrder();
      return false;
    }

    const ownedOrder: OrderRecord = { ...order, uid: authUser.uid };

    setOrders((prev) => [ownedOrder, ...prev]);
    setOrderOverrides((prev) => ({
      ...prev,
      [ownedOrder.orderNumber]: {
        status: ownedOrder.status,
        paymentRef: ownedOrder.paymentRef,
        paymentLabel: ownedOrder.paymentLabel,
        razorpayOrderId: ownedOrder.razorpayOrderId,
        razorpayPaymentId: ownedOrder.razorpayPaymentId,
        statusHistory: ownedOrder.statusHistory,
        emailNotifications: ownedOrder.emailNotifications,
      },
    }));
    setCart([]);
    setAppliedCoupon(null);
    setPendingOrderLogin(false);
    notify(`Order ${ownedOrder.orderNumber} placed`);

    void saveOrderToCloud(authUser.uid, ownedOrder).catch((err) => {
      if (err instanceof Error && err.message.includes('Quota exceeded')) {
        notify('Saved locally. Daily cloud database quota reached.');
      }
    });

    void authUser
      .getIdToken()
      .catch(() => null)
      .then((idToken) => submitOrderToCommerceBackend(ownedOrder, idToken, authUser.uid))
      .then((backendResult) => {
        if (backendResult.orderId) {
          setOrders((prev) =>
            prev.map((o) =>
              o.orderNumber === ownedOrder.orderNumber
                ? { ...o, backendOrderId: backendResult.orderId }
                : o
            )
          );
          if (backendResult.synced && backendResult.orderId !== ownedOrder.orderNumber) {
            notify(`Order ${ownedOrder.orderNumber} placed (ID: ${backendResult.orderId})`);
          }
        }
      });

    void dispatchOrderStatusEmail(ownedOrder, ownedOrder.status).then((notif) => {
      setLatestPaymentNotification(notif);
      appendOrderNotificationMeta(ownedOrder.orderNumber, notif);
    });
    return true;
  };

  const handleAdvanceOrderStatus = async (
    order: OrderRecord,
    nextStatus: OrderRecord['status']
  ): Promise<OrderEmailNotification | null> => {
    if (!authUser || (order.uid && order.uid !== authUser.uid)) {
      return null;
    }
    const stepMeta = ORDER_TIMELINE_STEPS.find((s) => s.status === nextStatus);
    const nowIso = new Date().toISOString();
    const newEvent: OrderStatusEvent | undefined = stepMeta
      ? {
          status: stepMeta.status,
          stage: stepMeta.stage,
          timestamp: nowIso,
          title: stepMeta.title,
          description: stepMeta.description,
        }
      : undefined;

    const updatedOrder: OrderRecord = {
      ...order,
      uid: authUser.uid,
      status: nextStatus,
      statusHistory: newEvent
        ? [...(order.statusHistory || []).filter((ev) => ev.status !== nextStatus), newEvent]
        : order.statusHistory,
    };

    const notif = await dispatchOrderStatusEmail(updatedOrder, nextStatus);
    appendOrderNotificationMeta(order.orderNumber, notif, nextStatus, newEvent);
    notify(`Order ${order.orderNumber} → ${getOrderStageLabel(nextStatus)} · Email sent`);
    return notif;
  };

  const handleTriggerStatusEmail = async (
    order: OrderRecord
  ): Promise<OrderEmailNotification | null> => {
    if (!authUser || (order.uid && order.uid !== authUser.uid)) {
      return null;
    }
    const ownedOrder: OrderRecord = { ...order, uid: authUser.uid };
    const notif = await dispatchOrderStatusEmail(ownedOrder, ownedOrder.status);
    appendOrderNotificationMeta(ownedOrder.orderNumber, notif);
    notify(`Status email sent to ${notif.recipientEmail}`);
    return notif;
  };

  const handleCreateBooking = (booking: ServiceBooking) => {
    if (!authReady || !authUser) {
      notify('Please sign in to confirm your studio appointment');
      navigate('login');
      return;
    }
    const ownedBooking: ServiceBooking = { ...booking, uid: authUser.uid };
    setBookings((prev) => [ownedBooking, ...prev]);
    notify(`Appointment ${ownedBooking.id} confirmed`);
    void saveBookingToCloud(authUser.uid, ownedBooking).catch((err) => {
      if (err instanceof Error && err.message.includes('Quota exceeded')) {
        notify('Saved locally. Daily cloud database quota reached.');
      }
    });
  };

  const handleDeleteBooking = (bookingId: string) => {
    if (!authUser) return;
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    setCloudBookings((prev) => prev.filter((b) => b.id !== bookingId));
    notify(`Appointment ${bookingId} deleted`);
    void deleteBookingFromCloud(authUser.uid, bookingId).catch((err) => {
      if (err instanceof Error && err.message.includes('Quota exceeded')) {
        notify('Removed locally. Daily cloud database quota reached.');
      }
    });
  };

  const showFirebaseEnvError = () => {
    const missingText =
      missingFirebaseEnvVars.length > 0 ? missingFirebaseEnvVars.join(', ') : 'VITE_FIREBASE_*';
    setAuthError(
      `Cloud sign-in requires Firebase build environment variables (${missingText}) to be configured in your hosting dashboard (such as Cloudflare Pages Settings -> Environment variables) and redeployed.`
    );
  };

  const handleOAuthSignIn = async (provider: AuthProvider | null, providerLabel: string) => {
    setAuthError(null);
    if (!auth || !provider) {
      showFirebaseEnvError();
      return;
    }
    setIsSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, provider);
      setPendingOtpConfirmation(null);
      setPendingPhoneLabel(null);
      clearRecaptcha();
      setAuthRevision((r) => r + 1);
      notify(`Signed in with ${providerLabel} as ${cred.user.displayName || cred.user.email || 'Member'}`);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignIn = () => handleOAuthSignIn(googleProvider, 'Google');

  const handleSendPhoneOtp = async (
    rawPhone: string,
    recaptchaContainer: HTMLElement | null,
    countryDialCode = '+91'
  ): Promise<boolean> => {
    setAuthError(null);
    if (!auth) {
      showFirebaseEnvError();
      return false;
    }
    if (!recaptchaContainer) {
      setAuthError('Security check container is not ready. Please try again.');
      return false;
    }
    const normalizedPhone = normalizePhoneNumberWithCountry(rawPhone, countryDialCode);
    if (!normalizedPhone) {
      setAuthError('Enter a valid mobile number with country code.');
      return false;
    }
    setIsSigningIn(true);
    try {
      recaptchaContainerElRef.current = recaptchaContainer;
      clearRecaptcha(recaptchaContainer);
      const widgetHost = document.createElement('div');
      recaptchaContainer.appendChild(widgetHost);
      useDeviceLanguage(auth);
      const appVerifier = new RecaptchaVerifier(auth, widgetHost, {
        size: 'invisible',
        callback: () => {
          // reCAPTCHA solved; signInWithPhoneNumber proceeds automatically.
        },
        'expired-callback': () => {
          clearRecaptcha(recaptchaContainer);
        },
        'error-callback': () => {
          clearRecaptcha(recaptchaContainer);
        },
      });
      recaptchaVerifierRef.current = appVerifier;
      window.recaptchaVerifier = appVerifier;
      await appVerifier.render();
      const confirmationResult = await signInWithPhoneNumber(auth, normalizedPhone, appVerifier);
      window.confirmationResult = confirmationResult;
      setPendingOtpConfirmation(confirmationResult);
      setPendingPhoneLabel(normalizedPhone);
      notify(`Verification code sent to ${normalizedPhone}`);
      return true;
    } catch (error) {
      clearRecaptcha(recaptchaContainer);
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleVerifyPhoneOtp = async (
    otpCode: string,
    optionalName?: string
  ): Promise<boolean> => {
    setAuthError(null);
    const otpValidationError = validateOtpCodeInput(otpCode);
    if (otpValidationError) {
      setAuthError(otpValidationError);
      return false;
    }
    const activeConfirmation = pendingOtpConfirmation ?? window.confirmationResult ?? null;
    if (!activeConfirmation) {
      setAuthError('Your verification session expired. Please request a new code.');
      return false;
    }
    setIsSigningIn(true);
    try {
      const cleanedCode = otpCode.replace(/\D/g, '');
      const result = await activeConfirmation.confirm(cleanedCode);
      const user = result.user;
      if (optionalName && optionalName.trim()) {
        await updateProfile(user, {
          displayName: optionalName.trim().slice(0, 120),
        }).catch(() => {});
        await reload(user).catch(() => {});
      }
      window.confirmationResult = undefined;
      setPendingOtpConfirmation(null);
      setPendingPhoneLabel(null);
      clearRecaptcha();
      const verifiedUser = auth?.currentUser ?? user;
      setAuthUser(verifiedUser);
      setAuthRevision((r) => r + 1);
      notify(`Signed in with ${verifiedUser.phoneNumber || 'mobile phone'}`);
      return true;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleResetPhoneOtp = () => {
    window.confirmationResult = undefined;
    setPendingOtpConfirmation(null);
    setPendingPhoneLabel(null);
    setAuthError(null);
    clearRecaptcha();
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError(null);
    if (!auth) {
      showFirebaseEnvError();
      return;
    }
    setIsSigningIn(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setPendingOtpConfirmation(null);
      setPendingPhoneLabel(null);
      clearRecaptcha();
      setAuthRevision((r) => r + 1);
      notify(`Signed in as ${cred.user.displayName || cred.user.email}`);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailRegister = async (fullName: string, email: string, password: string) => {
    setAuthError(null);
    if (!auth) {
      showFirebaseEnvError();
      return;
    }
    setIsSigningIn(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, {
        displayName: fullName.trim().slice(0, 120),
      });
      setPendingOtpConfirmation(null);
      setPendingPhoneLabel(null);
      clearRecaptcha();
      setAuthRevision((r) => r + 1);
      notify(`Welcome, ${fullName.trim()}! Your account is ready.`);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSendPasswordReset = async (email: string): Promise<boolean> => {
    setAuthError(null);
    if (!auth) {
      showFirebaseEnvError();
      return false;
    }
    setIsSigningIn(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      notify(`Password reset link sent to ${email.trim()}`);
      return true;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      setAuthError(mapFirebaseAuthError(code, window.location.hostname));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      clearGmailSession();
      hydratedUidRef.current = null;
      window.confirmationResult = undefined;
      setPendingOtpConfirmation(null);
      setPendingPhoneLabel(null);
      clearRecaptcha();
      setCloudOrders([]);
      setCloudBookings([]);
      setOrders([]);
      setOrderOverrides({});
      setBookings([]);
      setWishlistIds([]);
      setCustomerProfile(null);
      setPendingCheckoutDraft(null);
      setTrackOrderSeed('');
      setGmailComposerOrder(null);
      setLatestPaymentNotification(null);
      try {
        localStorage.removeItem('bf_wishlist');
      } catch {
        // Ignore storage errors
      }
      setAuthError(null);
      notify('Signed out of your customer account');
    } catch {
      notify('Unable to sign out right now');
    }
  };

  const handleSaveProfile = async (data: {
    displayName: string;
    email?: string;
    phoneNumber?: string;
    defaultAddress: string;
    defaultCity: string;
    defaultPinCode: string;
  }) => {
    if (!authUser) return;
    await saveCustomerDeliveryProfile(authUser.uid, {
      displayName: data.displayName,
      email: data.email ?? customerProfile?.email ?? authUser.email ?? '',
      phoneNumber: data.phoneNumber ?? customerProfile?.phoneNumber ?? authUser.phoneNumber ?? '',
      defaultAddress: data.defaultAddress,
      defaultCity: data.defaultCity,
      defaultPinCode: data.defaultPinCode,
      wishlistIds,
    });
    notify('Saved delivery profile');
  };

  const mergedOrders = useMemo(
    () =>
      selectUserOnlyOrders({
        authReady,
        authUserUid: activeUid,
        cloudOrders,
        localOrders: orders,
        orderOverrides,
      }),
    [authReady, activeUid, cloudOrders, orders, orderOverrides]
  );

  const mergedBookings = useMemo(
    () =>
      selectUserOnlyBookings({
        authReady,
        authUserUid: activeUid,
        cloudBookings,
        localBookings: bookings,
      }),
    [authReady, activeUid, cloudBookings, bookings]
  );

  const customerPrefill = useMemo(() => {
    if (!authUser) return undefined;
    return {
      name: customerProfile?.displayName || authUser.displayName || '',
      email: customerProfile?.email || authUser.email || '',
      phoneNumber: customerProfile?.phoneNumber || authUser.phoneNumber || '',
      address: customerProfile?.defaultAddress || '',
      city: customerProfile?.defaultCity || '',
      pinCode: customerProfile?.defaultPinCode || '',
    };
  }, [authUser, customerProfile]);

  const customerLabel = authUser
    ? (
        customerProfile?.displayName ||
        authUser.displayName ||
        authUser.email?.split('@')[0] ||
        authUser.phoneNumber ||
        'Account'
      )
        .split(' ')[0]
        .slice(0, 12)
    : 'Sign In';

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCategory('all');
    setSubCategory('all');
    setBrandFilter('all');
    setDealOnly(false);
    setView('catalog');
  };

  const totals = calculateCartTotals(cart, appliedCoupon);

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF9] text-[#241115]">
      {/* Slim Dismissible Announcement Bar (<= 34px) */}
      {showPromoBar && (
        <div className="bg-[#6B0F1A] text-[#FDFBF9] text-xs px-4 py-1.5 flex items-center justify-center relative">
          <p className="truncate pr-6">
            <span className="font-semibold text-[#F4D59A]">Merry Christmas</span> · Free shipping
            over ₹999 · 100% Authentic &amp; Direct from Brands · Use code{' '}
            <span className="font-mono-num text-[#FCD38D]">GLOW15</span>
          </p>
          <button
            type="button"
            onClick={() => setShowPromoBar(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-white/75 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-[#EFE3E3] bg-[#FDFBF9]/95 backdrop-blur">
        <div className="mx-auto max-w-[1200px] px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-5 lg:gap-8">
          {/* Zone 1: Brand logo + wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2.5 font-display text-[15px] sm:text-lg lg:text-xl font-bold tracking-tight text-[#241115] whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/Kcross_India_Maroon_Stamp_Logo_3f400be3.png"
              alt="Kcross india"
              width={32}
              height={32}
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-md object-contain bg-white border border-[#EFE3E3] shrink-0"
            />
            <span>kcross india store</span>
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium text-[#593E43]">
            {(
              [
                ['catalog', 'Catalog'],
                ['brands', 'Brands'],
                ['services', 'Services'],
                ['offers', 'Offers'],
                ['gift-cards', 'Gift Cards'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#B91C1C] ${
                  view === key ? 'text-[#B91C1C] font-semibold' : ''
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Customer Account + Bag action + Mobile menu button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('login')}
              aria-label={authUser ? 'Open customer account' : 'Open customer login'}
              className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                view === 'login'
                  ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C]'
                  : 'border-[#EFE3E3] bg-white text-[#241115] hover:border-[#B91C1C]'
              }`}
            >
              <UserIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{customerLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setBagInitialStep('bag');
                setIsBagOpen(true);
              }}
              aria-label={`Open shopping bag (${totals.itemCount} items)`}
              className="inline-flex items-center gap-1 sm:gap-2 rounded-lg bg-[#B91C1C] px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#991B1B]"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Bag ({totals.itemCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
              className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-[#EFE3E3] bg-white text-[#241115] shrink-0"
            >
              {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Nav */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#EFE3E3] bg-white px-4 py-2 shadow-lg">
            {(
              [
                ['home', 'Home'],
                ['catalog', 'All Products'],
                ['brands', 'Brands'],
                ['services', 'Services & Stores'],
                ['offers', 'Offers'],
                ['gift-cards', 'Gift Cards'],
                ['wishlist', `Wishlist (${wishlistIds.length})`],
                ['track-order', 'Track Order'],
                ['login', authUser ? 'My Account' : 'Customer Login'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                className={`block w-full text-left py-2.5 text-sm border-b border-[#F7EAEC] last:border-b-0 transition-colors ${
                  view === key
                    ? 'font-semibold text-[#B91C1C]'
                    : 'font-medium text-[#241115]'
                }`}
              >
                {label}
              </button>
            ))}
            <div className="pt-2 pb-1">
              <PWAInstallButton className="w-full" />
            </div>
          </div>
        )}
      </header>

      {/* Non-sticky First Navigation Layer: Departments + Search + Wishlist */}
      <div className="border-b border-[#EFE3E3] bg-white">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-x-3.5 sm:gap-x-4 gap-y-1 text-xs font-medium text-[#593E43]">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigateCategory(cat.id, false)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#B91C1C] ${
                  view === 'catalog' && category === cat.id
                    ? 'text-[#B91C1C] font-semibold'
                    : ''
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <form onSubmit={handleHeaderSearchSubmit} className="relative flex-1 lg:w-56">
              <Search
                className="h-3.5 w-3.5 text-[#755A60] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setSearchQuery(nextVal);
                  if (view !== 'catalog' && nextVal.trim().length > 0) {
                    setCategory('all');
                    setSubCategory('all');
                    setBrandFilter('all');
                    setDealOnly(false);
                    setView('catalog');
                  }
                }}
                placeholder="Search brands & products"
                aria-label="Search brands and products"
                className="w-full rounded-lg border border-[#EFE3E3] bg-[#FDFBF9] pl-8 pr-3 py-1.5 text-xs text-[#241115] placeholder:text-[#8E7379] focus:border-[#B91C1C] focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={() => navigate('wishlist')}
              aria-label={`Open wishlist (${wishlistIds.length} saved)`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#593E43] hover:text-[#B91C1C] whitespace-nowrap shrink-0 py-1"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  wishlistIds.length > 0 ? 'fill-[#B91C1C] text-[#B91C1C]' : ''
                }`}
                aria-hidden="true"
              />
              <span className="tabular-nums">Wishlist ({wishlistIds.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1200px] px-4 sm:px-6">
        {view === 'home' && (
          <HomeView
            wishlistIds={wishlistIds}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => addProductToBag(p, 0, 1)}
            onToggleWishlist={handleToggleWishlist}
            onNavigateCategory={navigateCategory}
            onNavigateView={navigate}
          />
        )}

        {view === 'catalog' && (
          <CatalogView
            category={category}
            subCategory={subCategory}
            brand={brandFilter}
            searchQuery={searchQuery}
            dealOnly={dealOnly}
            sortBy={sortBy}
            wishlistIds={wishlistIds}
            onChangeCategory={setCategory}
            onChangeSubCategory={setSubCategory}
            onChangeBrand={setBrandFilter}
            onChangeSearch={setSearchQuery}
            onToggleDealOnly={setDealOnly}
            onChangeSort={setSortBy}
            onResetFilters={handleResetFilters}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => addProductToBag(p, 0, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'brands' && <BrandsView onSelectBrand={handleSelectBrand} />}

        {view === 'services' && (
          <ServicesView
            bookings={mergedBookings}
            defaultCustomer={customerPrefill}
            onCreateBooking={handleCreateBooking}
            onDeleteBooking={handleDeleteBooking}
          />
        )}

        {view === 'offers' && (
          <OffersView
            activeCoupon={totals.couponCode}
            wishlistIds={wishlistIds}
            onApplyCouponAndOpenBag={(code) => {
              setAppliedCoupon(code);
              setIsBagOpen(true);
            }}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => addProductToBag(p, 0, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'gift-cards' && <GiftCardsView onAddGiftCardToBag={handleAddGiftCard} />}

        {view === 'wishlist' && (
          <WishlistView
            wishlistIds={wishlistIds}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => addProductToBag(p, 0, 1)}
            onToggleWishlist={handleToggleWishlist}
            onBrowseCatalog={() => navigateCategory('all', false)}
          />
        )}

        {view === 'payment' && (
          <PaymentGatewayView
            key={activeUid ?? 'guest'}
            items={cart}
            appliedCoupon={appliedCoupon}
            authReady={authReady}
            isAuthenticated={Boolean(authUser)}
            authUserUid={activeUid}
            draft={pendingCheckoutDraft}
            latestNotification={latestPaymentNotification}
            onEditDelivery={() => {
              setBagInitialStep('checkout');
              setIsBagOpen(true);
            }}
            onRequireLogin={handleRequireLoginForOrder}
            onPlaceOrder={handlePlaceOrder}
            onTrackOrder={(orderNo) => {
              setTrackOrderSeed(orderNo);
              navigate('track-order');
            }}
            onOpenGmailComposer={setGmailComposerOrder}
            onContinueShopping={() => navigateCategory('all', false)}
          />
        )}

        {view === 'track-order' && (
          <TrackOrderView
            orders={mergedOrders}
            authReady={authReady}
            isAuthenticated={Boolean(authUser)}
            authUserUid={activeUid}
            onRequireLogin={() => navigate('login')}
            initialOrderNumber={trackOrderSeed}
            onAdvanceOrderStatus={handleAdvanceOrderStatus}
            onTriggerStatusEmail={handleTriggerStatusEmail}
            onOpenGmailComposer={setGmailComposerOrder}
          />
        )}

        {view === 'login' && (
          <CustomerAuthView
            authReady={authReady}
            authUser={authUser}
            profile={customerProfile}
            orders={mergedOrders}
            bookings={mergedBookings}
            wishlistCount={wishlistIds.length}
            authError={authError}
            isSigningIn={isSigningIn}
            pendingPhoneLabel={pendingPhoneLabel}
            onSignInWithGoogle={handleGoogleSignIn}
            onSendPhoneOtp={handleSendPhoneOtp}
            onVerifyPhoneOtp={handleVerifyPhoneOtp}
            onResetPhoneOtp={handleResetPhoneOtp}
            onEmailSignIn={handleEmailSignIn}
            onEmailRegister={handleEmailRegister}
            onSendPasswordReset={handleSendPasswordReset}
            onClearAuthError={() => setAuthError(null)}
            onSignOut={handleSignOut}
            onSaveProfile={handleSaveProfile}
            onNavigateView={navigate}
            onTrackOrder={(orderNo) => {
              setTrackOrderSeed(orderNo);
              navigate('track-order');
            }}
            onOpenGmailComposer={setGmailComposerOrder}
            onDeleteBooking={handleDeleteBooking}
            requireLoginForOrder={pendingOrderLogin}
          />
        )}

        {view === 'contact' && <ContactView />}
        {view === 'faq' && <FaqView />}
        {(view === 'returns' ||
          view === 'shipping' ||
          view === 'our-story' ||
          view === 'ingredients') && <EditorialPolicyView mode={view} />}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-[#EFE3E3] bg-white text-sm text-[#593E43]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 sm:py-12 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-8">
          <div className="sm:col-span-3 lg:col-span-1 space-y-2.5">
            <div className="inline-flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Kcross_India_Maroon_Stamp_Logo_3f400be3.png"
                alt="Kcross india"
                width={40}
                height={40}
                className="h-10 w-10 rounded-lg object-contain bg-white border border-[#EFE3E3] shrink-0"
              />
              <span className="font-display text-2xl font-semibold text-[#241115] block">
                kcross india store
              </span>
            </div>
            <p className="text-xs text-[#755A60] max-w-[32ch] leading-relaxed">
              Curated beauty, salon haircare, luxury fragrances &amp; in-store studio services
              across India.
            </p>
            <p className="text-xs text-[#241115] font-medium pt-1">
              <a
                href="mailto:kcross.net@gmail.com"
                className="hover:text-[#B91C1C] transition-colors"
              >
                kcross.net@gmail.com
              </a>
            </p>
            <div className="pt-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#755A60] mb-2">
                Follow &amp; Connect
              </p>
              <SocialMediaLinks />
            </div>
            <AppStoreFooterBadges />
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#241115] mb-3">
              Departments
            </h3>
            <ul className="space-y-2 text-xs">
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => navigateCategory(c.id, false)}
                    className="hover:text-[#B91C1C]"
                  >
                    {c.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#241115] mb-3">
              Help &amp; Policies
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button type="button" onClick={() => navigate('track-order')} className="hover:text-[#B91C1C]">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('returns')} className="hover:text-[#B91C1C]">
                  Returns &amp; Cancellations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shipping')} className="hover:text-[#B91C1C]">
                  Shipping Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('faq')} className="hover:text-[#B91C1C]">
                  FAQs
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('contact')} className="hover:text-[#B91C1C]">
                  Contact Us / Help Centre
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#241115] mb-3">
              Services &amp; Company
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button type="button" onClick={() => navigate('login')} className="hover:text-[#B91C1C]">
                  {authUser ? 'My Account' : 'Customer Login'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('services')} className="hover:text-[#B91C1C]">
                  Find a Studio Store
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('gift-cards')} className="hover:text-[#B91C1C]">
                  Gift Cards
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('our-story')} className="hover:text-[#B91C1C]">
                  Our Story
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('ingredients')} className="hover:text-[#B91C1C]">
                  Ingredient Standards
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#EFE3E3] px-4 sm:px-6 py-4 mx-auto max-w-[1200px] flex flex-wrap items-center justify-between gap-2 text-xs text-[#755A60]">
          <span>© 2026 kcross india store · kcrossindia.store. All rights reserved.</span>
          <span>100% Authentic · Direct Brand Sourcing · Pan-India Delivery</span>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        isWishlisted={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={addProductToBag}
        onToggleWishlist={handleToggleWishlist}
      />

      <BagDrawer
        key={activeUid ?? 'guest'}
        isOpen={isBagOpen}
        initialStep={bagInitialStep}
        items={cart}
        appliedCoupon={appliedCoupon}
        authReady={authReady}
        isAuthenticated={Boolean(authUser)}
        defaultCustomer={customerPrefill}
        onClose={() => setIsBagOpen(false)}
        onRequireLogin={handleRequireLoginForOrder}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onApplyCoupon={setAppliedCoupon}
        onProceedToPayment={handleProceedToPayment}
      />

      <GmailOrderComposerModal
        order={gmailComposerOrder}
        onClose={() => setGmailComposerOrder(null)}
        onSuccess={(result) =>
          notify(
            result.mode === 'send'
              ? `Order email sent via Gmail to ${result.toEmail}`
              : `Gmail draft saved for ${result.toEmail}`
          )
        }
      />

      <OfflineIndicator />

      {/* Toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] text-center rounded-lg bg-[#3B0A14] border border-[#6E1626] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
