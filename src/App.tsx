import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  Package,
  BarChart3,
  LogOut,
  Moon,
  Sun,
  Wrench,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { repairRepository } from './services/repairRepository';
import {
  PrintDocumentType,
  PublicUser,
  ROLE_LABELS,
  RepairTicket,
  SafeTicketPart,
} from './types/repair';
import { EntryPortal } from './components/EntryPortal';
import { DashboardSummary } from './components/DashboardSummary';
import { NewIntakeView } from './components/NewIntakeView';
import { TicketsBoardView } from './components/TicketsBoardView';
import { SparePartsView } from './components/SparePartsView';
import { AdminView } from './components/AdminView';
import { TicketDetailModal } from './components/TicketDetailModal';
import { ThermalPrintModal } from './components/ThermalPrintModal';
import { ToastContainer, ToastMessage } from './components/Toast';

type AppTab = 'dashboard' | 'intake' | 'tickets' | 'inventory' | 'admin';

function parseTrackCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get('track');
  if (queryCode) return queryCode.trim().toUpperCase();

  const hash = window.location.hash || '';
  const match = hash.match(/#\/track\/([^/?#]+)/i);
  if (match && match[1]) return decodeURIComponent(match[1]).trim().toUpperCase();

  return '';
}

function getDefaultTabForRole(role: PublicUser['role']): AppTab {
  if (role === 'technician') return 'tickets';
  return 'dashboard';
}

export default function App() {
  // Synchronous hydration before first render so data NEVER vanishes on refresh
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    repairRepository.init();
    return repairRepository.getTheme();
  });

  const [initialTrackCode] = useState<string>(() => parseTrackCodeFromUrl());

  const [currentUser, setCurrentUser] = useState<PublicUser | null>(() => {
    repairRepository.init();
    // If opened directly from a QR tracking link, show the public tracker immediately
    if (parseTrackCodeFromUrl()) return null;
    return repairRepository.getSavedSessionUser();
  });

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const saved = parseTrackCodeFromUrl()
      ? null
      : repairRepository.getSavedSessionUser();
    return saved ? getDefaultTabForRole(saved.role) : 'dashboard';
  });

  const [revision, setRevision] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global modals
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const [printRequest, setPrintRequest] = useState<{
    ticket: RepairTicket;
    parts: SafeTicketPart[];
    docType: PrintDocumentType;
  } | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    repairRepository.setTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const refreshData = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  // Read live snapshot from repository
  const snapshot = useMemo(() => {
    void revision;
    const settings = repairRepository.getShopSettings();
    if (!currentUser) {
      return { settings, tickets: [], parts: [], technicians: [] };
    }
    try {
      const tickets = repairRepository.listTickets(currentUser);
      const parts = repairRepository.listSpareParts(currentUser);
      const technicians = repairRepository.listTechnicians(currentUser);
      return { settings, tickets, parts, technicians };
    } catch {
      return { settings, tickets: [], parts: [], technicians: [] };
    }
  }, [currentUser, revision]);

  // Role-gated navigation items (hide unauthorized tabs completely)
  const navItems = useMemo(() => {
    if (!currentUser) return [];
    const items: Array<{
      id: AppTab;
      label: string;
      icon: typeof LayoutDashboard;
    }> = [];

    if (currentUser.role === 'admin' || currentUser.role === 'reception') {
      items.push({
        id: 'dashboard',
        label: 'الرئيسية',
        icon: LayoutDashboard,
      });
      items.push({
        id: 'intake',
        label: 'استلام جهاز',
        icon: PlusCircle,
      });
    }

    items.push({
      id: 'tickets',
      label: currentUser.role === 'technician' ? 'أجهزتي' : 'التذاكر',
      icon: ClipboardList,
    });

    items.push({
      id: 'inventory',
      label: 'قطع الغيار',
      icon: Package,
    });

    if (currentUser.role === 'admin') {
      items.push({
        id: 'admin',
        label: 'التقارير والإدارة',
        icon: BarChart3,
      });
    }

    return items;
  }, [currentUser]);

  // Guard activeTab if role changes or unauthorized
  const effectiveTab: AppTab = useMemo(() => {
    if (!currentUser) return 'dashboard';
    const allowed = navItems.some((item) => item.id === activeTab);
    return allowed ? activeTab : getDefaultTabForRole(currentUser.role);
  }, [activeTab, navItems, currentUser]);

  const handleLoginSuccess = (user: PublicUser) => {
    setCurrentUser(user);
    setActiveTab(getDefaultTabForRole(user.role));
    setMobileMenuOpen(false);
    // Clear ?track= param when staff logs in
    if (window.location.search.includes('track=')) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('track');
      window.history.replaceState({}, '', cleanUrl.toString());
    }
    refreshData();
  };

  const handleLogout = () => {
    repairRepository.saveSessionUser(null);
    setCurrentUser(null);
    setOpenTicketId(null);
    setPrintRequest(null);
    setMobileMenuOpen(false);
  };

  const handleOpenPrint = (ticket: RepairTicket, docType: PrintDocumentType) => {
    if (!currentUser) return;
    try {
      const parts = repairRepository.getTicketParts(currentUser, ticket.id);
      setPrintRequest({ ticket, parts, docType });
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'تعذر فتح معاينة الطباعة.'
      );
    }
  };

  const handleNavigate = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // Show dual-entry portal (Public Tracking + Staff PIN Login) when not logged in
  if (!currentUser) {
    return (
      <>
        <EntryPortal
          initialTrackCode={initialTrackCode}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLoginSuccess={handleLoginSuccess}
          onNotify={notify}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:right-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          <Wrench className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
            {snapshot.settings.shop_name}
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-3 py-2">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {currentUser.full_name}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {ROLE_LABELS[currentUser.role]}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="py-2 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span>{theme === 'dark' ? 'فاتح' : 'داكن'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="py-2 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg text-xs text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>صفحة تتبع العميل</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="no-print flex-1 flex flex-col lg:pr-64 min-w-0">
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -mr-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {snapshot.settings.shop_name}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              aria-label="تبديل المظهر"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 cursor-pointer"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 flex">
            <div className="w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full p-4 flex flex-col border-l border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  <span className="font-bold text-sm truncate">
                    {snapshot.settings.shop_name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 py-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = effectiveTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold cursor-pointer ${
                        active
                          ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="px-2">
                  <div className="text-sm font-bold">{currentUser.full_name}</div>
                  <div className="text-xs text-slate-500">
                    {ROLE_LABELS[currentUser.role]}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full py-2.5 px-3 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج / صفحة التتبع</span>
                </button>
              </div>
            </div>
            <div
              className="flex-1"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {effectiveTab === 'dashboard' &&
            (currentUser.role === 'admin' ||
              currentUser.role === 'reception') && (
              <DashboardSummary
                currentUser={currentUser}
                tickets={snapshot.tickets}
                settings={snapshot.settings}
                onGoNewIntake={() => handleNavigate('intake')}
                onGoTickets={() => handleNavigate('tickets')}
                onOpenTicket={(id) => setOpenTicketId(id)}
                onGoAdmin={
                  currentUser.role === 'admin'
                    ? () => handleNavigate('admin')
                    : undefined
                }
              />
            )}

          {effectiveTab === 'intake' &&
            (currentUser.role === 'admin' ||
              currentUser.role === 'reception') && (
              <NewIntakeView
                currentUser={currentUser}
                technicians={snapshot.technicians}
                settings={snapshot.settings}
                onTicketCreated={() => refreshData()}
                onOpenPrint={handleOpenPrint}
                onOpenTicket={(id) => setOpenTicketId(id)}
                onNotify={notify}
              />
            )}

          {effectiveTab === 'tickets' && (
            <TicketsBoardView
              currentUser={currentUser}
              tickets={snapshot.tickets}
              technicians={snapshot.technicians}
              settings={snapshot.settings}
              onRefresh={refreshData}
              onOpenTicket={(id) => setOpenTicketId(id)}
              onOpenPrint={handleOpenPrint}
              onGoNewIntake={
                currentUser.role !== 'technician'
                  ? () => handleNavigate('intake')
                  : undefined
              }
              onNotify={notify}
            />
          )}

          {effectiveTab === 'inventory' && (
            <SparePartsView
              currentUser={currentUser}
              parts={snapshot.parts}
              onRefresh={refreshData}
              onNotify={notify}
            />
          )}

          {effectiveTab === 'admin' && currentUser.role === 'admin' && (
            <AdminView
              currentUser={currentUser}
              settings={snapshot.settings}
              onRefresh={refreshData}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Global Ticket Details Modal */}
      {openTicketId && (
        <div className="no-print">
          <TicketDetailModal
            ticketId={openTicketId}
            currentUser={currentUser}
            technicians={snapshot.technicians}
            settings={snapshot.settings}
            onClose={() => setOpenTicketId(null)}
            onRefresh={refreshData}
            onOpenPrint={handleOpenPrint}
            onNotify={notify}
          />
        </div>
      )}

      {/* Global Thermal Print Preview & Print Portal */}
      {printRequest && (
        <ThermalPrintModal
          ticket={printRequest.ticket}
          parts={printRequest.parts}
          settings={snapshot.settings}
          initialDocType={printRequest.docType}
          onClose={() => setPrintRequest(null)}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
