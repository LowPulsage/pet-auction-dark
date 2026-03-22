import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import {
  Skull, User, LogOut, Crown, Wallet, Sun, Moon, Trophy,
  Menu, X, Gavel, Swords, PawPrint, ShoppingBag, Bell,
  LayoutDashboard, CheckCheck, Trash2, ChevronDown,
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { WalletTopUpModal } from "@/components/wallet-topup-modal";
import { useTheme } from "@/hooks/use-theme";
import { useLocale } from "@/context/locale-context";
import type { Locale } from "@/lib/i18n";
import { motion, AnimatePresence } from "framer-motion";
import { useNotifications } from "@/hooks/use-notifications";

const LOCALES: { code: Locale; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "ua", label: "UA" },
  { code: "ru", label: "RU" },
];

const NOTIF_TYPE_COLORS: Record<string, string> = {
  outbid: "text-orange-400",
  won: "text-emerald-400",
  sold: "text-sky-400",
  listing_expired: "text-red-400",
  listing_cancelled: "text-muted-foreground",
};

const NOTIF_TYPE_LABELS: Record<string, string> = {
  outbid: "Outbid",
  won: "Won",
  sold: "Sold",
  listing_expired: "Expired",
  listing_cancelled: "Cancelled",
};

export function NavBar() {
  const { user, isAuthenticated, refetch } = useAuth();
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [walletOpen, setWalletOpen] = useState(false);

  // Mobile drawer
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Desktop burger dropdown (user menu)
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Notification bell dropdown
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  const { theme, toggleTheme } = useTheme();
  const { t, locale, setLocale } = useLocale();
  const { notifications, unread, markAllRead, deleteNotification } = useNotifications();

  // Close bell on outside click
  useEffect(() => {
    if (!bellOpen) return;
    const h = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [bellOpen]);

  // Close user menu on outside click
  useEffect(() => {
    if (!userMenuOpen) return;
    const h = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [userMenuOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  const handleLogout = async () => {
    setDrawerOpen(false);
    setUserMenuOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      await refetch();
      setLocation("/login");
    } catch (e) {
      console.error(e);
    }
  };

  const navLinks = [
    { href: "/auctions",     label: t.nav.auctions,     icon: <Gavel      className="w-4 h-4" /> },
    { href: "/achievements", label: t.nav.achievements, icon: <Trophy     className="w-4 h-4" /> },
    { href: "/arena",        label: t.nav.arena,        icon: <Swords     className="w-4 h-4" /> },
    { href: "/shop",         label: t.nav.shop,         icon: <ShoppingBag className="w-4 h-4" /> },
  ];

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 h-16 bg-background/80 backdrop-blur-md border-b border-border/50 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">

          {/* ── Logo ── */}
          <Link href="/" className="flex items-center gap-2 group shrink-0" onClick={() => setDrawerOpen(false)}>
            <Skull className="w-6 h-6 text-primary group-hover:text-primary-foreground transition-colors" />
            <span className="font-display font-bold text-base sm:text-lg tracking-wider whitespace-nowrap">
              HELLBOUND
            </span>
          </Link>

          {/* ── Center nav — visible from md ── */}
          <div className="hidden md:flex items-center gap-0.5 font-mono text-xs flex-1 justify-center">
            {navLinks.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "px-3 py-1.5 uppercase tracking-widest transition-colors rounded-md hover:bg-white/5 whitespace-nowrap",
                  location === href ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </Link>
            ))}
          </div>

          {/* ── Desktop right side — visible from md ── */}
          <div className="hidden md:flex items-center gap-1 shrink-0">
            {/* Language switcher */}
            <div className="flex items-center gap-px border border-border/50 rounded-md overflow-hidden">
              {LOCALES.map(({ code, label }) => (
                <button
                  key={code}
                  onClick={() => setLocale(code)}
                  className={cn(
                    "px-2 py-1 text-[10px] font-mono uppercase tracking-widest transition-all",
                    locale === code
                      ? "bg-primary/20 text-primary font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {!isAuthenticated ? (
              <>
                <Button variant="ghost" asChild size="sm">
                  <Link href="/login" className="uppercase tracking-widest text-xs text-muted-foreground hover:text-foreground">
                    {t.nav.logIn}
                  </Link>
                </Button>
                <Button variant="outline" asChild size="sm" className="uppercase tracking-widest text-xs border-primary/50 text-primary hover:bg-primary/10">
                  <Link href="/register">{t.nav.register}</Link>
                </Button>
              </>
            ) : (
              <>
                {/* Notification bell */}
                <div className="relative" ref={bellRef}>
                  <button
                    onClick={() => setBellOpen((v) => !v)}
                    className="relative w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unread > 0 && (
                      <span className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
                        {unread > 9 ? "9+" : unread}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {bellOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-10 w-80 bg-background border border-border/60 rounded-xl shadow-2xl z-50 overflow-hidden"
                      >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
                          <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Notifications</span>
                          {unread > 0 && (
                            <button
                              onClick={markAllRead}
                              className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <CheckCheck className="w-3 h-3" />
                              Mark all read
                            </button>
                          )}
                        </div>

                        <div className="max-h-80 overflow-y-auto divide-y divide-border/30">
                          {notifications.length === 0 ? (
                            <div className="px-4 py-8 text-center text-xs text-muted-foreground font-mono">
                              No notifications yet
                            </div>
                          ) : (
                            notifications.map((n) => (
                              <div
                                key={n.id}
                                className={cn(
                                  "flex items-start gap-3 px-4 py-3 group hover:bg-white/3 transition-colors",
                                  !n.read && "bg-primary/3"
                                )}
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 mb-0.5">
                                    <span className={cn("text-[10px] font-mono font-bold uppercase", NOTIF_TYPE_COLORS[n.type])}>
                                      {NOTIF_TYPE_LABELS[n.type] ?? n.type}
                                    </span>
                                    {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />}
                                  </div>
                                  <p className="text-xs text-foreground/80 leading-relaxed">{n.message}</p>
                                  <p className="text-[10px] text-muted-foreground/60 mt-1 font-mono">
                                    {new Date(n.createdAt).toLocaleString()}
                                  </p>
                                </div>
                                <button
                                  onClick={() => deleteNotification(n.id)}
                                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive mt-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="border-t border-border/50 px-4 py-2.5">
                          <Link
                            href="/dashboard"
                            onClick={() => setBellOpen(false)}
                            className="flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <LayoutDashboard className="w-3 h-3" />
                            Open Dashboard
                          </Link>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Wallet button */}
                <button
                  onClick={() => setWalletOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-primary/30 bg-primary/8 hover:bg-primary/15 hover:border-primary/50 transition-all text-primary font-mono text-xs font-bold group"
                >
                  <Wallet className="w-3 h-3 group-hover:scale-110 transition-transform" />
                  <span>{formatCurrency(user?.balance ?? 0)}</span>
                </button>

                {/* Desktop burger — user menu */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className={cn(
                      "flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all font-mono text-xs",
                      userMenuOpen
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-border/50 text-muted-foreground hover:text-foreground hover:bg-white/5 hover:border-border"
                    )}
                    aria-label="User menu"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-[80px] truncate">{user?.name ?? user?.username}</span>
                    <motion.div animate={{ rotate: userMenuOpen ? 180 : 0 }} transition={{ duration: 0.18 }}>
                      <ChevronDown className="w-3 h-3" />
                    </motion.div>
                  </button>

                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-10 w-52 bg-background border border-border/60 rounded-xl shadow-2xl z-50 overflow-hidden py-1.5"
                      >
                        {/* Username header */}
                        <div className="px-4 py-2 border-b border-border/40 mb-1">
                          <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">Signed in as</p>
                          <p className="text-xs font-mono font-bold text-foreground truncate">{user?.username}</p>
                        </div>

                        <DropdownLink href="/my-pets" icon={<PawPrint className="w-3.5 h-3.5" />} label={t.nav.myPets} onClick={() => setUserMenuOpen(false)} />
                        <DropdownLink
                          href="/dashboard"
                          icon={<LayoutDashboard className="w-3.5 h-3.5" />}
                          label={t.nav.dashboard}
                          onClick={() => setUserMenuOpen(false)}
                          badge={unread > 0 ? (unread > 9 ? "9+" : String(unread)) : undefined}
                        />
                        <DropdownLink href="/profile" icon={<User className="w-3.5 h-3.5" />} label={t.nav.profile} onClick={() => setUserMenuOpen(false)} />

                        {user?.isAdmin && (
                          <DropdownLink
                            href="/admin"
                            icon={<Crown className="w-3.5 h-3.5" />}
                            label={t.nav.admin}
                            onClick={() => setUserMenuOpen(false)}
                            accent="text-yellow-400 hover:bg-yellow-400/10 hover:text-yellow-300"
                          />
                        )}

                        <div className="h-px bg-border/40 mx-3 my-1" />

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-mono text-muted-foreground hover:text-destructive hover:bg-destructive/8 transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          {t.nav.logOut}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            )}
          </div>

          {/* ── Mobile right side — visible below md ── */}
          <div className="flex md:hidden items-center gap-1">
            <button
              onClick={toggleTheme}
              className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isAuthenticated && (
              <Link
                href="/dashboard"
                className="relative w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
              >
                <Bell className="w-4 h-4" />
                {unread > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            )}

            <button
              onClick={() => setDrawerOpen((v) => !v)}
              className="w-9 h-9 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
              aria-label="Toggle menu"
            >
              {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </nav>

      {/* ── Mobile drawer ── */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setDrawerOpen(false)}
            />

            <motion.div
              key="drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 w-72 bg-background border-l border-border/60 z-50 md:hidden flex flex-col shadow-2xl"
            >
              {/* Drawer header */}
              <div className="h-16 flex items-center justify-between px-5 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <Skull className="w-5 h-5 text-primary" />
                  <span className="font-display font-bold text-sm tracking-widest">MENU</span>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-white/10 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-4 px-5 space-y-1">
                {/* Nav links */}
                {navLinks.map(({ href, label, icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest transition-colors",
                      location === href
                        ? "bg-primary/10 text-primary border border-primary/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                    )}
                  >
                    {icon}
                    {label}
                  </Link>
                ))}

                <div className="h-px bg-border/50 my-3" />

                {!isAuthenticated ? (
                  <div className="space-y-2 pt-1">
                    <Link
                      href="/login"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      {t.nav.logIn}
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest border border-primary/40 text-primary hover:bg-primary/10 transition-colors"
                    >
                      <Skull className="w-4 h-4" />
                      {t.nav.register}
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <button
                      onClick={() => { setDrawerOpen(false); setWalletOpen(true); }}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-lg border border-primary/30 bg-primary/8 hover:bg-primary/15 transition-all text-primary font-mono text-xs font-bold"
                    >
                      <Wallet className="w-4 h-4" />
                      <span>{formatCurrency(user?.balance ?? 0)}</span>
                      <span className="ml-auto text-primary/50 text-[10px]">TOP UP</span>
                    </button>

                    <Link
                      href="/my-pets"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                    >
                      <PawPrint className="w-4 h-4" />
                      {t.nav.myPets}
                    </Link>

                    <Link
                      href="/dashboard"
                      onClick={() => setDrawerOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest transition-colors",
                        location === "/dashboard"
                          ? "bg-primary/10 text-primary border border-primary/20"
                          : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                      )}
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      {t.nav.dashboard}
                      {unread > 0 && (
                        <span className="ml-auto bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
                          {unread > 9 ? "9+" : unread}
                        </span>
                      )}
                    </Link>

                    <Link
                      href="/profile"
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
                    >
                      <User className="w-4 h-4" />
                      {user?.name ?? t.nav.profile}
                    </Link>

                    {user?.isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setDrawerOpen(false)}
                        className="flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest text-yellow-400 hover:text-yellow-300 hover:bg-yellow-400/10 transition-colors"
                      >
                        <Crown className="w-4 h-4" />
                        {t.nav.admin}
                      </Link>
                    )}

                    <div className="h-px bg-border/50 my-2" />

                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-lg font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      {t.nav.logOut}
                    </button>
                  </div>
                )}
              </div>

              {/* Language at bottom */}
              <div className="border-t border-border/50 px-5 py-4">
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">Language</p>
                <div className="flex items-center gap-1">
                  {LOCALES.map(({ code, label }) => (
                    <button
                      key={code}
                      onClick={() => setLocale(code)}
                      className={cn(
                        "flex-1 py-2 text-[11px] font-mono uppercase tracking-widest rounded-md transition-all",
                        locale === code
                          ? "bg-primary/20 text-primary font-bold border border-primary/30"
                          : "text-muted-foreground hover:text-foreground hover:bg-white/5 border border-transparent"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Wallet modal */}
      <WalletTopUpModal
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        currentBalance={user?.balance ?? 0}
      />
    </>
  );
}

/* ── Helpers ── */

function DropdownLink({
  href, icon, label, onClick, badge, accent,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  badge?: string;
  accent?: string;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 px-4 py-2 text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors",
        accent
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {badge && (
        <span className="bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
          {badge}
        </span>
      )}
    </Link>
  );
}
