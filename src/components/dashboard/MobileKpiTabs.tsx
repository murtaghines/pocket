import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { SavingsRateRing } from "./SavingsRateRing";

type KpiTab = "income" | "expenses" | "balance" | "transfers" | "invested";

interface MobileKpiTabsProps {
  income: number;
  expenses: number;
  balance: number;
  transfersIn: number;
  transfersOut: number;
  invested: number;
  incomeChange?: number;
  expenseChange?: number;
  balanceChange?: number;
  investedChange?: number;
  prevPeriodLabel?: string;
  incomeCount: number;
  expenseCount: number;
  transferCount: number;
  investCount: number;
  formatCurrency: (n: number) => string;
  formatNumber: (n: number, opts?: Intl.NumberFormatOptions) => string;
  showComparison?: boolean;
}

const TAB_ORDER: KpiTab[] = ["income", "expenses", "balance", "transfers", "invested"];

export function MobileKpiTabs({
  income,
  expenses,
  balance,
  transfersIn,
  transfersOut,
  invested,
  incomeChange,
  expenseChange,
  balanceChange,
  investedChange,
  prevPeriodLabel,
  incomeCount,
  expenseCount,
  transferCount,
  investCount,
  formatCurrency,
  formatNumber,
  showComparison = true,
}: MobileKpiTabsProps) {
  const { t } = useTranslation("dashboard");
  const [active, setActive] = useState<KpiTab>("income");

  const tabs: Array<{ key: KpiTab; label: string }> = useMemo(
    () => [
      { key: "income", label: t("stats.income") },
      { key: "expenses", label: t("stats.expenses") },
      { key: "balance", label: t("stats.balanceShort") },
      { key: "transfers", label: t("stats.transfers") },
      { key: "invested", label: t("stats.investedShort") },
    ],
    [t],
  );

  const activeIdx = TAB_ORDER.indexOf(active);
  const isFirst = activeIdx === 0;

  const fmtBare = (n: number) =>
    formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const transfersNet = transfersIn - transfersOut;
  const transferSign = transfersNet > 0 ? "+" : "";
  const formattedNet =
    transfersNet === 0 ? formatCurrency(0) : `${transferSign}${formatCurrency(transfersNet)}`;

  const renderChange = (change: number | undefined, positiveIsGood: boolean) => {
    if (change === undefined || !showComparison) return null;
    const isUp = change > 0;
    const isDown = change < 0;
    const isGood = positiveIsGood ? isUp : isDown;
    const color = change === 0 ? "text-muted-foreground" : isGood ? "text-success" : "text-destructive";
    return (
      <p className="mt-[7px] text-[12.5px] text-muted-foreground">
        <span className={cn("font-medium", color)}>
          {isUp ? "+" : ""}{change}%
        </span>{" "}
        {prevPeriodLabel ? `vs ${prevPeriodLabel}` : ""}
      </p>
    );
  };

  const renderPanel = () => {
    switch (active) {
      case "income":
        return (
          <div>
            <p className="text-[24px] font-medium tracking-[-0.025em] tabular-nums leading-[1.05] text-foreground">
              {formatCurrency(income)}
            </p>
            {renderChange(incomeChange, true)}
            <p className="mt-[5px] text-[12.5px] text-muted-foreground">
              {t("stats.movementsCount", { count: incomeCount })}
            </p>
          </div>
        );
      case "expenses":
        return (
          <div>
            <p className="text-[24px] font-medium tracking-[-0.025em] tabular-nums leading-[1.05] text-foreground">
              {formatCurrency(expenses)}
            </p>
            {renderChange(expenseChange, false)}
            <p className="mt-[5px] text-[12.5px] text-muted-foreground">
              {t("stats.movementsCount", { count: expenseCount })}
            </p>
          </div>
        );
      case "balance":
        return (
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-[24px] font-medium tracking-[-0.025em] tabular-nums leading-[1.05] text-foreground">
                {formatCurrency(balance)}
              </p>
              {renderChange(balanceChange, true)}
              <p className="mt-[5px] text-[12.5px] text-muted-foreground">
                {t("stats.netMovementsCount", { count: incomeCount + expenseCount })}
              </p>
            </div>
            <SavingsRateRing income={income} expenses={expenses} />
          </div>
        );
      case "transfers":
        return (
          <div>
            <p className="text-[24px] font-medium tracking-[-0.025em] tabular-nums leading-[1.05] text-foreground">
              {formattedNet}
            </p>
            <div className="flex items-center gap-[14px] mt-[8px] text-[12.5px] tabular-nums">
              <span className="inline-flex items-center gap-[4px]" title={t("stats.transfersOut")}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--muted-foreground))" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 19V5" /><path d="m5 12 7-7 7 7" />
                </svg>
                <span className="font-semibold text-muted-foreground">{fmtBare(transfersOut)}</span>
              </span>
              <span className="inline-flex items-center gap-[4px]" title={t("stats.transfersIn")}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="hsl(var(--muted-foreground))" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 5v14" /><path d="m19 12-7 7-7-7" />
                </svg>
                <span className="font-semibold text-muted-foreground">{fmtBare(transfersIn)}</span>
              </span>
            </div>
            <p className="mt-[5px] text-[12.5px] text-muted-foreground">
              {t("stats.movementsCount", { count: transferCount })}
            </p>
          </div>
        );
      case "invested":
        return (
          <div>
            <p className="text-[24px] font-medium tracking-[-0.025em] tabular-nums leading-[1.05] text-foreground">
              {formatCurrency(invested)}
            </p>
            {renderChange(investedChange, true)}
            <p className="mt-[5px] text-[12.5px] text-muted-foreground">
              {t("stats.movementsCount", { count: investCount })}
            </p>
          </div>
        );
    }
  };

  return (
    <div className="relative px-[14px]">
      {/* Curved blue background */}
      <span
        aria-hidden="true"
        className="absolute left-0 right-0 -top-px h-[96px] bg-primary"
        style={{ borderRadius: "0 0 50% 50% / 0 0 34px 34px" }}
      />

      {/* Tab row */}
      <div
        role="tablist"
        aria-label={t("stats.balanceShort")}
        className="relative flex overflow-x-auto"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}
      >
        {tabs.map((tab, idx) => {
          const selected = tab.key === active;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.key)}
              className={cn(
                "relative flex-none border-0 m-0 whitespace-nowrap cursor-pointer",
                "text-[12px] font-medium",
                selected
                  ? "bg-white text-foreground"
                  : "bg-transparent text-white/82",
              )}
              style={{
                padding: "11px 11px 10px",
                borderRadius: selected ? "16px 16px 0 0" : undefined,
              }}
            >
              {tab.label}
              {/* Inverse corner fillets when selected */}
              {selected && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 -left-[14px] w-[14px] h-[14px]"
                    style={{
                      background: "radial-gradient(circle at 100% 0, transparent 13.5px, white 14px)",
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 -right-[14px] w-[14px] h-[14px]"
                    style={{
                      background: "radial-gradient(circle at 0 0, transparent 13.5px, white 14px)",
                    }}
                  />
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Panel card */}
      <div
        role="tabpanel"
        className="relative bg-white"
        style={{
          borderRadius: isFirst ? "0 18px 18px 18px" : "18px",
          boxShadow: "0 14px 30px -18px rgba(16,24,40,.30)",
          padding: "26px 18px 20px",
        }}
      >
        {renderPanel()}
      </div>
    </div>
  );
}
