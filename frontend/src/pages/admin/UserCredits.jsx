import { useEffect, useState } from "react";
import axios from "axios";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { API, useAuth } from "@/App";

const PRESETS = [10, 20, 50, 100];
const REASONS = ["Support goodwill", "Failed video", "Promotion", "Correction"];

const when = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");

// Admin dialog: shows one user's balance and recent credit history, and adds or
// removes credits with a written reason (recorded on the wallet ledger).
export default function UserCreditsDialog({ user, onClose, onBalance }) {
  const { credential } = useAuth();
  const headers = { Authorization: `Bearer ${credential}` };
  const [history, setHistory] = useState(null);
  const [mode, setMode] = useState("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setHistory(null); setAmount(""); setReason(""); setMode("add"); setError("");
    axios.get(`${API}/admin/wallet/${encodeURIComponent(user.id)}/transactions`, { headers })
      .then((r) => setHistory(r.data)).catch(() => setHistory({ balance: user.balance, transactions: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;
  const balance = history?.balance ?? user.balance ?? 0;
  const n = parseInt(amount, 10);
  const valid = Number.isInteger(n) && n > 0 && n <= 10000 && reason.trim().length >= 3 && (mode === "add" || n <= balance);
  const after = Number.isInteger(n) && n > 0 ? balance + (mode === "add" ? n : -n) : balance;

  const submit = async () => {
    setSaving(true); setError("");
    try {
      const { data } = await axios.post(`${API}/admin/wallet/adjust`, { userId: user.id, amount: mode === "add" ? n : -n, reason: reason.trim() }, { headers });
      toast.success(`${mode === "add" ? "Added" : "Removed"} ${n} credits. New balance ${data.balance}.`);
      onBalance(user.id, data.balance);
      onClose();
    } catch (e) {
      setError(e.response?.data?.detail?.toString() || "Could not change the credits. Try again.");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Credits for {user.name || user.email}</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between rounded-2xl bg-[#FFF8E6] px-4 py-3 text-[#7A4B00]">
          <span className="flex items-center gap-2 text-sm"><Gift className="h-4 w-4" aria-hidden="true" /> Current balance</span>
          <span className="text-2xl font-extrabold" data-testid="credits-balance">{balance}</span>
        </div>

        <div className="inline-flex rounded-full border border-[#ECD5E2] bg-white p-1 text-sm font-semibold" role="group" aria-label="Add or remove">
          {[["add", "Add credits"], ["remove", "Remove credits"]].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setMode(id); setError(""); }} aria-pressed={mode === id}
              className={`rounded-full px-4 py-1.5 ${mode === id ? (id === "add" ? "bg-[#32113A] text-white" : "bg-[#C2263B] text-white") : "text-[#6B5A69]"}`}>{label}</button>
          ))}
        </div>

        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#7A6478]" htmlFor="credit-amount">Credits</label>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <input id="credit-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="e.g. 50"
              className="w-28 rounded-xl border border-[#E2C9D8] px-3 py-2 text-sm focus:border-[#C80A76] focus:outline-none" />
            {PRESETS.map((p) => <button key={p} type="button" onClick={() => setAmount(String(p))} className="rounded-full border border-[#ECD5E2] px-3 py-1.5 text-xs font-semibold text-[#5B4559] hover:bg-[#FFF0F7]">{p}</button>)}
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#7A6478]" htmlFor="credit-reason">Reason (kept on the record)</label>
          <input id="credit-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Why are you changing this balance?"
            className="mt-1 w-full rounded-xl border border-[#E2C9D8] px-3 py-2 text-sm focus:border-[#C80A76] focus:outline-none" />
          <div className="mt-2 flex flex-wrap gap-2">
            {REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full bg-[#F8EAF2] px-3 py-1 text-xs font-medium text-[#85155F] hover:bg-[#F3DCEA]">{r}</button>)}
          </div>
        </div>

        {mode === "remove" && n > balance && <p className="text-sm text-[#C2263B]">This user only has {balance} credits.</p>}
        {error && <p className="text-sm text-[#C2263B]" role="alert">{error}</p>}

        <button type="button" disabled={!valid || saving} onClick={submit} data-testid="credits-submit"
          className="w-full rounded-full bg-gradient-to-r from-[#6012A8] via-[#C80A76] to-[#E66B24] px-5 py-3 text-sm font-bold text-white disabled:opacity-40">
          {saving ? "Saving…" : valid ? `${mode === "add" ? "Add" : "Remove"} ${n} credits · balance becomes ${after}` : "Enter an amount and a reason"}
        </button>

        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6478]">Recent activity</div>
          {history === null ? <p className="mt-2 text-sm text-neutral-500">Loading…</p> : !history.transactions.length ? <p className="mt-2 text-sm text-neutral-500">No credit activity yet.</p> : (
            <ul className="mt-2 divide-y divide-[#F3E6EE] text-sm">
              {history.transactions.map((t) => (
                <li key={t.id} className="flex items-start justify-between gap-3 py-2">
                  <span><span className="font-medium capitalize text-[#32113A]">{t.type}</span>{t.note && <span className="text-neutral-500"> · {t.note}</span>}<span className="block text-xs text-neutral-400">{when(t.created_at)}</span></span>
                  <span className={`font-bold ${t.amount >= 0 ? "text-[#12805C]" : "text-[#C2263B]"}`}>{t.amount > 0 ? "+" : ""}{t.amount}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
