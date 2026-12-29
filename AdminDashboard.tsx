import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  Check,
  CheckCheck,
  CreditCard,
  Database,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LineChart,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  AdminActivityLog,
  AdminNotification,
  CartEventRecord,
  Coupon,
  InventoryMovement,
  PaymentMethod,
  ReturnRefundRecord,
  StoreSettings,
  TransactionRecord,
} from '../../types/store';
import { supabase } from '../../lib/supabase';
import {
  fetchAdminNotificationsFromSupabase,
  fetchAdminStatsFromSupabase,
  markAllNotificationsReadDb,
  markNotificationReadDb,
  type AdminStats,
} from '../../lib/supabaseData';
import {
  fetchAdminActivityLogsFromSupabase,
  fetchCartEventsFromSupabase,
  fetchInventoryMovementsFromSupabase,
  fetchReturnsRefundsFromSupabase,
  fetchTransactionsFromSupabase,
} from '../../lib/adminOpsData';
import { RatingStars, formatMoney, formatShortDate } from '../../components/ui/IconHelpers';
import { AdminProducts } from './AdminProducts';
import { AdminCategories } from './AdminCategories';
import { AdminCustomers, AdminOrders } from './AdminOrdersCustomers';
import { AdminReturnsRefunds, AdminTransactions } from './AdminTransactionsReturns';
import {
  AdminAbandonedCarts,
  AdminActivityLogsTab,
  AdminInventory,
  AdminReportsAnalytics,
} from './AdminAnalyticsOps';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
  { id: 'abandoned_carts', label: 'Abandoned Carts', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reports', label: 'Reports', icon: LineChart },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'messages', label: 'Inbox', icon: Mail },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'activity_logs', label: 'Activity Logs', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const;

export function AdminDashboard({ initialTab = 'overview' }: { initialTab?: string }) {
  const {
    state,
    navigate,
    supabaseReady,
    authLoading,
    supabaseCatalogLoaded,
    currentCustomer,
    isAdminAuthenticated,
    passwordRecoveryMode,
    recoveryError,
    clearRecoveryError,
    signInAdmin,
    signOutAdmin,
    sendPasswordReset,
    completePasswordReset,
    refreshAdminData,
    migrateCatalogToSupabase,
    uploadAndAttachProductImage,
    deleteProductImageRecord,
    setPrimaryProductImage,
    adjustProductStock,
    saveCoupon,
    deleteCoupon,
    toggleCouponActive,
    updateReviewModeration,
    deleteReview,
    updateMessageStatus,
    deleteMessage,
    updateSettings,
    uploadStoreLogo,
  } = useStore();

  const [tab, setTab] = useState<string>(
    ADMIN_TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin password reset & fresh account setup state (Supabase Auth)
  const [showForgotPassword, setShowForgotPassword] = useState(initialTab === 'reset-password');
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPass, setSetupPass] = useState('');
  const [setupConfirmPass, setSetupConfirmPass] = useState('');
  const [setupSql, setSetupSql] = useState('');
  const [setupCopied, setSetupCopied] = useState(false);
  const [emailCooldownUntil, setEmailCooldownUntil] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const saved = Number(window.sessionStorage.getItem('am_admin_email_cooldown_until') || '0');
      return Number.isFinite(saved) && saved > Date.now() ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [cooldownNow, setCooldownNow] = useState(() => Date.now());

  useEffect(() => {
    if (emailCooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setCooldownNow(now);
      if (now >= emailCooldownUntil) {
        setEmailCooldownUntil(0);
        try {
          window.sessionStorage.removeItem('am_admin_email_cooldown_until');
        } catch {
          // ignore
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [emailCooldownUntil]);

  const startEmailCooldown = (seconds = 60) => {
    const until = Date.now() + seconds * 1000;
    setCooldownNow(Date.now());
    setEmailCooldownUntil(until);
    try {
      window.sessionStorage.setItem('am_admin_email_cooldown_until', String(until));
    } catch {
      // ignore
    }
  };

  const cooldownSecondsLeft =
    emailCooldownUntil > cooldownNow ? Math.ceil((emailCooldownUntil - cooldownNow) / 1000) : 0;

  // Migration & images state
  const [migrating, setMigrating] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState('');
  const [uploadProductId, setUploadProductId] = useState(state.products[0]?.id || '');
  const [uploading, setUploading] = useState(false);

  // Coupons form
  const [cpnCode, setCpnCode] = useState('');
  const [cpnDesc, setCpnDesc] = useState('');
  const [cpnType, setCpnType] = useState<Coupon['type']>('percent');
  const [cpnValue, setCpnValue] = useState('10');
  const [cpnMin, setCpnMin] = useState('10000');
  const [cpnExp, setCpnExp] = useState('2027-12-31');

  // Review reply drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(state.settings);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [logoUploading, setLogoUploading] = useState(false);

  // Sync settings draft from saved settings when not actively editing
  useEffect(() => {
    if (!settingsDirty) {
      setSettingsDraft(state.settings);
    }
  }, [state.settings, settingsDirty]);

  // Persistent Admin Notifications (Supabase RLS admin-only)
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [notificationBusyId, setNotificationBusyId] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const rows = await fetchAdminNotificationsFromSupabase();
      setNotifications(rows);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load notifications from Supabase.';
      setNotificationsError(
        message.includes('admin_notifications')
          ? 'The notifications table is not set up yet. Run supabase/migrations/003_notifications_and_store_settings.sql in Supabase SQL Editor.'
          : message
      );
    } finally {
      setNotificationsLoading(false);
    }
  }, [isAdminAuthenticated]);

  // Real-time Supabase admin statistics
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');

  const loadAdminStats = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setStatsLoading(true);
    setStatsError('');
    try {
      const stats = await fetchAdminStatsFromSupabase();
      setAdminStats(stats);
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : 'Unable to load live statistics from Supabase.'
      );
    } finally {
      setStatsLoading(false);
    }
  }, [isAdminAuthenticated]);

  // Admin Operations Suite state (migration 004 tables)
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState('');

  const [returnsList, setReturnsList] = useState<ReturnRefundRecord[]>([]);
  const [returnsLoading, setReturnsLoading] = useState(false);
  const [returnsError, setReturnsError] = useState('');

  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [cartEvents, setCartEvents] = useState<CartEventRecord[]>([]);
  const [cartEventsLoading, setCartEventsLoading] = useState(false);
  const [cartEventsError, setCartEventsError] = useState('');

  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);
  const [activityLogsLoading, setActivityLogsLoading] = useState(false);
  const [activityLogsError, setActivityLogsError] = useState('');

  const formatOpsError = (err: unknown, tableHint: string, fallback: string) => {
    const message = err instanceof Error ? err.message : fallback;
    if (
      message.includes(tableHint) ||
      /does not exist|schema cache|42P01/i.test(message)
    ) {
      return `The ${tableHint} table is not set up yet. Run supabase/migrations/004_admin_operations_suite.sql in Supabase Dashboard → SQL Editor.`;
    }
    return message;
  };

  const loadTransactions = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setTransactionsLoading(true);
    setTransactionsError('');
    try {
      const rows = await fetchTransactionsFromSupabase();
      setTransactions(rows);
    } catch (err) {
      setTransactionsError(
        formatOpsError(err, 'transactions', 'Unable to load transactions from Supabase.')
      );
    } finally {
      setTransactionsLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadReturnsRefunds = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setReturnsLoading(true);
    setReturnsError('');
    try {
      const rows = await fetchReturnsRefundsFromSupabase();
      setReturnsList(rows);
    } catch (err) {
      setReturnsError(
        formatOpsError(err, 'returns_refunds', 'Unable to load returns & refunds from Supabase.')
      );
    } finally {
      setReturnsLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadInventoryMovements = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    try {
      const rows = await fetchInventoryMovementsFromSupabase();
      setInventoryMovements(rows);
    } catch {
      // Optional audit trail until migration 004 is applied
    }
  }, [isAdminAuthenticated]);

  const loadCartEvents = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setCartEventsLoading(true);
    setCartEventsError('');
    try {
      const rows = await fetchCartEventsFromSupabase();
      setCartEvents(rows);
    } catch (err) {
      setCartEventsError(
        formatOpsError(err, 'cart_events', 'Unable to load cart activity from Supabase.')
      );
    } finally {
      setCartEventsLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadActivityLogs = useCallback(async () => {
    if (!supabase || !isAdminAuthenticated) return;
    setActivityLogsLoading(true);
    setActivityLogsError('');
    try {
      const rows = await fetchAdminActivityLogsFromSupabase();
      setActivityLogs(rows);
    } catch (err) {
      setActivityLogsError(
        formatOpsError(
          err,
          'admin_activity_logs',
          'Unable to load admin activity logs from Supabase.'
        )
      );
    } finally {
      setActivityLogsLoading(false);
    }
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (!isAdminAuthenticated || !supabase) {
      setAdminStats(null);
      setStatsError('');
      setNotifications([]);
      setNotificationsError('');
      setTransactions([]);
      setTransactionsError('');
      setReturnsList([]);
      setReturnsError('');
      setInventoryMovements([]);
      setCartEvents([]);
      setCartEventsError('');
      setActivityLogs([]);
      setActivityLogsError('');
      return;
    }
    const client = supabase;
    void loadAdminStats();
    void loadNotifications();
    void loadTransactions();
    void loadReturnsRefunds();
    void loadInventoryMovements();
    void loadCartEvents();
    void loadActivityLogs();

    const channel = client
      .channel('alder-and-moss-admin-live-stats')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          void loadAdminStats();
          void refreshAdminData();
          void loadNotifications();
          void loadTransactions();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          void loadAdminStats();
          void loadInventoryMovements();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'product_images' },
        () => {
          void loadAdminStats();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          void loadAdminStats();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_notifications' },
        () => {
          void loadNotifications();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        () => {
          void loadTransactions();
          void loadAdminStats();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'returns_refunds' },
        () => {
          void loadReturnsRefunds();
          void loadTransactions();
          void loadAdminStats();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory_movements' },
        () => {
          void loadInventoryMovements();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cart_events' },
        () => {
          void loadCartEvents();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_activity_logs' },
        () => {
          void loadActivityLogs();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    isAdminAuthenticated,
    loadAdminStats,
    loadNotifications,
    loadTransactions,
    loadReturnsRefunds,
    loadInventoryMovements,
    loadCartEvents,
    loadActivityLogs,
    refreshAdminData,
  ]);

  // Block and redirect regular signed-in customers even on direct URL access (#/admin)
  if (currentCustomer && !isAdminAuthenticated) {
    return null;
  }

  // Verified admin password recovery view (triggered strictly by Supabase Auth recovery link)
  if (passwordRecoveryMode && isAdminAuthenticated) {
    const handleCompleteAdminReset = async (e: FormEvent) => {
      e.preventDefault();
      setLoginError('');
      setResetNotice('');
      if (newAdminPass.length < 8) {
        setLoginError('New password must be at least 8 characters.');
        return;
      }
      if (newAdminPass !== confirmAdminPass) {
        setLoginError('Passwords do not match.');
        return;
      }
      setAuthSubmitting(true);
      const res = await completePasswordReset(newAdminPass);
      setAuthSubmitting(false);
      if (!res.ok) {
        setLoginError(res.message);
        return;
      }
      setNewAdminPass('');
      setConfirmAdminPass('');
      setShowForgotPassword(false);
      setTab('overview');
      navigate({ page: 'admin', tab: 'overview' });
    };

    return (
      <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
        <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
          <p className="text-xs text-[#6F726C] mb-1">Admin Account Recovery</p>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
            Set New Password
          </h1>
          <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
            Enter and confirm a new password (minimum 8 characters) for your authorized admin
            account. Your new password will be saved securely and used for future logins.
          </p>

          <form onSubmit={handleCompleteAdminReset} className="space-y-4">
            <div>
              <label className="block text-xs text-[#565A54] mb-1">New password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Confirm new password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmAdminPass}
                onChange={(e) => setConfirmAdminPass(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            {loginError && <p className="text-xs text-[#962828]">{loginError}</p>}
            {resetNotice && <p className="text-xs text-[#245C45]">{resetNotice}</p>}
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
            >
              {authSubmitting ? 'Saving…' : 'Save New Password'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Unauthenticated admin gate (Supabase Auth + profiles.role = 'admin')
  if (!isAdminAuthenticated) {
    if (authLoading) {
      return (
        <div className="max-w-md mx-auto px-4 py-16 lg:py-24 text-center">
          <p className="text-sm text-[#565A54]">Checking studio access…</p>
        </div>
      );
    }

    const handleAdminLogin = async (e: FormEvent) => {
      e.preventDefault();
      setLoginError('');
      setAuthSubmitting(true);
      const res = await signInAdmin(loginEmail, loginPass);
      setAuthSubmitting(false);
      if (!res.ok) {
        setLoginError(res.message);
        return;
      }
      setLoginPass('');
      setShowForgotPassword(false);
      setTab('overview');
      navigate({ page: 'admin', tab: 'overview' });
    };

    const handleSendAdminReset = async (e: FormEvent) => {
      e.preventDefault();
      if (cooldownSecondsLeft > 0) {
        setLoginError(`Please wait ${cooldownSecondsLeft}s before sending another email request.`);
        return;
      }
      setLoginError('');
      setResetNotice('');
      clearRecoveryError();
      setAuthSubmitting(true);
      const res = await sendPasswordReset(resetEmail || loginEmail, 'admin');
      setAuthSubmitting(false);
      if (!res.ok) {
        setLoginError(res.message);
        if (/limit|too many|wait/i.test(res.message)) {
          startEmailCooldown(60);
        }
      } else {
        setResetNotice(res.message);
        startEmailCooldown(60);
      }
    };

    const handleSetupAdminAccount = async (e: FormEvent) => {
      e.preventDefault();
      setLoginError('');
      setResetNotice('');
      setSetupSql('');
      setSetupCopied(false);

      if (!supabase) {
        setLoginError('Supabase is not configured yet.');
        return;
      }

      const email = setupEmail.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        setLoginError('Enter a valid email address.');
        return;
      }
      if (setupPass.length < 8) {
        setLoginError('Password must be at least 8 characters.');
        return;
      }
      if (setupPass !== setupConfirmPass) {
        setLoginError('Passwords do not match.');
        return;
      }

      if (cooldownSecondsLeft > 0) {
        setLoginError(`Please wait ${cooldownSecondsLeft}s before sending another email request.`);
        return;
      }

      setAuthSubmitting(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: setupPass,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { name: 'Studio Owner' },
          },
        });

        const isRateLimited =
          Boolean(error) &&
          (error?.status === 429 ||
            error?.code === 'over_email_send_rate_limit' ||
            error?.code === 'over_request_rate_limit' ||
            /rate limit|limit exceeded|too many requests|for security purposes/i.test(
              error?.message || ''
            ));

        if (isRateLimited) {
          startEmailCooldown(60);
          setLoginError(
            'Email sending limit reached in Supabase Auth. Please wait before trying again instead of resubmitting repeatedly. For immediate access, update your password directly in Supabase Dashboard → Authentication → Users. To stop hitting limits and deliver reliably to Gmail, configure Custom SMTP in Supabase Dashboard → Authentication → SMTP Settings.'
          );
          return;
        }

        const isAlreadyRegisteredError =
          Boolean(error) &&
          /already registered|already exists|already in use|email_exists/i.test(error?.message || '');

        if (isAlreadyRegisteredError) {
          setSetupPass('');
          setSetupConfirmPass('');
          setLoginEmail(email);
          setResetEmail(email);
          setShowAdminSetup(false);
          setShowForgotPassword(true);
          setResetNotice(
            'This email is already registered — no duplicate account was created and your existing admin permissions remain intact. Click Send Reset Link below to update your password.'
          );
          return;
        }

        if (error) {
          setLoginError(error.message || 'Could not create admin account.');
          return;
        }

        const alreadyRegistered =
          data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;

        if (alreadyRegistered) {
          setSetupPass('');
          setSetupConfirmPass('');
          setLoginEmail(email);
          setResetEmail(email);
          setShowAdminSetup(false);
          setShowForgotPassword(true);
          setResetNotice(
            'This email is already registered — no duplicate account was created and your existing admin permissions remain intact. Click Send Reset Link below to update your password.'
          );
          return;
        }

        // Prevent unpromoted session from redirecting to the customer homepage
        if (data.session) {
          await supabase.auth.signOut();
        }

        const safeSqlEmail = email.replace(/'/g, "''");
        const sql = [
          '-- Run once in Supabase Dashboard -> SQL Editor to authorize this account as admin:',
          `update public.profiles set role = 'admin' where lower(email) = lower('${safeSqlEmail}');`,
        ].join('\n');

        setSetupPass('');
        setSetupConfirmPass('');
        setSetupSql(sql);
        setLoginEmail(email);
        setResetNotice(
          data.session
            ? 'Account saved securely in Supabase Auth. Run the SQL below once in Supabase Dashboard → SQL Editor to grant admin access.'
            : 'Account created securely in Supabase Auth. Check your email to confirm the address (if confirmation is enabled), then run the SQL below in Supabase Dashboard → SQL Editor to grant admin access.'
        );
      } finally {
        setAuthSubmitting(false);
      }
    };

    if (showAdminSetup) {
      return (
        <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
          <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
            <p className="text-xs text-[#6F726C] mb-1">Fresh Admin Setup</p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
              Set Up Admin Account
            </h1>
            <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
              Enter your email address and create a new password. Credentials are hashed and saved
              securely by Supabase Auth — never stored as plain text.
            </p>

            {!supabaseReady && (
              <div className="mb-5 p-3.5 bg-[#FBF1D6] border border-[#E5B653] text-xs text-[#8C5A12] leading-relaxed">
                Supabase environment variables are not configured yet. Add{' '}
                <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
                <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</span> in Settings →
                Secrets before setting up your admin account.
              </div>
            )}

            <form onSubmit={handleSetupAdminAccount} className="space-y-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Admin email (Gmail)</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">New password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={setupPass}
                  onChange={(e) => setSetupPass(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Confirm new password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={setupConfirmPass}
                  onChange={(e) => setSetupConfirmPass(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              {loginError && <p className="text-xs text-[#962828]">{loginError}</p>}
              {resetNotice && <p className="text-xs text-[#245C45] leading-relaxed">{resetNotice}</p>}
              <button
                type="submit"
                disabled={authSubmitting || !supabaseReady || cooldownSecondsLeft > 0}
                className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Saving account…'
                  : cooldownSecondsLeft > 0
                    ? `Wait ${cooldownSecondsLeft}s`
                    : 'Create Admin Account'}
              </button>
            </form>

            {setupSql && (
              <div className="mt-5 p-3.5 bg-[#FFF8F0] border border-[#D6C3AC] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#292D2A]">
                    Final step: Authorize in Supabase SQL Editor
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(setupSql).then(() => {
                        setSetupCopied(true);
                        window.setTimeout(() => setSetupCopied(false), 2000);
                      });
                    }}
                    className="text-[11px] font-medium text-[#245C45] hover:underline shrink-0"
                  >
                    {setupCopied ? 'Copied' : 'Copy SQL'}
                  </button>
                </div>
                <pre className="text-[11px] leading-relaxed text-[#292D2A] overflow-x-auto whitespace-pre-wrap break-all font-mono">
                  {setupSql}
                </pre>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#E8DAC8] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowAdminSetup(false);
                  setLoginError('');
                  setResetNotice('');
                  setSetupSql('');
                }}
                className="font-medium text-[#565A54] hover:text-[#245C45] transition-colors"
              >
                ← Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'home' })}
                className="font-medium text-[#565A54] hover:text-[#245C45] transition-colors"
              >
                Storefront
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (showForgotPassword) {
      return (
        <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
          <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
            <p className="text-xs text-[#6F726C] mb-1">Admin Account Recovery</p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
              Reset Admin Password
            </h1>
            <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
              Enter your authorized admin email address. We will send a secure one-time password
              reset link so you can choose a new password.
            </p>

            {!supabaseReady && (
              <div className="mb-5 p-3.5 bg-[#FBF1D6] border border-[#E5B653] text-xs text-[#8C5A12] leading-relaxed">
                Supabase environment variables are not configured yet. Add{' '}
                <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
                <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</span> in Settings →
                Secrets before requesting a reset link.
              </div>
            )}

            <form onSubmit={handleSendAdminReset} className="space-y-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Admin email</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              {(loginError || recoveryError) && (
                <p className="text-xs text-[#962828] leading-relaxed">
                  {loginError || recoveryError}
                </p>
              )}
              {resetNotice && <p className="text-xs text-[#245C45]">{resetNotice}</p>}
              <button
                type="submit"
                disabled={authSubmitting || !supabaseReady || cooldownSecondsLeft > 0}
                className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Sending link…'
                  : cooldownSecondsLeft > 0
                    ? `Wait ${cooldownSecondsLeft}s`
                    : 'Send Reset Link'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-[#E8DAC8] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword(false);
                  setLoginError('');
                  setResetNotice('');
                  clearRecoveryError();
                  navigate({ page: 'admin', tab: 'overview' });
                }}
                className="font-medium text-[#565A54] hover:text-[#245C45] transition-colors"
              >
                ← Back to Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'home' })}
                className="font-medium text-[#565A54] hover:text-[#245C45] transition-colors"
              >
                Storefront
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-md mx-auto px-4 py-14 lg:py-20">
        <div className="bg-white border border-[#E8DAC8] p-7 sm:p-9">
          <p className="text-xs text-[#6F726C] mb-1">Studio Owner Sign In</p>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-2">
            Admin Sign In
          </h1>
          <p className="text-xs text-[#565A54] mb-6 leading-relaxed">
            Sign in with your Supabase store-owner account to manage Alder &amp; Moss inventory,
            images, categories, customers, orders, and sales.
          </p>

          {!supabaseReady && (
            <div className="mb-5 p-3.5 bg-[#FBF1D6] border border-[#E5B653] text-xs text-[#8C5A12] leading-relaxed">
              Supabase environment variables are not configured yet. Add{' '}
              <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
              <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</span> in Settings → Secrets
              and run the SQL migration before signing in as admin.
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Admin email</label>
              <input
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#565A54]">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setLoginError('');
                    setResetNotice('');
                    setResetEmail(loginEmail);
                    setShowForgotPassword(true);
                  }}
                  className="text-xs text-[#245C45] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            {loginError && <p className="text-xs text-[#962828]">{loginError}</p>}
            <button
              type="submit"
              disabled={authSubmitting || !supabaseReady}
              className="w-full py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
            >
              {authSubmitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E8DAC8] flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => {
                setLoginError('');
                setResetNotice('');
                setSetupSql('');
                setSetupEmail(loginEmail);
                setShowAdminSetup(true);
              }}
              className="font-medium text-[#245C45] hover:underline"
            >
              Set up fresh admin account
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="font-medium text-[#565A54] hover:text-[#245C45] transition-colors"
            >
              ← Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const lowStockThreshold = Math.max(0, Number(state.settings.lowStockThreshold ?? 10));
  const lowStockProducts = state.products.filter((p) => p.stock <= lowStockThreshold);
  const unreadMessages = state.messages.filter((m) => m.status === 'Unread').length;
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const filteredNotifications = notifications.filter((n) => {
    if (notificationFilter === 'unread') return !n.isRead;
    if (notificationFilter === 'read') return n.isRead;
    return true;
  });

  // Monthly revenue chart strictly from successfully Paid orders in Supabase (zero dummy data)
  const chartBars = adminStats ? adminStats.monthlyRevenue : [];
  const maxBar = Math.max(...chartBars.map((b) => b.revenue), 1);

  // Additional 6-month real charts derived strictly from live Supabase records
  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short' });
    return { key, label };
  });

  const ordersByMonth = last6Months.map((m) => ({
    ...m,
    count: state.orders.filter((o) => o.createdAt.slice(0, 7) === m.key).length,
  }));
  const maxOrdersBar = Math.max(...ordersByMonth.map((b) => b.count), 1);

  const customersOnly = state.customers.filter((c) => c.role === 'customer');
  const customersByMonth = last6Months.map((m) => ({
    ...m,
    count: customersOnly.filter((c) => c.joinedAt.slice(0, 7) === m.key).length,
  }));
  const maxCustomersBar = Math.max(...customersByMonth.map((b) => b.count), 1);

  const popularProductsMap = new Map<string, { name: string; units: number }>();
  for (const ord of state.orders) {
    if (ord.status === 'Cancelled') continue;
    for (const item of ord.items) {
      const existing = popularProductsMap.get(item.productId) || { name: item.name, units: 0 };
      existing.units += item.quantity;
      popularProductsMap.set(item.productId, existing);
    }
  }
  const popularProducts = Array.from(popularProductsMap.entries())
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);
  const maxPopularUnits = Math.max(...popularProducts.map((p) => p.units), 1);

  const paymentStatusBreakdown = adminStats
    ? [
        { label: 'Successful', count: adminStats.paidTransactions, bar: 'bg-[#245C45]', text: 'text-[#245C45]' },
        { label: 'Pending', count: adminStats.pendingTransactions, bar: 'bg-[#E5B653]', text: 'text-[#8F6510]' },
        { label: 'Failed', count: adminStats.failedTransactions, bar: 'bg-[#962828]', text: 'text-[#962828]' },
        { label: 'Refunded', count: adminStats.refundedTransactions, bar: 'bg-[#D97757]', text: 'text-[#B85636]' },
      ]
    : [];
  const maxPaymentBar = Math.max(...paymentStatusBreakdown.map((p) => p.count), 1);

  const handleManualSync = async () => {
    await Promise.all([
      refreshAdminData(),
      loadAdminStats(),
      loadNotifications(),
      loadTransactions(),
      loadReturnsRefunds(),
      loadInventoryMovements(),
      loadCartEvents(),
      loadActivityLogs(),
    ]);
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    setNotificationBusyId(notificationId);
    setNotificationsError('');
    try {
      const readAt = await markNotificationReadDb(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true, readAt } : n))
      );
    } catch (err) {
      setNotificationsError(
        err instanceof Error ? err.message : 'Unable to mark notification as read.'
      );
    } finally {
      setNotificationBusyId(null);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadNotifications === 0) return;
    setMarkingAllRead(true);
    setNotificationsError('');
    try {
      const readAt = await markAllNotificationsReadDb();
      setNotifications((prev) =>
        prev.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt }))
      );
    } catch (err) {
      setNotificationsError(
        err instanceof Error ? err.message : 'Unable to mark all notifications as read.'
      );
    } finally {
      setMarkingAllRead(false);
    }
  };

  const selectTab = (id: string) => {
    setTab(id);
    if (id === 'settings') {
      setSettingsDraft(state.settings);
      setSettingsDirty(false);
      setSettingsFeedback(null);
    }
    if (id === 'notifications' && supabaseReady) {
      void loadNotifications();
    }
    if (id === 'transactions' && supabaseReady) {
      void loadTransactions();
    }
    if (id === 'returns' && supabaseReady) {
      void loadReturnsRefunds();
      void loadTransactions();
    }
    if (id === 'inventory' && supabaseReady) {
      void loadInventoryMovements();
    }
    if (id === 'abandoned_carts' && supabaseReady) {
      void loadCartEvents();
    }
    if (id === 'activity_logs' && supabaseReady) {
      void loadActivityLogs();
    }
    if (id === 'reports' && supabaseReady) {
      void loadTransactions();
    }
    navigate({ page: 'admin', tab: id });
  };

  const patchSettings = (patch: Partial<StoreSettings>) => {
    setSettingsDraft((prev) => ({ ...prev, ...patch }));
    setSettingsDirty(true);
    if (settingsFeedback) setSettingsFeedback(null);
  };

  const togglePaymentMethod = (method: PaymentMethod) => {
    setSettingsDraft((prev) => {
      const has = prev.enabledPaymentMethods.includes(method);
      const next = has
        ? prev.enabledPaymentMethods.filter((m) => m !== method)
        : [...prev.enabledPaymentMethods, method];
      return { ...prev, enabledPaymentMethods: next };
    });
    setSettingsDirty(true);
    if (settingsFeedback) setSettingsFeedback(null);
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setLogoUploading(true);
    setSettingsFeedback(null);
    const res = await uploadStoreLogo(file);
    setLogoUploading(false);
    if (!res.ok || !res.url) {
      setSettingsFeedback({ ok: false, message: res.message });
      return;
    }
    setSettingsDraft((prev) => ({
      ...prev,
      logoUrl: res.url || '',
      logoStoragePath: res.storagePath || '',
    }));
    setSettingsDirty(true);
    setSettingsFeedback({ ok: true, message: res.message });
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);

    if (!settingsDraft.storeName.trim()) {
      setSettingsFeedback({ ok: false, message: 'Store name is required.' });
      return;
    }
    if (
      settingsDraft.supportEmail.trim() &&
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(settingsDraft.supportEmail.trim())
    ) {
      setSettingsFeedback({ ok: false, message: 'Please enter a valid contact email address.' });
      return;
    }
    if (settingsDraft.enabledPaymentMethods.length === 0) {
      setSettingsFeedback({
        ok: false,
        message: 'Enable at least one payment method (COD, Bank Transfer, or Card).',
      });
      return;
    }
    if (
      Number(settingsDraft.standardShippingRate) < 0 ||
      Number(settingsDraft.freeShippingThreshold) < 0 ||
      Number(settingsDraft.expressShippingRate) < 0 ||
      Number(settingsDraft.keepsakeBoxPrice) < 0
    ) {
      setSettingsFeedback({ ok: false, message: 'Delivery charges and pricing cannot be negative.' });
      return;
    }
    if (Number(settingsDraft.taxRatePercent) < 0 || Number(settingsDraft.taxRatePercent) > 100) {
      setSettingsFeedback({ ok: false, message: 'Tax rate must be between 0% and 100%.' });
      return;
    }

    setSettingsSaving(true);
    const res = await updateSettings(settingsDraft, {
      previousLogoStoragePath: state.settings.logoStoragePath,
    });
    setSettingsSaving(false);
    setSettingsFeedback(res);
    if (res.ok) {
      setSettingsDirty(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E8DAC8] mb-8">
        <div className="flex items-center gap-3.5">
          {state.settings.logoUrl && (
            <img
              src={state.settings.logoUrl}
              alt={`${state.settings.storeName} logo`}
              className="w-11 h-11 object-contain bg-white border border-[#E8DAC8] p-1 shrink-0"
            />
          )}
          <div>
            <p className="text-xs text-[#6F726C] mb-1">
              Studio Admin Console · {state.settings.storeName}
            </p>
            <h1 className="font-display text-3xl font-medium text-[#292D2A]">Store Operations</h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            disabled={statsLoading}
            onClick={() => void handleManualSync()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565A54] hover:text-[#292D2A] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
            <span>{statsLoading ? 'Syncing…' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="text-xs font-medium text-[#245C45] hover:underline"
          >
            View Live Storefront →
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOutAdmin();
              navigate({ page: 'home' });
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565A54] hover:text-[#292D2A]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {ADMIN_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm whitespace-nowrap shrink-0 transition-colors text-left ${
                    active
                      ? 'bg-[#245C45] text-white font-medium'
                      : 'text-[#565A54] hover:bg-[#F6ECE0] hover:text-[#292D2A]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'messages' && unreadMessages > 0 && (
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-white/90' : 'text-[#245C45] font-semibold'
                      }`}
                    >
                      {unreadMessages}
                    </span>
                  )}
                  {item.id === 'notifications' && unreadNotifications > 0 && (
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-white/90' : 'text-[#245C45] font-semibold'
                      }`}
                    >
                      {unreadNotifications}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9 min-w-0">
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Supabase migration / sync card */}
              <div className="bg-white border border-[#E8DAC8] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Database className="w-4 h-4 text-[#245C45] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#292D2A]">
                      {supabaseCatalogLoaded
                        ? 'Catalog connected to Supabase'
                        : 'Migrate existing products & studio images to Supabase'}
                    </p>
                    <p className="text-xs text-[#565A54] mt-0.5">
                      {migrationStatus ||
                        'Uploads bundled studio photos to the product-images bucket and syncs all categories and products idempotently.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={migrating}
                  onClick={async () => {
                    setMigrating(true);
                    const res = await migrateCatalogToSupabase((msg) => setMigrationStatus(msg));
                    setMigrating(false);
                    setMigrationStatus(res.message);
                    void loadAdminStats();
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#245C45] text-white hover:bg-[#1B4735] whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {migrating
                    ? 'Syncing…'
                    : supabaseCatalogLoaded
                      ? 'Re-sync Catalog'
                      : 'Migrate Catalog Now'}
                </button>
              </div>

              {statsError && (
                <div className="bg-[#FFF5F5] border border-[#E5C5C5] px-4 py-3 text-xs text-[#962828]">
                  Could not load live Supabase statistics: {statsError}
                </div>
              )}

              {/* All 15 Live Supabase KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Products</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalProducts : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5 tabular-nums">
                    {adminStats ? `${adminStats.activeProducts} active` : 'public.products'}
                  </p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Images</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalUploadedImages : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5 tabular-nums">
                    {adminStats ? `${adminStats.linkedImageRecords} linked` : 'product-images'}
                  </p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Categories</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalCategories : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">public.categories</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Customers</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalCustomers : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Customer accounts</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Orders</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalOrders : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">public.orders</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Pending Orders</p>
                  <p className="font-display text-2xl text-[#8F6510] tabular-nums mt-1">
                    {adminStats ? adminStats.pendingOrders : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Awaiting prep</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Processing Orders</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.processingOrders : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Processing / Packed</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Delivered Orders</p>
                  <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">
                    {adminStats ? adminStats.deliveredOrders : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Fulfilled</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Cancelled Orders</p>
                  <p className="font-display text-2xl text-[#962828] tabular-nums mt-1">
                    {adminStats ? adminStats.cancelledOrders : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Fulfillment cancelled</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Transactions</p>
                  <p className="font-display text-2xl text-[#292D2A] tabular-nums mt-1">
                    {adminStats ? adminStats.totalTransactions : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Payment records</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Successful Payments</p>
                  <p className="font-display text-2xl text-[#245C45] tabular-nums mt-1">
                    {adminStats ? adminStats.paidTransactions : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Verified paid</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Pending Payments</p>
                  <p className="font-display text-2xl text-[#8F6510] tabular-nums mt-1">
                    {adminStats ? adminStats.pendingTransactions : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5 tabular-nums">
                    {adminStats ? formatMoney(adminStats.pendingRevenue) : 'Awaiting settlement'}
                  </p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Revenue</p>
                  <p className="font-display text-xl sm:text-2xl text-[#245C45] tabular-nums mt-1 truncate">
                    {adminStats ? formatMoney(adminStats.receivedRevenue) : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5">Paid payments only</p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Total Refunds</p>
                  <p className="font-display text-xl sm:text-2xl text-[#B85636] tabular-nums mt-1 truncate">
                    {adminStats ? formatMoney(adminStats.totalRefunds) : '—'}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5 tabular-nums">
                    {adminStats ? `${adminStats.refundedTransactions} refunded` : 'Confirmed refunds'}
                  </p>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-4">
                  <p className="text-[11px] text-[#6F726C]">Low Stock Products</p>
                  <p className="font-display text-2xl text-[#8F6510] tabular-nums mt-1">
                    {adminStats ? adminStats.lowStockProducts : lowStockProducts.length}
                  </p>
                  <p className="text-[10px] text-[#565A54] mt-0.5 tabular-nums">
                    Threshold ≤ {lowStockThreshold}
                  </p>
                </div>
              </div>

              {/* Charts Row 1: Revenue + Orders */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-[#E8DAC8] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-lg text-[#292D2A]">Revenue Trend</h2>
                      <p className="text-[11px] text-[#6F726C]">
                        Successfully paid orders over the last 6 months
                      </p>
                    </div>
                    <BarChart3 className="w-4 h-4 text-[#6F726C]" />
                  </div>
                  {chartBars.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-[#6F726C]">
                      {statsLoading ? 'Loading revenue data…' : 'No paid revenue records loaded yet.'}
                    </div>
                  ) : (
                    <div className="h-40 flex items-end justify-between gap-2.5 pt-3">
                      {chartBars.map((bar) => {
                        const pct =
                          bar.revenue > 0 ? Math.max(8, Math.round((bar.revenue / maxBar) * 100)) : 2;
                        return (
                          <div key={bar.key} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                            <span className="text-[10px] text-[#565A54] tabular-nums truncate max-w-full">
                              {bar.revenue > 0 ? `Rs ${(bar.revenue / 1000).toFixed(0)}k` : '0'}
                            </span>
                            <div className="w-full h-28 bg-[#F6ECE0] flex items-end">
                              <div
                                className={`w-full transition-all duration-300 ${
                                  bar.revenue > 0 ? 'bg-[#245C45]' : 'bg-[#E8DAC8]'
                                }`}
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-[#6F726C]">{bar.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E8DAC8] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-lg text-[#292D2A]">Orders Trend</h2>
                      <p className="text-[11px] text-[#6F726C]">
                        Total placed orders over the last 6 months
                      </p>
                    </div>
                    <ShoppingCart className="w-4 h-4 text-[#6F726C]" />
                  </div>
                  <div className="h-40 flex items-end justify-between gap-2.5 pt-3">
                    {ordersByMonth.map((bar) => {
                      const pct =
                        bar.count > 0 ? Math.max(8, Math.round((bar.count / maxOrdersBar) * 100)) : 2;
                      return (
                        <div key={bar.key} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                          <span className="text-[10px] text-[#565A54] tabular-nums">{bar.count}</span>
                          <div className="w-full h-28 bg-[#F6ECE0] flex items-end">
                            <div
                              className={`w-full transition-all duration-300 ${
                                bar.count > 0 ? 'bg-[#D97757]' : 'bg-[#E8DAC8]'
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[#6F726C]">{bar.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Charts Row 2: Customer Growth + Payment Status + Popular Products */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="bg-white border border-[#E8DAC8] p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-base text-[#292D2A]">Customer Growth</h2>
                      <p className="text-[11px] text-[#6F726C]">New signups (6 months)</p>
                    </div>
                    <Users className="w-4 h-4 text-[#6F726C]" />
                  </div>
                  <div className="h-32 flex items-end justify-between gap-2 pt-2">
                    {customersByMonth.map((bar) => {
                      const pct =
                        bar.count > 0
                          ? Math.max(8, Math.round((bar.count / maxCustomersBar) * 100))
                          : 2;
                      return (
                        <div key={bar.key} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                          <span className="text-[10px] text-[#565A54] tabular-nums">{bar.count}</span>
                          <div className="w-full h-20 bg-[#F6ECE0] flex items-end">
                            <div
                              className={`w-full ${bar.count > 0 ? 'bg-[#E5B653]' : 'bg-[#E8DAC8]'}`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[#6F726C]">{bar.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white border border-[#E8DAC8] p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-base text-[#292D2A]">Payment Status</h2>
                      <p className="text-[11px] text-[#6F726C]">Independent of delivery</p>
                    </div>
                    <CreditCard className="w-4 h-4 text-[#6F726C]" />
                  </div>
                  {paymentStatusBreakdown.length === 0 ? (
                    <div className="h-32 flex items-center justify-center text-xs text-[#6F726C]">
                      No payment summary yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {paymentStatusBreakdown.map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[#565A54]">{row.label}</span>
                            <span className={`font-semibold tabular-nums ${row.text}`}>
                              {row.count}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#F6ECE0]">
                            <div
                              className={`h-full ${row.bar}`}
                              style={{
                                width: `${row.count > 0 ? Math.max(4, Math.round((row.count / maxPaymentBar) * 100)) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E8DAC8] p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-display text-base text-[#292D2A]">Popular Products</h2>
                      <p className="text-[11px] text-[#6F726C]">Top units sold (non-cancelled)</p>
                    </div>
                    <Package className="w-4 h-4 text-[#6F726C]" />
                  </div>
                  {popularProducts.length === 0 ? (
                    <div className="h-32 flex items-center justify-center text-xs text-[#6F726C]">
                      No completed sales yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {popularProducts.map((p) => (
                        <div key={p.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#292D2A] truncate">{p.name}</span>
                            <span className="tabular-nums font-medium text-[#245C45] shrink-0">
                              {p.units}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#F6ECE0]">
                            <div
                              className="h-full bg-[#245C45]"
                              style={{ width: `${Math.max(5, Math.round((p.units / maxPopularUnits) * 100))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Low Stock Queue */}
              <div className="bg-white border border-[#E8DAC8] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg text-[#292D2A]">Low Stock Queue</h2>
                  <button
                    type="button"
                    onClick={() => selectTab('inventory')}
                    className="text-xs font-medium text-[#245C45] hover:underline"
                  >
                    Open Inventory →
                  </button>
                </div>
                {lowStockProducts.length === 0 ? (
                  <p className="text-xs text-[#565A54]">
                    All handmade pieces are stocked above threshold ({lowStockThreshold}).
                  </p>
                ) : (
                  <div className="divide-y divide-[#E8DAC8]">
                    {lowStockProducts.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#292D2A] truncate">{p.name}</p>
                          <p className="text-[#8C5A12] tabular-nums">{p.stock} remaining</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => adjustProductStock(p.id, p.stock + 10)}
                          className="px-2.5 py-1 border border-[#D6C3AC] text-[#292D2A] hover:border-[#245C45] shrink-0"
                        >
                          +10 Stock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Orders */}
              <div className="bg-white border border-[#E8DAC8] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg text-[#292D2A]">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => selectTab('orders')}
                    className="text-xs font-medium text-[#245C45] hover:underline"
                  >
                    Manage all →
                  </button>
                </div>
                <div className="divide-y divide-[#E8DAC8] text-xs">
                  {state.orders.slice(0, 5).map((ord) => (
                    <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[#292D2A]">{ord.orderNumber}</span>
                        <span className="text-[#6F726C]"> · {ord.customerName}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-[#565A54]">{ord.status}</span>
                        <span className="tabular-nums font-medium text-[#292D2A]">
                          {formatMoney(ord.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && <AdminProducts />}
          {tab === 'images' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl text-[#292D2A]">
                  Product Images ({state.productImages.length})
                </h2>
                <p className="text-xs text-[#565A54]">
                  Files stored in Supabase Storage bucket{' '}
                  <span className="font-mono">product-images</span> and linked in{' '}
                  <span className="font-mono">product_images</span>.
                </p>
              </div>

              <div className="bg-white border border-[#E8DAC8] p-5 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
                <div className="flex-1">
                  <label className="block text-[#565A54] mb-1">Select Product</label>
                  <select
                    value={uploadProductId || state.products[0]?.id || ''}
                    onChange={(e) => setUploadProductId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  >
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <label className="inline-flex items-center justify-center gap-2 px-5 py-2 font-medium bg-[#245C45] text-white cursor-pointer hover:bg-[#1B4735]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading…' : 'Upload Product Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      const targetId = uploadProductId || state.products[0]?.id;
                      if (!file || !targetId) return;
                      const prod = state.products.find((p) => p.id === targetId);
                      setUploading(true);
                      await uploadAndAttachProductImage(targetId, file, prod?.name || '', false);
                      setUploading(false);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {state.productImages.length === 0 ? (
                <div className="bg-white border border-[#E8DAC8] p-8 text-center text-xs text-[#565A54]">
                  No image records in Supabase yet. Upload an image above or run{' '}
                  <strong>Migrate Catalog Now</strong> from the Overview tab.
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {state.productImages.map((img) => {
                    const prod = state.products.find((p) => p.id === img.productId);
                    return (
                      <div key={img.id} className="bg-white border border-[#E8DAC8] overflow-hidden text-xs">
                        <img
                          src={img.url}
                          alt={img.altText || prod?.name || 'Product image'}
                          referrerPolicy="no-referrer"
                          className="w-full h-36 object-cover bg-[#F0E4D5]"
                        />
                        <div className="p-3 space-y-2">
                          <p className="font-medium text-[#292D2A] truncate">
                            {prod?.name || img.productId}
                          </p>
                          <p className="text-[10px] font-mono text-[#6F726C] truncate">
                            {img.storagePath}
                          </p>
                          <div className="flex items-center justify-between pt-1 border-t border-[#E8DAC8]">
                            <button
                              type="button"
                              onClick={() => void setPrimaryProductImage(img.id, img.productId)}
                              className={
                                img.isPrimary
                                  ? 'text-[#245C45] font-semibold'
                                  : 'text-[#565A54] hover:text-[#292D2A]'
                              }
                            >
                              {img.isPrimary ? 'Primary' : 'Make primary'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void deleteProductImageRecord(img.id, img.storagePath, img.productId)
                              }
                              className="text-[#962828]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {tab === 'categories' && <AdminCategories />}
          {tab === 'orders' && <AdminOrders />}
          {tab === 'transactions' && (
            <AdminTransactions
              transactions={transactions}
              loading={transactionsLoading}
              error={transactionsError}
              onRefresh={async () => {
                await Promise.all([loadTransactions(), loadAdminStats()]);
              }}
            />
          )}
          {tab === 'returns' && (
            <AdminReturnsRefunds
              returnsList={returnsList}
              transactions={transactions}
              loading={returnsLoading}
              error={returnsError}
              onRefresh={async () => {
                await Promise.all([loadReturnsRefunds(), loadTransactions(), loadAdminStats()]);
              }}
            />
          )}
          {tab === 'abandoned_carts' && (
            <AdminAbandonedCarts
              cartEvents={cartEvents}
              loading={cartEventsLoading}
              error={cartEventsError}
              onRefresh={loadCartEvents}
            />
          )}
          {tab === 'inventory' && (
            <AdminInventory
              movements={inventoryMovements}
              onRefreshMovements={async () => {
                await Promise.all([loadInventoryMovements(), refreshAdminData(), loadAdminStats()]);
              }}
            />
          )}
          {tab === 'reports' && <AdminReportsAnalytics transactions={transactions} />}
          {tab === 'activity_logs' && (
            <AdminActivityLogsTab
              logs={activityLogs}
              loading={activityLogsLoading}
              error={activityLogsError}
              onRefresh={loadActivityLogs}
            />
          )}
          {tab === 'customers' && <AdminCustomers />}

          {tab === 'coupons' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl text-[#292D2A]">Coupons &amp; Discounts</h2>
                <p className="text-xs text-[#565A54]">
                  Active codes are immediately redeemable in the shopping bag and checkout.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!cpnCode.trim()) return;
                  saveCoupon({
                    code: cpnCode.trim().toUpperCase(),
                    description: cpnDesc.trim() || `${cpnType === 'percent' ? `${cpnValue}%` : `PKR ${cpnValue}`} off`,
                    type: cpnType,
                    value: cpnType === 'free_shipping' ? 0 : Number(cpnValue) || 0,
                    minOrder: Number(cpnMin) || 0,
                    expiresAt: cpnExp,
                    active: true,
                  });
                  setCpnCode('');
                  setCpnDesc('');
                }}
                className="bg-white border border-[#E8DAC8] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end text-xs"
              >
                <div>
                  <label className="block text-[#565A54] mb-1">Code *</label>
                  <input
                    type="text"
                    required
                    value={cpnCode}
                    onChange={(e) => setCpnCode(e.target.value)}
                    placeholder="SPRING15"
                    className="w-full px-3 py-2 border border-[#D6C3AC] uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Type</label>
                  <select
                    value={cpnType}
                    onChange={(e) => setCpnType(e.target.value as Coupon['type'])}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  >
                    <option value="percent">% Off</option>
                    <option value="fixed">PKR Off</option>
                    <option value="free_shipping">Free Ship</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Value</label>
                  <input
                    type="number"
                    min={0}
                    disabled={cpnType === 'free_shipping'}
                    value={cpnValue}
                    onChange={(e) => setCpnValue(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Min Order (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={cpnMin}
                    onChange={(e) => setCpnMin(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Expires</label>
                  <input
                    type="date"
                    value={cpnExp}
                    onChange={(e) => setCpnExp(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 font-medium bg-[#245C45] text-white"
                >
                  Create Code
                </button>
                <div className="sm:col-span-2 lg:col-span-6">
                  <input
                    type="text"
                    value={cpnDesc}
                    onChange={(e) => setCpnDesc(e.target.value)}
                    placeholder="Short description shown when customer applies code..."
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
              </form>

              <div className="bg-white border border-[#E8DAC8] overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="border-b border-[#E8DAC8] bg-[#F6ECE0] text-[#565A54]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Code</th>
                      <th className="py-3 px-3 font-medium">Discount</th>
                      <th className="py-3 px-3 font-medium">Min Order</th>
                      <th className="py-3 px-3 font-medium">Expires</th>
                      <th className="py-3 px-3 font-medium text-right">Uses</th>
                      <th className="py-3 px-3 font-medium">State</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DAC8]">
                    {state.coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono font-medium text-[#292D2A]">{c.code}</td>
                        <td className="py-3 px-3 text-[#565A54]">
                          {c.type === 'percent'
                            ? `${c.value}% off`
                            : c.type === 'fixed'
                              ? `PKR ${c.value.toLocaleString('en-US')} off`
                              : 'Free shipping'}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[#565A54]">
                          PKR {c.minOrder.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-[#565A54]">{c.expiresAt}</td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#292D2A]">
                          {c.usageCount}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => toggleCouponActive(c.id)}
                            className={`font-medium ${
                              c.active ? 'text-[#245C45]' : 'text-[#6F726C]'
                            }`}
                          >
                            {c.active ? 'Active' : 'Paused'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => deleteCoupon(c.id)}
                            className="text-[#962828]"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl text-[#292D2A]">
                  Reviews Moderation ({state.reviews.length})
                </h2>
                <p className="text-xs text-[#565A54]">
                  Approve, hide, or publish a studio reply to customer reviews.
                </p>
              </div>
              <div className="space-y-4">
                {state.reviews.map((rev) => {
                  const prod = state.products.find((p) => p.id === rev.productId);
                  return (
                    <div key={rev.id} className="bg-white border border-[#E8DAC8] p-5 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#292D2A]">{rev.authorName}</span>
                          <span className="text-[#6F726C]"> · {prod?.name || 'Product'}</span>
                        </div>
                        <span className="text-[#6F726C] tabular-nums">
                          {rev.createdAt} · Status: <strong className="text-[#292D2A]">{rev.status}</strong>
                        </span>
                      </div>
                      <RatingStars rating={rev.rating} />
                      <p className="font-semibold text-[#292D2A] text-sm">{rev.title}</p>
                      <p className="text-[#565A54] leading-relaxed">{rev.comment}</p>
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E8DAC8]">
                        <input
                          type="text"
                          value={replyDrafts[rev.id] ?? rev.studioReply ?? ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                          }
                          placeholder="Write a public studio reply..."
                          className="flex-1 px-3 py-1.5 border border-[#D6C3AC]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateReviewModeration(
                              rev.id,
                              'Approved',
                              replyDrafts[rev.id] ?? rev.studioReply
                            )
                          }
                          className="px-3 py-1.5 bg-[#245C45] text-white font-medium"
                        >
                          Save Reply
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateReviewModeration(
                              rev.id,
                              rev.status === 'Hidden' ? 'Approved' : 'Hidden'
                            )
                          }
                          className="px-3 py-1.5 border border-[#D6C3AC]"
                        >
                          {rev.status === 'Hidden' ? 'Show' : 'Hide'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReview(rev.id)}
                          className="px-3 py-1.5 text-[#962828] border border-[#E5C5C5]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'messages' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl text-[#292D2A]">
                  Inquiries Inbox ({state.messages.length})
                </h2>
                <p className="text-xs text-[#565A54]">
                  Messages received from the Contact and Custom Gifting pages.
                </p>
              </div>
              <div className="space-y-4">
                {state.messages.length === 0 ? (
                  <p className="text-sm text-[#565A54] bg-white border border-[#E8DAC8] p-6">
                    Inbox is clear.
                  </p>
                ) : (
                  state.messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`bg-white border p-5 space-y-2.5 text-xs ${
                        msg.status === 'Unread' ? 'border-[#245C45]' : 'border-[#E8DAC8]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#292D2A] text-sm">{msg.subject}</span>
                          <span className="text-[#6F726C]"> · {msg.type}</span>
                        </div>
                        <span
                          className={`font-medium ${
                            msg.status === 'Unread' ? 'text-[#245C45]' : 'text-[#6F726C]'
                          }`}
                        >
                          {msg.status} · {formatShortDate(msg.createdAt)}
                        </span>
                      </div>
                      <p className="text-[#565A54]">
                        From <strong className="text-[#292D2A]">{msg.name}</strong> ({msg.email})
                        {msg.quantityEstimate ? ` · Est. ${msg.quantityEstimate}` : ''}
                        {msg.eventDate ? ` · Target ${msg.eventDate}` : ''}
                      </p>
                      <p className="text-sm text-[#292D2A] leading-relaxed">{msg.message}</p>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E8DAC8]">
                        {msg.status !== 'Replied' && (
                          <button
                            type="button"
                            onClick={() => updateMessageStatus(msg.id, 'Replied')}
                            className="px-3 py-1.5 bg-[#245C45] text-white font-medium"
                          >
                            Mark Replied
                          </button>
                        )}
                        {msg.status !== 'Archived' && (
                          <button
                            type="button"
                            onClick={() => updateMessageStatus(msg.id, 'Archived')}
                            className="px-3 py-1.5 border border-[#D6C3AC]"
                          >
                            Archive
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteMessage(msg.id)}
                          className="px-3 py-1.5 text-[#962828]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl text-[#292D2A]">Notifications</h2>
                  <p className="text-xs text-[#565A54] mt-1">
                    {unreadNotifications > 0
                      ? `${unreadNotifications} unread notification${unreadNotifications === 1 ? '' : 's'} · ${notifications.length} total in history`
                      : `All caught up · ${notifications.length} notification${notifications.length === 1 ? '' : 's'} in history`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    disabled={notificationsLoading || !supabaseReady}
                    onClick={() => void loadNotifications()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6C3AC] bg-white text-[#292D2A] hover:border-[#245C45] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${notificationsLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    disabled={markingAllRead || unreadNotifications === 0 || !supabaseReady}
                    onClick={() => void handleMarkAllNotificationsRead()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245C45] text-white font-medium hover:bg-[#1B4735] disabled:opacity-50"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{markingAllRead ? 'Updating…' : 'Mark All as Read'}</span>
                  </button>
                </div>
              </div>

              {!supabaseReady && (
                <div className="p-4 bg-[#FBF1D6] border border-[#E5B653] text-xs text-[#292D2A]">
                  Connect Supabase to load and manage persistent admin notifications.
                </div>
              )}

              {notificationsError && (
                <div className="p-4 bg-[#FBECEC] border border-[#E5B8B8] text-xs text-[#962828]">
                  {notificationsError}
                </div>
              )}

              {/* History filter */}
              <div className="flex items-center gap-2 border-b border-[#E8DAC8] pb-3 text-xs">
                {(['all', 'unread', 'read'] as const).map((filterKey) => {
                  const count =
                    filterKey === 'all'
                      ? notifications.length
                      : filterKey === 'unread'
                        ? unreadNotifications
                        : notifications.length - unreadNotifications;
                  const active = notificationFilter === filterKey;
                  return (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setNotificationFilter(filterKey)}
                      className={`px-3 py-1.5 border capitalize transition-colors ${
                        active
                          ? 'bg-[#292D2A] text-white border-[#292D2A]'
                          : 'bg-white text-[#565A54] border-[#D6C3AC] hover:text-[#292D2A]'
                      }`}
                    >
                      {filterKey} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {notificationsLoading && notifications.length === 0 ? (
                  <div className="bg-white border border-[#E8DAC8] p-8 flex items-center justify-center gap-2 text-xs text-[#565A54]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#245C45]" />
                    <span>Loading notification history…</span>
                  </div>
                ) : filteredNotifications.length === 0 ? (
                  <div className="bg-white border border-[#E8DAC8] p-8 text-center text-xs text-[#565A54]">
                    <Bell className="w-5 h-5 mx-auto mb-2 text-[#6F726C]" />
                    <p className="font-medium text-[#292D2A]">
                      {notificationFilter === 'unread'
                        ? 'No unread notifications.'
                        : notificationFilter === 'read'
                          ? 'No read notifications yet.'
                          : 'No notifications recorded yet.'}
                    </p>
                    <p className="mt-1">
                      New customer orders placed in your store will automatically appear here.
                    </p>
                  </div>
                ) : (
                  filteredNotifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`bg-white border border-[#E8DAC8] p-5 text-xs transition-colors ${
                        notif.isRead ? '' : 'border-l-4 border-l-[#245C45] bg-[#FAFDFB]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-semibold text-sm ${
                                notif.isRead ? 'text-[#565A54]' : 'text-[#292D2A]'
                              }`}
                            >
                              {notif.title}
                            </span>
                            <span className="px-2 py-0.5 border border-[#E8DAC8] bg-[#FFF8F0] text-[10px] uppercase tracking-wider text-[#565A54]">
                              {notif.type}
                            </span>
                            {!notif.isRead ? (
                              <span className="text-[11px] font-semibold text-[#245C45]">
                                Unread
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#6F726C]">Read</span>
                            )}
                          </div>
                          {notif.message && (
                            <p className="text-[#565A54] leading-relaxed">{notif.message}</p>
                          )}
                          <p className="text-[11px] text-[#6F726C] tabular-nums">
                            {new Date(notif.createdAt).toLocaleString('en-US', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                            {notif.isRead && notif.readAt
                              ? ` · Read ${new Date(notif.readAt).toLocaleString('en-US', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {notif.relatedOrderId && (
                            <button
                              type="button"
                              onClick={() => selectTab('orders')}
                              className="px-3 py-1.5 border border-[#D6C3AC] bg-white text-[#292D2A] hover:border-[#245C45]"
                            >
                              View Orders
                            </button>
                          )}
                          {!notif.isRead && (
                            <button
                              type="button"
                              disabled={notificationBusyId === notif.id}
                              onClick={() => void handleMarkNotificationRead(notif.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {notificationBusyId === notif.id ? 'Saving…' : 'Mark as Read'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="bg-white border border-[#E8DAC8] p-6 sm:p-8 max-w-3xl space-y-7 text-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E8DAC8]">
                <div>
                  <h2 className="font-display text-2xl text-[#292D2A]">Store Settings</h2>
                  <p className="text-[#565A54] mt-1">
                    Saved in Supabase and applied live across the storefront, header, footer, and
                    checkout.
                  </p>
                </div>
                {settingsDirty && (
                  <span className="text-[11px] font-medium text-[#965A16]">Unsaved changes</span>
                )}
              </div>

              {settingsFeedback && (
                <div
                  className={`p-3.5 border text-xs ${
                    settingsFeedback.ok
                      ? 'bg-[#E7F0EB] border-[#B6D2C2] text-[#245C45]'
                      : 'bg-[#FBECEC] border-[#E5B8B8] text-[#962828]'
                  }`}
                >
                  {settingsFeedback.message}
                </div>
              )}

              {/* 1. Store Identity & Logo */}
              <section className="space-y-4">
                <h3 className="text-sm font-semibold text-[#292D2A]">Store Identity &amp; Logo</h3>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-[#FFF8F0] border border-[#E8DAC8]">
                  <div className="w-20 h-20 bg-white border border-[#D6C3AC] flex items-center justify-center overflow-hidden shrink-0">
                    {settingsDraft.logoUrl ? (
                      <img
                        src={settingsDraft.logoUrl}
                        alt="Store logo preview"
                        className="w-full h-full object-contain p-1.5"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-[#6F726C]" />
                    )}
                  </div>
                  <div className="space-y-2 flex-1 min-w-0">
                    <p className="font-medium text-[#292D2A]">Store Logo</p>
                    <p className="text-[#565A54]">
                      JPG, PNG, WebP, or GIF (max 5 MB). Displayed in the header, footer, and admin
                      console.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#245C45] text-white font-medium hover:bg-[#1B4735] cursor-pointer">
                        {logoUploading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {logoUploading
                            ? 'Uploading…'
                            : settingsDraft.logoUrl
                              ? 'Replace Logo'
                              : 'Upload Logo'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={logoUploading}
                          className="hidden"
                          onChange={(e) => {
                            void handleLogoUpload(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {settingsDraft.logoUrl && (
                        <button
                          type="button"
                          onClick={() => patchSettings({ logoUrl: '', logoStoragePath: '' })}
                          className="inline-flex items-center gap-1 px-3 py-2 border border-[#D6C3AC] bg-white text-[#962828] hover:border-[#962828]"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Remove Logo</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[#565A54] mb-1">Store Name *</label>
                    <input
                      type="text"
                      required
                      value={settingsDraft.storeName}
                      onChange={(e) => patchSettings({ storeName: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Default Currency</label>
                    <input
                      type="text"
                      readOnly
                      value={settingsDraft.currency || 'PKR'}
                      className="w-full px-3 py-2 border border-[#E8DAC8] bg-[#F6ECE0] text-[#292D2A] font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#565A54] mb-1">Tagline</label>
                  <input
                    type="text"
                    value={settingsDraft.tagline}
                    onChange={(e) => patchSettings({ tagline: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
                <p className="text-[11px] text-[#6F726C]">
                  Prices, totals, delivery charges, and dashboard revenue are displayed consistently
                  in PKR without converting existing product values.
                </p>
              </section>

              {/* 2. Contact Details */}
              <section className="space-y-4 pt-5 border-t border-[#E8DAC8]">
                <h3 className="text-sm font-semibold text-[#292D2A]">Contact Details</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#565A54] mb-1">Contact Email</label>
                    <input
                      type="email"
                      value={settingsDraft.supportEmail}
                      onChange={(e) => patchSettings({ supportEmail: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={settingsDraft.supportPhone}
                      onChange={(e) => patchSettings({ supportPhone: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">WhatsApp Number</label>
                    <input
                      type="tel"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) => patchSettings({ whatsappNumber: e.target.value })}
                      placeholder="+92 300 0000000"
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Business / Studio Hours</label>
                    <input
                      type="text"
                      value={settingsDraft.studioHours}
                      onChange={(e) => patchSettings({ studioHours: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">Business Address</label>
                  <input
                    type="text"
                    value={settingsDraft.studioAddress}
                    onChange={(e) => patchSettings({ studioAddress: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
              </section>

              {/* 3. Delivery Charges & Tax */}
              <section className="space-y-4 pt-5 border-t border-[#E8DAC8]">
                <h3 className="text-sm font-semibold text-[#292D2A]">
                  Delivery Charges &amp; Pricing (PKR)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[#565A54] mb-1">Fixed Delivery Fee (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.standardShippingRate}
                      onChange={(e) =>
                        patchSettings({ standardShippingRate: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Free Ship Threshold (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.freeShippingThreshold}
                      onChange={(e) =>
                        patchSettings({ freeShippingThreshold: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Express Delivery (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.expressShippingRate}
                      onChange={(e) =>
                        patchSettings({ expressShippingRate: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Keepsake Box (PKR)</label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.keepsakeBoxPrice}
                      onChange={(e) => patchSettings({ keepsakeBoxPrice: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Tax Rate (%)</label>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={100}
                      value={settingsDraft.taxRatePercent}
                      onChange={(e) => patchSettings({ taxRatePercent: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#D6C3AC] tabular-nums"
                    />
                  </div>
                </div>
              </section>

              {/* 4. Payment Methods */}
              <section className="space-y-4 pt-5 border-t border-[#E8DAC8]">
                <div>
                  <h3 className="text-sm font-semibold text-[#292D2A]">Payment Methods</h3>
                  <p className="text-[#565A54] mt-0.5">
                    Only enabled methods appear during checkout and are accepted by the server.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      {
                        id: 'EasyPaisa' as PaymentMethod,
                        label: 'EasyPaisa Online Payment',
                        desc: 'Sole automated online payment gateway. Credentials (Store ID & Hash Key) are stored strictly in Supabase Edge Function Secrets — never in database tables or frontend code.',
                      },
                      {
                        id: 'Bank Transfer' as PaymentMethod,
                        label: 'Bank Transfer',
                        desc: 'Customers transfer manually using your instructions below. Orders start as Pending Payment.',
                      },
                      {
                        id: 'COD' as PaymentMethod,
                        label: 'Cash on Delivery (COD)',
                        desc: 'Customers pay upon delivery. Kept separate from online payments; orders start as Pending on Delivery.',
                      },
                    ] as const
                  ).map((method) => {
                    const checked = settingsDraft.enabledPaymentMethods.includes(method.id);
                    return (
                      <label
                        key={method.id}
                        className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#245C45] bg-[#FAFDFB]'
                            : 'border-[#E8DAC8] bg-[#FFF8F0]/50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePaymentMethod(method.id)}
                          className="mt-0.5 accent-[#245C45]"
                        />
                        <div>
                          <p className="font-medium text-[#292D2A]">{method.label}</p>
                          <p className="text-[#565A54] mt-0.5">{method.desc}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {settingsDraft.enabledPaymentMethods.includes('Bank Transfer') && (
                  <div>
                    <label className="block text-[#565A54] mb-1">
                      Bank Transfer Instructions (shown at checkout)
                    </label>
                    <textarea
                      rows={3}
                      value={settingsDraft.bankTransferDetails}
                      onChange={(e) => patchSettings({ bankTransferDetails: e.target.value })}
                      placeholder="Bank name, account title, IBAN / account number, and confirmation note..."
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                )}

                <p className="text-[11px] text-[#6F726C]">
                  EasyPaisa stays in Sandbox/verification mode until official merchant secrets are
                  verified inside Supabase Edge Function Secrets (never saved in store settings).
                </p>
              </section>

              {/* 5. Store Information */}
              <section className="space-y-4 pt-5 border-t border-[#E8DAC8]">
                <h3 className="text-sm font-semibold text-[#292D2A]">Store Information</h3>
                <div>
                  <label className="block text-[#565A54] mb-1">
                    Store Description (Footer)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsDraft.storeDescription}
                    onChange={(e) => patchSettings({ storeDescription: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
                <div>
                  <label className="block text-[#565A54] mb-1">
                    About the Store (Our Story page)
                  </label>
                  <textarea
                    rows={3}
                    value={settingsDraft.aboutStore}
                    onChange={(e) => patchSettings({ aboutStore: e.target.value })}
                    placeholder="Optional custom story paragraph displayed on your Our Story page..."
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#565A54] mb-1">Business Information</label>
                    <textarea
                      rows={3}
                      value={settingsDraft.businessInfo}
                      onChange={(e) => patchSettings({ businessInfo: e.target.value })}
                      placeholder="Registration, workshop, or shipping note..."
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#565A54] mb-1">Customer Support Information</label>
                    <textarea
                      rows={3}
                      value={settingsDraft.supportInfo}
                      onChange={(e) => patchSettings({ supportInfo: e.target.value })}
                      placeholder="Response times, returns contact, or support guidance..."
                      className="w-full px-3 py-2 border border-[#D6C3AC]"
                    />
                  </div>
                </div>
              </section>

              {/* 6. Announcement Bar (preserved) */}
              <section className="space-y-3 pt-5 border-t border-[#E8DAC8]">
                <h3 className="text-sm font-semibold text-[#292D2A]">Announcement Bar</h3>
                <div>
                  <label className="block text-[#565A54] mb-1">Announcement Bar Copy</label>
                  <input
                    type="text"
                    value={settingsDraft.announcementText}
                    onChange={(e) => patchSettings({ announcementText: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D6C3AC]"
                  />
                  <label className="flex items-center gap-2 mt-2 text-[#292D2A]">
                    <input
                      type="checkbox"
                      checked={settingsDraft.announcementEnabled}
                      onChange={(e) => patchSettings({ announcementEnabled: e.target.checked })}
                      className="accent-[#245C45]"
                    />
                    <span>Display announcement bar</span>
                  </label>
                </div>
              </section>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E8DAC8]">
                <button
                  type="submit"
                  disabled={settingsSaving || logoUploading}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735] disabled:opacity-60"
                >
                  {settingsSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{settingsSaving ? 'Saving…' : 'Save Changes'}</span>
                </button>
                <button
                  type="button"
                  disabled={settingsSaving}
                  onClick={() => {
                    setSettingsDraft(state.settings);
                    setSettingsDirty(false);
                    setSettingsFeedback(null);
                  }}
                  className="px-5 py-2.5 text-sm font-medium border border-[#D6C3AC] bg-white text-[#292D2A] hover:border-[#292D2A] disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
