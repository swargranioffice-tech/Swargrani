import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  FileSpreadsheet,
  Film,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminService, canAccessAdminSection } from '../../services/adminService';
import { firestoreService } from '../../services/firestoreService';
import {
  AdminSection,
  BannerItem,
  Coupon,
  CustomerDirectoryRecord,
  Order,
  ReturnRequest,
  SupportTicket,
} from '../../types/store';
import { AdminOverviewPanel } from '../admin/AdminOverviewPanel';
import { AdminImageLinkGeneratorPanel } from '../admin/AdminImageLinkGeneratorPanel';
import { AdminProductsInventoryPanel } from '../admin/AdminProductsInventoryPanel';
import { AdminCustomersPanel } from '../admin/AdminCustomersPanel';
import { AdminMarketingCmsPanel } from '../admin/AdminMarketingCmsPanel';
import { AdminReportsShippingPanel } from '../admin/AdminReportsShippingPanel';
import { AdminSeoSitemapPanel } from '../admin/AdminSeoSitemapPanel';
import { AdminSocialVideosPanel } from '../admin/AdminSocialVideosPanel';
import { AdminStockUpdatePanel } from '../admin/AdminStockUpdatePanel';
import { AdminSupportSettingsPanel } from '../admin/AdminSupportSettingsPanel';
import { AdminZohoBillingPanel } from '../admin/AdminZohoBillingPanel';
import { BrandLogo } from '../ui/BrandLogo';
import { AdminOrdersPanel } from './AdminOrdersPanel';
import { AdminLoginView } from './AdminLoginView';

interface NavGroup {
  group: string;
  items: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    group: 'Overview',
    items: [{ id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard }],
  },
  {
    group: 'Catalog & Stock',
    items: [
      { id: 'products', label: 'Products & Bulk Import', icon: Package },
      { id: 'mediaLinks', label: 'Image Link Generator', icon: Link2 },
      { id: 'inventory', label: 'Inventory & Ledger', icon: Boxes },
      { id: 'stockUpdate', label: 'Stock Update Page', icon: Lock },
    ],
  },
  {
    group: 'Fulfillment & Patrons',
    items: [
      { id: 'orders', label: 'Orders & Returns', icon: ShoppingBag },
      { id: 'shipping', label: 'Shipping & Packing Slips', icon: Truck },
      { id: 'customers', label: 'Customer Directory', icon: Users },
    ],
  },
  {
    group: 'Growth & Storefront',
    items: [
      { id: 'coupons', label: 'Coupons & Campaigns', icon: Tag },
      { id: 'banners', label: 'Homepage & Banners CMS', icon: ImageIcon },
      { id: 'videos', label: 'Social Video Gallery', icon: Film },
      { id: 'seo', label: 'SEO & XML Sitemaps', icon: Globe },
    ],
  },
  {
    group: 'Finance & Care',
    items: [
      { id: 'reports', label: 'Financial Reports', icon: FileSpreadsheet },
      { id: 'zohoBilling', label: 'Zoho Billing', icon: Receipt },
      { id: 'support', label: 'Support Centre', icon: MessageSquare },
      { id: 'notifications', label: 'Notification Templates', icon: Bell },
    ],
  },
  {
    group: 'Administration',
    items: [
      { id: 'settings', label: 'Website Settings & Backup', icon: Settings },
      { id: 'team', label: 'Admin Team & Roles', icon: ShieldCheck },
      { id: 'logs', label: 'Activity Audit Logs', icon: ClipboardList },
    ],
  },
];

export const AdminDashboardView: React.FC<{ initialSection?: AdminSection }> = ({
  initialSection = 'overview',
}) => {
  const {
    authReady,
    userProfile,
    products,
    inventoryVariants,
    storeSettings,
    signOutUser,
    navigateToHome,
  } = useStore();

  const [activeSection, setActiveSection] = useState<AdminSection>(initialSection);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [quickCreateProductSignal, setQuickCreateProductSignal] = useState(0);
  const [pendingProductImageUrl, setPendingProductImageUrl] = useState<string | null>(null);
  const handleConsumeInitialImage = useCallback(() => {
    setPendingProductImageUrl(null);
    setQuickCreateProductSignal(0);
  }, []);

  // Live Admin Streams
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [customers, setCustomers] = useState<CustomerDirectoryRecord[]>([]);

  // Header Global Search & Alerts Popover
  const [globalSearch, setGlobalSearch] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (!userProfile.isSignedIn || !userProfile.isAdmin) return undefined;
    const u1 = firestoreService.subscribeAllOrdersAdmin(setOrders);
    const u2 = firestoreService.subscribeAllReturnsAdmin(setReturnsList);
    const u3 = adminService.subscribeAllCouponsAdmin(setCoupons);
    const u4 = adminService.subscribeAllBannersAdmin(setBanners);
    const u5 = adminService.subscribeAllSupportTicketsAdmin(setTickets);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [userProfile.isSignedIn, userProfile.isAdmin]);

  useEffect(() => {
    if (!userProfile.isSignedIn || !userProfile.isAdmin) return undefined;
    return adminService.subscribeCustomersDirectory(orders, setCustomers);
  }, [userProfile.isSignedIn, userProfile.isAdmin, orders]);

  // Enforce RBAC permission fallback
  const effectiveSection = useMemo<AdminSection>(() => {
    if (canAccessAdminSection(userProfile.adminRole, activeSection)) return activeSection;
    return 'overview';
  }, [userProfile.adminRole, activeSection]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stockQuantity <= 10).length,
    [products]
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.orderStatus === 'Order Placed' || o.orderStatus === 'Processing').length,
    [orders]
  );
  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
    [tickets]
  );
  const totalAlertsCount = lowStockCount + pendingOrdersCount + openTicketsCount;

  const quickSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return null;
    return {
      orders: orders
        .filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)
        )
        .slice(0, 4),
      products: products
        .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        .slice(0, 4),
      customers: customers
        .filter(
          (c) =>
            c.displayName.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q)
        )
        .slice(0, 4),
      tickets: tickets
        .filter(
          (t) =>
            t.ticketNumber.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [globalSearch, orders, products, customers, tickets]);

  // Auth / RBAC Gate: render AdminLoginView cleanly
  if (!authReady || !userProfile.isSignedIn || !userProfile.isAdmin) {
    return <AdminLoginView />;
  }

  const activeNavLabel =
    ADMIN_NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === effectiveSection)?.label ||
    'Dashboard Overview';

  const handleNavigateSection = (section: AdminSection) => {
    if (!canAccessAdminSection(userProfile.adminRole, section)) return;
    setActiveSection(section);
    setMobileNavOpen(false);
    setAlertsOpen(false);
    setGlobalSearch('');
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#1F1718] text-[#FAF7F2]">
      <div className="px-5 py-5 border-b border-[#FAF7F2]/10 flex items-center justify-between">
        <div>
          <BrandLogo
            brandName={storeSettings.brandName}
            lang="en"
            theme="dark"
            size="sm"
            logoUrl={storeSettings.logoUrl}
          />
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#C8A464] mt-1">
            Admin Command
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5 text-xs">
        {ADMIN_NAV_GROUPS.map((group) => {
          const allowedItems = group.items.filter((item) =>
            canAccessAdminSection(userProfile.adminRole, item.id)
          );
          if (allowedItems.length === 0) return null;
          return (
            <div key={group.group} className="space-y-1">
              <p className="px-3 text-[10px] uppercase tracking-[0.16em] text-[#C8A464]/80 font-semibold">
                {group.group}
              </p>
              {allowedItems.map((item) => {
                const Icon = item.icon;
                const active = effectiveSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigateSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg font-medium transition-colors ${
                      active
                        ? 'bg-[#5A1424] text-[#FAF7F2] shadow-xs'
                        : 'text-[#FAF7F2]/75 hover:bg-white/5 hover:text-[#FAF7F2]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0 text-[#C8A464]" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'stockUpdate' && storeSettings.stockUpdateMode && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1F1718] text-[10px] font-bold">
                        ON
                      </span>
                    )}
                    {item.id === 'zohoBilling' && storeSettings.zohoBillingEnabled && (
                      <span className="px-1.5 py-0.5 rounded bg-[#1F5132] text-[#FAF7F2] text-[10px] font-bold">
                        ON
                      </span>
                    )}
                    {item.id === 'orders' && pendingOrdersCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#C8A464] text-[#1F1718] text-[10px] font-bold tabular-nums">
                        {pendingOrdersCount}
                      </span>
                    )}
                    {item.id === 'support' && openTicketsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-[#E3B4B8] text-[#1F1718] text-[10px] font-bold tabular-nums">
                        {openTicketsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#FAF7F2]/10 space-y-2 text-xs">
        <button
          type="button"
          onClick={navigateToHome}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#C8A464]/40 text-[#C8A464] hover:bg-[#C8A464]/10 font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>View Live Storefront</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            await signOutUser();
            navigateToHome();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-[#8B1E2B]/40 text-[#FAF7F2]/85 font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] text-[#1F1718]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-over Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 bg-[#1F1718]/60"
          />
          <div className="relative z-10 w-72 h-full">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5DACB] px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden w-11 h-11 inline-flex items-center justify-center rounded-lg border border-[#E5DACB] text-[#5A1424] shrink-0 active:scale-95 transition-transform"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-2xl font-semibold text-[#1F1718] leading-tight truncate">
                {activeNavLabel}
              </h1>
              <p className="text-[11px] text-[#6B5D5F] truncate">
                {userProfile.adminRole || 'Admin'} · {userProfile.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {storeSettings.stockUpdateMode && (
              <button
                type="button"
                onClick={() => handleNavigateSection('stockUpdate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8B1E2B] hover:bg-[#6E1621] text-white text-xs font-bold transition-colors"
                title="Stock Update Page is ON — Public website modifications are locked"
              >
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Stock Update ON · Web Locked</span>
                <span className="sm:hidden">Web Locked</span>
              </button>
            )}

            {/* Global Quick Jump Search */}
            <div className="relative hidden md:block w-72">
              <Search className="w-3.5 h-3.5 text-[#6B5D5F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Jump to order, SKU, patron, ticket..."
                className="w-full min-h-[36px] pl-8 pr-3 bg-[#FAF7F2] border border-[#E5DACB] rounded-lg text-xs"
              />
              {quickSearchResults && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#C8A464]/50 rounded-xl shadow-xl p-3 space-y-2 text-xs z-40">
                  {quickSearchResults.orders.length === 0 &&
                  quickSearchResults.products.length === 0 &&
                  quickSearchResults.customers.length === 0 &&
                  quickSearchResults.tickets.length === 0 ? (
                    <p className="text-[#6B5D5F] text-center py-2">No matching records found.</p>
                  ) : (
                    <>
                      {quickSearchResults.orders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => handleNavigateSection('orders')}
                          className="w-full text-left px-2 py-1.5 rounded hover:bg-[#FAF7F2] flex justify-between"
                        >
                          <span className="font-semibold text-[#5A1424]">Order {o.orderNumber}</span>
                          <span className="text-[#6B5D5F]">{o.customerName}</span>
                        </button>
                      ))}
                      {quickSearchResults.products.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleNavigateSection('products')}
                          className="w-full text-left px-2 py-1.5 rounded hover:bg-[#FAF7F2] flex justify-between"
                        >
                          <span className="font-semibold text-[#1F1718]">{p.name}</span>
                          <span className="text-[#6B5D5F]">{p.sku}</span>
                        </button>
                      ))}
                      {quickSearchResults.customers.map((c) => (
                        <button
                          key={c.uid}
                          type="button"
                          onClick={() => handleNavigateSection('customers')}
                          className="w-full text-left px-2 py-1.5 rounded hover:bg-[#FAF7F2] flex justify-between"
                        >
                          <span className="font-semibold text-[#1F1718]">{c.displayName}</span>
                          <span className="text-[#6B5D5F]">{c.email}</span>
                        </button>
                      ))}
                      {quickSearchResults.tickets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleNavigateSection('support')}
                          className="w-full text-left px-2 py-1.5 rounded hover:bg-[#FAF7F2] flex justify-between"
                        >
                          <span className="font-semibold text-[#5A1424]">{t.ticketNumber}</span>
                          <span className="text-[#6B5D5F] truncate max-w-[140px]">{t.subject}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label="Operational notifications"
                className="relative p-2 rounded-lg border border-[#E5DACB] hover:border-[#5A1424] bg-[#FAF7F2]"
              >
                <Bell className="w-4 h-4 text-[#5A1424]" />
                {totalAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#8B1E2B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {totalAlertsCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#C8A464]/50 rounded-xl shadow-xl p-4 space-y-3 text-xs z-40">
                  <p className="font-semibold text-[#5A1424] flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Atelier Attention Queue</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigateSection('inventory')}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE2] flex justify-between"
                  >
                    <span>Low / Out-of-Stock Products</span>
                    <strong className="text-[#8B1E2B] tabular-nums">{lowStockCount}</strong>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigateSection('orders')}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE2] flex justify-between"
                  >
                    <span>Pending / Processing Orders</span>
                    <strong className="text-[#8B5E1A] tabular-nums">{pendingOrdersCount}</strong>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigateSection('support')}
                    className="w-full text-left p-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE2] flex justify-between"
                  >
                    <span>Open Support Tickets</span>
                    <strong className="text-[#5A1424] tabular-nums">{openTicketsCount}</strong>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Section Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {effectiveSection === 'overview' && (
            <AdminOverviewPanel
              orders={orders}
              products={products}
              variants={inventoryVariants}
              customers={customers}
              tickets={tickets}
              onNavigateSection={handleNavigateSection}
              onQuickAddProduct={() => {
                if (canAccessAdminSection(userProfile.adminRole, 'products')) {
                  setActiveSection('products');
                  setQuickCreateProductSignal((n) => n + 1);
                }
              }}
            />
          )}

          {effectiveSection === 'products' && (
            <AdminProductsInventoryPanel
              mode="products"
              openCreateSignal={quickCreateProductSignal}
              initialImageUrl={pendingProductImageUrl}
              onConsumeInitialImage={handleConsumeInitialImage}
            />
          )}

          {effectiveSection === 'mediaLinks' && (
            <AdminImageLinkGeneratorPanel
              onUseInNewProduct={(imageUrl) => {
                if (!canAccessAdminSection(userProfile.adminRole, 'products')) return;
                setPendingProductImageUrl(imageUrl);
                setActiveSection('products');
                setQuickCreateProductSignal((n) => n + 1);
              }}
            />
          )}

          {effectiveSection === 'inventory' && (
            <AdminProductsInventoryPanel mode="inventory" />
          )}

          {effectiveSection === 'stockUpdate' && <AdminStockUpdatePanel />}

          {effectiveSection === 'orders' && (
            <AdminOrdersPanel mode="orders" orders={orders} returnsList={returnsList} />
          )}

          {effectiveSection === 'customers' && (
            <AdminCustomersPanel customers={customers} orders={orders} tickets={tickets} />
          )}

          {effectiveSection === 'coupons' && (
            <AdminMarketingCmsPanel mode="coupons" coupons={coupons} banners={banners} />
          )}

          {effectiveSection === 'banners' && (
            <AdminMarketingCmsPanel mode="banners" coupons={coupons} banners={banners} />
          )}

          {effectiveSection === 'videos' && <AdminSocialVideosPanel />}

          {effectiveSection === 'seo' && <AdminSeoSitemapPanel />}

          {effectiveSection === 'reports' && (
            <AdminReportsShippingPanel
              mode="reports"
              orders={orders}
              products={products}
              returnsList={returnsList}
            />
          )}

          {effectiveSection === 'zohoBilling' && <AdminZohoBillingPanel orders={orders} />}

          {effectiveSection === 'shipping' && (
            <AdminReportsShippingPanel
              mode="shipping"
              orders={orders}
              products={products}
              returnsList={returnsList}
            />
          )}

          {(effectiveSection === 'support' ||
            effectiveSection === 'notifications' ||
            effectiveSection === 'settings' ||
            effectiveSection === 'team' ||
            effectiveSection === 'logs') && (
            <AdminSupportSettingsPanel
              mode={effectiveSection}
              tickets={tickets}
              orders={orders}
              coupons={coupons}
              banners={banners}
            />
          )}
        </main>
      </div>
    </div>
  );
};
