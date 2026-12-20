import { useMemo, useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ChevronDown, Eye, Check } from "lucide-react";
import { useMonthSelection } from "@/hooks/useMonthSelection";
import { usePeriodSelection } from "@/hooks/usePeriodSelection";
import { useLocalization } from "@/hooks/useLocalization";
import { useAccounts } from "@/hooks/useAccounts";
import { useAuth } from "@/hooks/useAuth";
import { useUserPreferences } from "@/hooks/useUserPreferences";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { supabase } from "@/integrations/supabase/client";
import { formatPeriodLabel, periodRangeOf } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { isSavingsType } from "@/lib/accountTypes";
import { useDashboardDefaultTab, resolveDashboardTab, withDashboardTab } from "@/hooks/useDashboardTab";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type PeriodKey = "month" | "week" | "year";

export function BalanceBand() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation("dashboard");
  const { formatMonth, formatCurrency } = useLocalization();
  const { selectedMonth, setSelectedMonth, availableMonths, openingBalance, transactionCount } =
    useMonthSelection();
  const { selectedPeriod, setSelectedPeriod, availablePeriods } = usePeriodSelection();
  const { accounts: allAccounts, getCashAccounts } = useAccounts();
  const { user } = useAuth();
  const { preferences } = useUserPreferences();
  const { convertAmount } = useExchangeRates("EUR");

  const defaultTab = useDashboardDefaultTab();
  const tab = resolveDashboardTab(searchParams.get("tab"), defaultTab) as PeriodKey | "history";

  const cashAccounts = getCashAccounts();
  const savingsAccountIds = useMemo(
    () => new Set(cashAccounts.filter(a => isSavingsType(a.account_type)).map(a => a.id)),
    [cashAccounts],
  );
  const accountCount = cashAccounts.length - savingsAccountIds.size;

  const userCurrency = preferences?.base_currency || "EUR";

  const [collapsed, setCollapsed] = useState(false);
  const bandRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = bandRef.current;
    if (!el) return;
    const scrollParent = el.closest("main") ?? window;

    const onScroll = () => {
      const scrollY = scrollParent === window
        ? window.scrollY
        : (scrollParent as HTMLElement).scrollTop;
      setCollapsed(scrollY > 40);
    };

    scrollParent.addEventListener("scroll", onScroll, { passive: true });
    return () => scrollParent.removeEventListener("scroll", onScroll);
  }, []);

  const periodRange = useMemo(() => {
    if (tab === "month" && selectedMonth) return periodRangeOf(selectedMonth, "month");
    if (tab === "week" && selectedPeriod.week) return periodRangeOf(selectedPeriod.week, "week");
    if (tab === "year" && selectedPeriod.year) return periodRangeOf(selectedPeriod.year, "year");
    return null;
  }, [tab, selectedMonth, selectedPeriod.week, selectedPeriod.year]);

  const hiddenAccountIds = useMemo(
    () => new Set(allAccounts.filter((a) => a.hidden_from_dashboard).map((a) => a.id)),
    [allAccounts],
  );
  const savingsKey = useMemo(
    () => [...savingsAccountIds, ...[...hiddenAccountIds].map((id) => `hidden:${id}`)].sort().join(","),
    [savingsAccountIds, hiddenAccountIds],
  );

  const { data: totalBalance } = useQuery({
    queryKey: ["band-total-balance", user?.id, periodRange?.start, periodRange?.end, savingsKey],
    queryFn: async () => {
      if (!user?.id || !periodRange) return null;
      const { data, error } = await supabase.rpc("get_account_period_summary", {
        p_user_id: user.id,
        p_start: periodRange.start,
        p_end: periodRange.end,
      });
      if (error) throw error;
      const sum = (data ?? []).reduce(
        (acc: number, r: { account_id: string; currency: string; latest_balance: number }) => {
          if (savingsAccountIds.has(r.account_id) || hiddenAccountIds.has(r.account_id)) return acc;
          const currency = r.currency || "EUR";
          return acc + convertAmount(Number(r.latest_balance), currency, userCurrency);
        },
        0,
      );
      return sum;
    },
    enabled: !!user?.id && !!periodRange,
  });

  const handlePeriodChange = (period: PeriodKey) => {
    setSearchParams(withDashboardTab(searchParams, period, defaultTab), { replace: true });
  };

  // Month navigation
  const monthIdx = selectedMonth ? availableMonths.indexOf(selectedMonth) : -1;
  const hasOlderMonth = monthIdx < availableMonths.length - 1;
  const hasNewerMonth = monthIdx > 0;
  const monthLabel = selectedMonth ? formatMonth(selectedMonth + "-01") : "–";

  // Week navigation
  const weeks = availablePeriods.week;
  const selectedWeek = selectedPeriod.week;
  const weekIdx = selectedWeek ? weeks.indexOf(selectedWeek) : -1;
  const hasOlderWeek = weekIdx > 0;
  const hasNewerWeek = weekIdx >= 0 && weekIdx < weeks.length - 1;
  const weekLabel = selectedWeek
    ? formatPeriodLabel(selectedWeek, "week", i18n.language)
    : "–";

  // Year navigation
  const years = availablePeriods.year;
  const selectedYear = selectedPeriod.year;
  const yearIdx = selectedYear ? years.indexOf(selectedYear) : -1;
  const hasOlderYear = yearIdx > 0;
  const hasNewerYear = yearIdx >= 0 && yearIdx < years.length - 1;
  const yearLabel = selectedYear ?? "–";

  // Period nav for current tab
  const periodNav = (() => {
    if (tab === "month")
      return {
        label: monthLabel,
        hasPrev: hasOlderMonth,
        hasNext: hasNewerMonth,
        onPrev: () => hasOlderMonth && setSelectedMonth(availableMonths[monthIdx + 1]),
        onNext: () => hasNewerMonth && setSelectedMonth(availableMonths[monthIdx - 1]),
      };
    if (tab === "week")
      return {
        label: weekLabel,
        hasPrev: hasOlderWeek,
        hasNext: hasNewerWeek,
        onPrev: () => hasOlderWeek && setSelectedPeriod("week", weeks[weekIdx - 1]),
        onNext: () => hasNewerWeek && setSelectedPeriod("week", weeks[weekIdx + 1]),
      };
    if (tab === "year")
      return {
        label: yearLabel,
        hasPrev: hasOlderYear,
        hasNext: hasNewerYear,
        onPrev: () => hasOlderYear && setSelectedPeriod("year", years[yearIdx - 1]),
        onNext: () => hasNewerYear && setSelectedPeriod("year", years[yearIdx + 1]),
      };
    return null;
  })();

  const selectors = (
    <div className="flex items-center gap-[8px] shrink-0">
      {tab !== "history" && (
        <div className="flex bg-white/[0.16] rounded-[12px] p-[4px] gap-[2px]">
          {(["month", "week", "year"] as PeriodKey[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handlePeriodChange(p)}
              className={cn(
                "px-[13px] h-[28px] flex items-center rounded-[9px] font-heading text-[13px] transition-colors",
                tab === p
                  ? "bg-white text-primary font-semibold"
                  : "text-white/85 font-medium hover:bg-white/10",
              )}
            >
              {t(`band.period.${p}`, { defaultValue: p })}
            </button>
          ))}
        </div>
      )}

      {periodNav && (
        <div className="flex items-center gap-[2px] bg-white/[0.16] rounded-[12px] p-[4px]">
          <button
            type="button"
            onClick={periodNav.onPrev}
            disabled={!periodNav.hasPrev}
            className="w-[28px] h-[28px] rounded-[9px] flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-[14px] h-[14px] text-white" strokeWidth={2.2} />
          </button>
          <span className="min-w-[88px] text-center font-heading text-[13px] font-semibold text-white capitalize">
            {periodNav.label}
          </span>
          <button
            type="button"
            onClick={periodNav.onNext}
            disabled={!periodNav.hasNext}
            className="w-[28px] h-[28px] rounded-[9px] flex items-center justify-center disabled:opacity-[0.45]"
          >
            <ChevronRight className="w-[14px] h-[14px] text-white" strokeWidth={2.2} />
          </button>
        </div>
      )}
    </div>
  );

  const periodLabels: Record<PeriodKey, string> = {
    month: t("band.period.month"),
    week: t("band.period.week"),
    year: t("band.period.year"),
  };

  const activePeriodLabel = tab !== "history" ? periodLabels[tab as PeriodKey] : "";

  return (
    <>
      {/* ======= MOBILE BAND (< md) ======= */}
      <div className="md:hidden bg-primary px-[18px] pb-[20px]">
        {/* Period row: navigator + granularity dropdown */}
        <div className="flex items-center gap-[8px] mb-[18px]">
          {/* Period navigator */}
          {periodNav && (
            <div className="flex-1 min-w-0 flex items-center bg-white/[0.16] rounded-[12px] p-[3px]">
              <button
                type="button"
                onClick={periodNav.onPrev}
                disabled={!periodNav.hasPrev}
                aria-label={t("band.periodPicker")}
                className="w-[34px] h-[32px] rounded-[9px] flex items-center justify-center flex-none disabled:opacity-30"
              >
                <ChevronLeft className="w-[15px] h-[15px] text-white" strokeWidth={2.3} />
              </button>
              <span
                aria-live="polite"
                className="flex-1 min-w-0 text-center font-heading text-[13px] font-semibold text-white capitalize whitespace-nowrap overflow-hidden text-ellipsis"
              >
                {periodNav.label}
              </span>
              <button
                type="button"
                onClick={periodNav.onNext}
                disabled={!periodNav.hasNext}
                aria-label={t("band.periodPicker")}
                className="w-[34px] h-[32px] rounded-[9px] flex items-center justify-center flex-none disabled:text-white/40"
              >
                <ChevronRight className="w-[15px] h-[15px] text-white" strokeWidth={2.3} />
              </button>
            </div>
          )}

          {/* Granularity dropdown */}
          {tab !== "history" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-label={t("band.periodPicker")}
                  className="flex-none h-[38px] px-[13px] bg-white/[0.16] rounded-[12px] flex items-center gap-[6px] text-[13px] font-semibold text-white whitespace-nowrap border-0 cursor-pointer capitalize"
                >
                  {activePeriodLabel}
                  <ChevronDown className="w-[13px] h-[13px] text-white transition-transform" strokeWidth={2.4} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[150px] rounded-[14px] p-[5px]">
                {(["month", "week", "year"] as PeriodKey[]).map((p) => (
                  <DropdownMenuItem
                    key={p}
                    onClick={() => handlePeriodChange(p)}
                    className={cn(
                      "h-[40px] text-[14px] rounded-[10px] flex items-center justify-between capitalize cursor-pointer",
                      tab === p && "bg-[#EFF4FF] text-primary font-medium",
                    )}
                  >
                    {periodLabels[p]}
                    {tab === p && <Check className="w-[15px] h-[15px] text-primary" strokeWidth={2.4} />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Total balance label + eye */}
        <span className="flex items-center gap-[7px] text-[12px] font-medium text-white/[0.78] whitespace-nowrap mb-[6px]">
          {t("band.totalBalance")}
          <button type="button" aria-label="Toggle" className="border-0 p-0 bg-transparent flex cursor-pointer">
            <Eye className="w-[14px] h-[14px] text-white/80" strokeWidth={1.9} />
          </button>
        </span>

        {/* Balance row: total + opening */}
        <div className="flex items-end justify-between gap-[10px]">
          <p className="font-heading font-semibold text-[26px] text-white leading-none tabular-nums whitespace-nowrap m-0">
            {totalBalance != null ? formatCurrency(totalBalance) : "–"}
          </p>
          <div className="text-right flex-none">
            <p className="text-[12px] font-medium text-white/[0.78] m-0">
              {t("band.initialBalance")}
            </p>
            <p className="mt-[4px] text-[15px] font-semibold text-white tabular-nums whitespace-nowrap m-0">
              {openingBalance != null ? formatCurrency(openingBalance) : "–"}
            </p>
          </div>
        </div>
      </div>

      {/* ======= DESKTOP BAND (md+) ======= */}
      <div
        ref={bandRef}
        className={cn(
          "hidden md:block px-[34px] sticky top-0 z-40 pt-[24px] transition-all duration-300 ease-in-out",
          collapsed ? "pb-[10px] bg-primary" : "pb-[78px]",
        )}
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-[10px] h-[27px]">
              <span
                className={cn(
                  "font-sans text-[13px] font-medium whitespace-nowrap transition-colors duration-300",
                  collapsed ? "text-white/60" : "text-white/80",
                )}
              >
                {t("band.totalBalance", { defaultValue: "Total balance" })}
              </span>

              <span
                className={cn(
                  "font-sans text-[13px] font-medium text-white/80 whitespace-nowrap transition-all duration-300 overflow-hidden",
                  collapsed ? "opacity-0 max-w-0" : "opacity-100 max-w-[200px]",
                )}
              >
                {accountCount > 0
                  ? `· ${accountCount} ${t("band.accounts", { defaultValue: "accounts", count: accountCount })}`
                  : ""}
              </span>

              <span
                className={cn(
                  "shrink-0 transition-all duration-300 overflow-hidden",
                  collapsed ? "w-0 opacity-0" : "w-[14px] opacity-100",
                )}
              >
                <Eye className="w-[14px] h-[14px] text-white/70 cursor-pointer" strokeWidth={1.9} />
              </span>

              <span
                className={cn(
                  "font-heading font-semibold text-[16px] text-white tabular-nums whitespace-nowrap transition-all duration-300 overflow-hidden",
                  collapsed ? "opacity-100 max-w-[300px]" : "opacity-0 max-w-0",
                )}
              >
                {totalBalance != null ? formatCurrency(totalBalance) : "–"}
              </span>
            </div>

            <div
              className={cn(
                "overflow-hidden transition-all duration-300",
                collapsed ? "max-h-0 opacity-0 mt-0" : "max-h-[34px] opacity-100 mt-[5px]",
              )}
            >
              <p className="font-heading font-semibold text-[26px] text-white leading-none tabular-nums whitespace-nowrap">
                {totalBalance != null ? formatCurrency(totalBalance) : "–"}
              </p>
            </div>

            <div
              className={cn(
                "overflow-hidden transition-all duration-300",
                collapsed ? "max-h-0 opacity-0 mt-0" : "max-h-[22px] opacity-100 mt-[10px]",
              )}
            >
              <p className="font-sans text-[13.5px] text-white/80">
                {t("band.openingBalance", { defaultValue: "Opening balance" })}{" "}
                <span className="font-semibold text-white tabular-nums">
                  {openingBalance != null ? formatCurrency(openingBalance) : "–"}
                </span>
                {" · "}
                {transactionCount ?? 0} {t("band.movements", { defaultValue: "movements" })}
              </p>
            </div>
          </div>

          {selectors}
        </div>
      </div>
    </>
  );
}
