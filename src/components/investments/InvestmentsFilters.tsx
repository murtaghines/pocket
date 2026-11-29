import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAccounts, type Account } from "@/hooks/useAccounts";
import { useInvestmentMonths } from "@/hooks/useInvestmentTransactions";
import { cn } from "@/lib/utils";

interface InvestmentsFiltersProps {
  tab: string;
  accountId: string | null;
  onAccountChange: (id: string | null) => void;
  monthKey: string | null;
  onMonthChange: (key: string | null) => void;
}

function formatMonthLabel(monthKey: string, locale: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1);
  return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(date);
}

export function InvestmentsFilters({
  tab,
  accountId,
  onAccountChange,
  monthKey,
  onMonthChange,
}: InvestmentsFiltersProps) {
  const { t, i18n } = useTranslation("investments");
  const { getInvestmentAccounts } = useAccounts();
  const investmentAccounts = getInvestmentAccounts();
  const { data: months = [] } = useInvestmentMonths(accountId || undefined);

  const currentMonthIdx = monthKey ? months.indexOf(monthKey) : -1;
  const canPrev = monthKey ? currentMonthIdx < months.length - 1 : months.length > 0;
  const canNext = monthKey ? currentMonthIdx > 0 : false;

  const handlePrev = () => {
    if (!monthKey) {
      onMonthChange(months[months.length - 1] ?? null);
    } else if (currentMonthIdx < months.length - 1) {
      onMonthChange(months[currentMonthIdx + 1]);
    }
  };

  const handleNext = () => {
    if (monthKey && currentMonthIdx > 0) {
      onMonthChange(months[currentMonthIdx - 1]);
    } else if (monthKey && currentMonthIdx === 0) {
      onMonthChange(null);
    }
  };

  if (investmentAccounts.length <= 1 && tab !== "activity") {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      {investmentAccounts.length > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <AccountPill
            active={accountId === null}
            onClick={() => onAccountChange(null)}
            label={t("filters.allAccounts")}
          />
          {investmentAccounts.map((acc) => (
            <AccountPill
              key={acc.id}
              active={accountId === acc.id}
              onClick={() => onAccountChange(acc.id)}
              label={acc.name || acc.institution}
              color={acc.color}
            />
          ))}
        </div>
      )}

      {tab === "activity" && months.length > 0 && (
        <div className="flex items-center gap-1.5 ml-auto">
          <div className="inline-flex items-center rounded-full border border-border bg-card">
            <button
              onClick={handlePrev}
              disabled={!canPrev}
              className="p-1.5 disabled:opacity-30 hover:bg-accent rounded-l-full transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onMonthChange(null)}
              className="px-3 py-1 text-sm font-medium min-w-[100px] text-center"
            >
              {monthKey
                ? formatMonthLabel(monthKey, i18n.language)
                : t("filters.allTime")}
            </button>
            <button
              onClick={handleNext}
              disabled={!canNext}
              className="p-1.5 disabled:opacity-30 hover:bg-accent rounded-r-full transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountPill({
  active,
  onClick,
  label,
  color,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color?: string | null;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "bg-card text-foreground/80 border border-border hover:bg-accent",
      )}
    >
      {color && (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      {label}
    </button>
  );
}
