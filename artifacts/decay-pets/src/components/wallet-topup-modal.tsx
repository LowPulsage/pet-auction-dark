import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CreditCard,
  X,
  CheckCircle2,
  Loader2,
  ChevronRight,
  Copy,
  DollarSign,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";
import { useWallet } from "@/hooks/use-wallet";
import { useLocale } from "@/context/locale-context";

const TEST_CARDS = [
  { number: "4111 1111 1111 1111", brand: "Visa",       cvv: "123",  expiry: "12/25" },
  { number: "5555 5555 5555 4444", brand: "Mastercard", cvv: "123",  expiry: "12/25" },
  { number: "3782 822463 10005",   brand: "Amex",       cvv: "1234", expiry: "12/25" },
  { number: "6011 1111 1111 1117", brand: "Discover",   cvv: "123",  expiry: "12/25" },
];

const AMOUNTS = [10, 25, 50, 100, 250, 500];

function formatCardInput(value: string) {
  return value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})/g, "$1 ").trim();
}
function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length >= 3) return digits.slice(0, 2) + "/" + digits.slice(2);
  return digits;
}
function formatCvv(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

interface Props {
  open: boolean;
  onClose: () => void;
  currentBalance: number;
}

export function WalletTopUpModal({ open, onClose, currentBalance }: Props) {
  const { topUp, loading } = useWallet();
  const { t } = useLocale();
  const [amount, setAmount]           = useState<number>(50);
  const [customAmount, setCustomAmount] = useState("");
  const [cardNumber, setCardNumber]   = useState("");
  const [cardExpiry, setCardExpiry]   = useState("");
  const [cardCvv, setCardCvv]         = useState("");
  const [error, setError]             = useState<string | null>(null);
  const [result, setResult]           = useState<{ cardBrand: string; cardLast4: string; newBalance: number } | null>(null);
  const [copiedCard, setCopiedCard]   = useState<string | null>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  const finalAmount = customAmount ? Number(customAmount) : amount;

  function copyCard(num: string, e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard.writeText(num.replace(/\s/g, ""));
    setCopiedCard(num);
    setTimeout(() => setCopiedCard(null), 2000);
  }

  function fillCard(card: typeof TEST_CARDS[0]) {
    setCardNumber(card.number);
    setCardExpiry(card.expiry);
    setCardCvv(card.cvv);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!finalAmount || finalAmount < 1) {
      setError(t.wallet.invalidAmount);
      return;
    }
    try {
      const res = await topUp({
        cardNumber: cardNumber.replace(/\s/g, ""),
        cardExpiry,
        cardCvv,
        amount: finalAmount,
      });
      setResult({ cardBrand: res.cardBrand, cardLast4: res.cardLast4, newBalance: res.newBalance });
    } catch (e) {
      setError(e instanceof Error ? e.message : t.wallet.paymentFailed);
    }
  }

  function handleClose() {
    setResult(null);
    setError(null);
    setCardNumber("");
    setCardExpiry("");
    setCardCvv("");
    setAmount(50);
    setCustomAmount("");
    onClose();
  }

  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === backdropRef.current) handleClose();
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") handleClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={backdropRef}
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={handleBackdropClick}
        >
          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-lg bg-card border border-border/80 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border/60 shrink-0">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                <h2 className="text-base font-display font-bold text-foreground">{t.wallet.title}</h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1">
              {result ? (
                /* ── Success state ── */
                <div className="p-8 text-center space-y-4">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 15 }}
                    className="flex justify-center"
                  >
                    <CheckCircle2 className="w-16 h-16 text-primary drop-shadow-[0_0_20px_rgba(34,197,94,0.5)]" />
                  </motion.div>
                  <h3 className="text-xl font-display font-black text-foreground">{t.wallet.paymentSuccess}</h3>
                  <p className="text-muted-foreground text-sm font-mono">
                    {result.cardBrand} •••• {result.cardLast4}
                  </p>
                  <div className="bg-primary/10 border border-primary/30 rounded-xl p-4">
                    <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-1">{t.wallet.added}</p>
                    <p className="text-3xl font-black font-mono text-primary">+{formatCurrency(finalAmount)}</p>
                    <p className="text-xs text-muted-foreground mt-2 font-mono">
                      {t.wallet.newBalance}{" "}
                      <span className="text-foreground font-bold">{formatCurrency(result.newBalance)}</span>
                    </p>
                  </div>
                  <Button onClick={handleClose} className="w-full font-mono uppercase tracking-widest text-xs">
                    {t.wallet.done}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                  {/* Current balance */}
                  <div className="flex items-center justify-between bg-muted/40 rounded-lg px-4 py-3">
                    <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">{t.wallet.currentBalance}</span>
                    <span className="font-mono font-bold text-primary text-sm">{formatCurrency(currentBalance)}</span>
                  </div>

                  {/* Amount picker */}
                  <div>
                    <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-2">{t.wallet.amountToAdd}</p>
                    <div className="grid grid-cols-3 gap-2 mb-2">
                      {AMOUNTS.map(a => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => { setAmount(a); setCustomAmount(""); }}
                          className={cn(
                            "py-2 rounded-lg text-sm font-mono font-bold border transition-all",
                            amount === a && !customAmount
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          ${a}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={customAmount}
                        onChange={e => { setCustomAmount(e.target.value); setAmount(0); }}
                        placeholder={t.wallet.customAmount}
                        className="w-full pl-8 pr-4 py-2 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Test cards — fixed: no nested buttons */}
                  <div>
                    <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      {t.wallet.testCards}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {TEST_CARDS.map(card => (
                        <div
                          key={card.number}
                          role="button"
                          tabIndex={0}
                          onClick={() => fillCard(card)}
                          onKeyDown={e => e.key === "Enter" && fillCard(card)}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border/40 bg-background/50 hover:border-primary/40 hover:bg-primary/5 transition-all group cursor-pointer select-none"
                        >
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">{card.brand}</p>
                            <p className="text-xs font-mono text-foreground truncate">{card.number}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={e => copyCard(card.number, e)}
                              onKeyDown={e => { if (e.key === "Enter") { e.stopPropagation(); copyCard(card.number, e as any); } }}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-primary cursor-pointer"
                            >
                              {copiedCard === card.number
                                ? <CheckCircle2 className="w-3 h-3 text-primary" />
                                : <Copy className="w-3 h-3 text-muted-foreground" />
                              }
                            </span>
                            <ChevronRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card form */}
                  <div className="space-y-2">
                    <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">{t.wallet.cardDetails}</p>
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      placeholder={t.wallet.cardNumber}
                      value={cardNumber}
                      onChange={e => setCardNumber(formatCardInput(e.target.value))}
                      className="w-full px-4 py-2.5 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 transition-colors tracking-widest"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        placeholder="MM/YY"
                        value={cardExpiry}
                        onChange={e => setCardExpiry(formatExpiry(e.target.value))}
                        className="px-4 py-2.5 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 transition-colors"
                      />
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        placeholder="CVV"
                        value={cardCvv}
                        onChange={e => setCardCvv(formatCvv(e.target.value))}
                        className="px-4 py-2.5 bg-background border border-border/60 rounded-lg text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Error */}
                  <AnimatePresence>
                    {error && (
                      <motion.p
                        key="error"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="text-destructive text-xs font-mono bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2"
                      >
                        {error}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  {/* Submit */}
                  <Button
                    type="submit"
                    disabled={loading || !finalAmount || finalAmount < 1}
                    className="w-full font-mono uppercase tracking-widest text-xs gap-2"
                  >
                    {loading ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t.wallet.processing}</>
                    ) : (
                      <><CreditCard className="w-3.5 h-3.5" /> {t.wallet.addToWallet} {finalAmount ? formatCurrency(finalAmount) : ""}</>
                    )}
                  </Button>

                  <p className="text-center text-[10px] text-muted-foreground/60 font-mono">
                    {t.wallet.sandboxNote}
                  </p>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
