// Shared by the Template Studio and the Pricing Hub.

// The backend rejects a settings save without these, so fill them for templates
// that have never had settings stored.
export const withSettingDefaults = (settings) => {
  const s = settings || {};
  return { ...s, maxImages: s.maxImages ?? 6, maxSlides: s.maxSlides ?? 6, durations: s.durations?.length ? s.durations : [10, 20, 30] };
};

// Same rule as backend/billing/pricing.py: per-duration price, else default.
export const creditCost = (settings, seconds) => {
  const pricing = settings?.pricing || {};
  const own = pricing.byDuration?.[String(seconds)];
  return Number(own ?? pricing.default ?? 0);
};

export const totalCredits = (pack) => Number(pack.credits || 0) + Number(pack.bonusCredits || 0);

// The pack used to turn credits into money: "popular" if it is on sale,
// otherwise the first active pack.
export const ratePack = (packs) => {
  const active = (packs || []).filter((p) => p.isActive && totalCredits(p) > 0).sort((a, b) => a.sortOrder - b.sortOrder);
  return active.find((p) => p.id === "popular") || active[0] || null;
};

// Pack prices are stored in paise / cents.
export const moneyFor = (pack, credits) => {
  if (!pack || !credits) return "";
  const parts = [];
  if (pack.prices?.INR) parts.push(`₹${Math.round((pack.prices.INR / 100 / totalCredits(pack)) * credits).toLocaleString("en-IN")}`);
  if (pack.prices?.USD) parts.push(`$${((pack.prices.USD / 100 / totalCredits(pack)) * credits).toFixed(2)}`);
  return parts.join(" · ");
};
