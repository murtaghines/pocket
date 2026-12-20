import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Plus, Minus, TrendingUp, ChevronLeft, ChevronRight } from "lucide-react";

import { TrendKpiCard } from "@/components/dashboard/TrendKpiCard";
import { NetBalanceKpiCard } from "@/components/dashboard/NetBalanceKpiCard";
import { TransfersKpiCard } from "@/components/dashboard/TransfersKpiCard";
import { PeriodBreakdownChart } from "@/components/dashboard/PeriodBreakdownChart";
import { AccountsStackCard } from "@/components/dashboard/AccountsStackCard";
import { MonthlyFlowChart } from "@/components/dashboard/MonthlyFlowChart";
import { MonthlySpendingCard } from "@/components/dashboard/MonthlySpendingCard";
import { MonthlyFlowSankey } from "@/components/dashboard/MonthlyFlowSankey";
import { SpendingByCategoryChart } from "@/components/dashboard/SpendingByCategoryChart";
import { CategoryChart } from "@/components/dashboard/CategoryChart";
import { TopExpensesCard } from "@/components/dashboard/TopExpensesCard";
import { FixedVsDiscretionaryCard } from "@/components/dashboard/FixedVsDiscretionaryCard";
import { TransactionTable } from "@/components/dashboard/TransactionTable";
import { MobileKpiTabs } from "@/components/dashboard/MobileKpiTabs";
import { DASHBOARD_GRID, KPI_LEFT_GRID, KPI_RIGHT_GRID } from "@/components/dashboard/kpiGridLayout";

import { useTransactions } from "@/hooks/useTransactions";
import { useDashboardData, useHiddenAccountIds, useOpeningBalance, usePeriodSummaryByRange } from "@/hooks/useDashboardData";
import { useAuth } from "@/hooks/useAuth";
import { useAccounts } from "@/hooks/useAccounts";
import { supabase } from "@/integrations/supabase/client";
import { getAccountDisplayName } from "@/lib/accountColors";
import { useLocalization } from "@/hooks/useLocalization";
import { useUserPreferences } from "@/hooks/useUserPreferences";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { usePeriodSelection } from "@/hooks/usePeriodSelection";
import { usePeriodAggregates } from "@/hooks/usePeriodAggregates";
import { periodRangeOf, type MonthOfYearPoint } from "@/lib/analytics";

const PAGE_SIZE = 100;

export function YearTab() {
  const { t, i18n } = useTranslation("dashboard");
  const { user } = useAuth();
  const { accounts: allAccounts } = useAccounts();
  const hiddenAccountIds = useHiddenAccountIds();
  const hiddenAccountKey = [...hiddenAccountIds].sort().join(",");
  const { monthlyData: yearlyData, isLoading: isDashLoading } = useDashboardData({ granularity: "year" });
  const { formatCurrency, formatNumber } = useLocalization();
  const { preferences, isLoading: prefsLoading } = useUserPreferences();
  const { convertAmount } = useExchangeRates("EUR");
  const { selectedPeriod, setSelectedPeriod, setAvailablePeriods, setOpeningBalance, setTransactionCount } = usePeriodSelection();
  const [txPage, setTxPage] = useState(1);

  const userCurrency = preferences?.base_currency || "EUR";
  const convertToUserCurrency = useCallback(
    (amount: number, currency: string = "EUR") => convertAmount(amount, currency, userCurrency),
    [convertAmount, userCurrency],
  );

  const accountCurrencyMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of allAccounts) m.set(a.id, a.currency_base || "EUR");
    return m;
  }, [allAccounts]);

  const availableYears = useMemo(() => yearlyData.map((y) => y.month), [yearlyData]);

  const selectedYear =
    selectedPeriod.year && availableYears.includes(selectedPeriod.year)
      ? selectedPeriod.year
      : availableYears[availableYears.length - 1] ?? null;

  const currentIndex = yearlyData.findIndex((y) => y.month === selectedYear);
  const current =
    currentIndex >= 0 ? yearlyData[currentIndex] : { month: "", income: 0, expenses: 0, balance: 0, sentToInvest: 0 };
  const previous =
    currentIndex > 0 ? yearlyData[currentIndex - 1] : { month: "", income: 0, expenses: 0, balance: 0, sentToInvest: 0 };
  const hasPreviousData = currentIndex > 0;

  const range = selectedYear ? periodRangeOf(selectedYear, "year") : null;
  const prevRange = hasPreviousData ? periodRangeOf(previous.month, "year") : null;

  const { transactions, isLoading, totalCount } = useTransactions({
    startDate: range?.start,
    endDate: range?.end,
    page: txPage,
    pageSize: PAGE_SIZE,
    excludeHiddenAccounts: true,
  });

  const agg = usePeriodAggregates({
    startDate: range?.start,
    endDate: range?.end,
    prevStartDate: prevRange?.start,
    prevEndDate: prevRange?.end,
    granularity: "year",
    convert: convertToUserCurrency,
    periodYear: selectedYear ? Number(selectedYear) : null,
  });

  const { data: sankeyAccountFlows = [] } = useQuery({
    queryKey: ["year-account-flows", user?.id, selectedYear, hiddenAccountKey, userCurrency],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("account_id, amount, movement")
        .eq("user_id", user!.id)
        .eq("domain", "CASHFLOW")
        .eq("is_hidden", false)
        .eq("year", Number(selectedYear))
        .neq("movement", "TRANSFER");
      if (error) throw error;
      const accMap = new Map<string, { name: string; income: number; expenses: number }>();
      for (const tx of data ?? []) {
        if (!tx.account_id || hiddenAccountIds.has(tx.account_id)) continue;
        const currency = accountCurrencyMap.get(tx.account_id) || "EUR";
        const entry = accMap.get(tx.account_id) || { name: "", income: 0, expenses: 0 };
        const amt = Math.abs(convertToUserCurrency(Number(tx.amount), currency));
        if (tx.movement === "INCOME") entry.income += amt;
        else if (tx.movement === "EXPENSE") entry.expenses += amt;
        accMap.set(tx.account_id, entry);
      }
      for (const [accId, entry] of accMap) {
        const match = allAccounts?.find((a) => a.id === accId);
        entry.name = match ? getAccountDisplayName(match) : "Unknown";
      }
      return Array.from(accMap.entries())
        .map(([id, d]) => ({ id, name: d.name, income: d.income, expenses: d.expenses }))
        .filter((a) => a.income > 0 || a.expenses > 0)
        .sort((a, b) => (b.income + b.expenses) - (a.income + a.expenses));
    },
    enabled: !!user && !!selectedYear,
    staleTime: 30_000,
  });

  useEffect(() => {
    setAvailablePeriods("year", availableYears);
  }, [availableYears.join("|")]);

  useEffect(() => {
    if (selectedYear && selectedPeriod.year !== selectedYear) {
      setSelectedPeriod("year", selectedYear);
    }
    setTxPage(1);
  }, [selectedYear]);

  const previousPeriodLabel = hasPreviousData ? previous.month : undefined;

  const incomeChange = hasPreviousData && previous.income > 0
    ? Math.round(((current.income - previous.income) / previous.income) * 100)
    : undefined;
  const expenseChange = hasPreviousData && previous.expenses > 0
    ? Math.round(((current.expenses - previous.expenses) / previous.expenses) * 100)
    : undefined;
  const balanceChange = hasPreviousData && previous.balance !== 0
    ? Math.round(((current.balance - previous.balance) / Math.abs(previous.balance)) * 100)
    : undefined;
  const investedChange = hasPreviousData && (previous.sentToInvest ?? 0) > 0
    ? Math.round((((current.sentToInvest ?? 0) - (previous.sentToInvest ?? 0)) / (previous.sentToInvest ?? 1)) * 100)
    : undefined;

  const transferCount = useMemo(() => transactions.filter(tx => tx.type === 'transfer').length, [transactions]);
  const investCount = 0;

  const { openingBalance: yearOpeningBalance } = useOpeningBalance(range?.start ?? null);
  const { closingBalance: yearClosingBalance } = usePeriodSummaryByRange(range?.start ?? null, range?.end ?? null);

  useEffect(() => {
    if (yearOpeningBalance != null) {
      setOpeningBalance(yearOpeningBalance);
    } else {
      setOpeningBalance(null);
    }
  }, [yearOpeningBalance, userCurrency]);

  useEffect(() => {
    setTransactionCount(totalCount ?? transactions.length);
  }, [totalCount, transactions.length]);

  const breakdownPoints = useMemo(
    () =>
      (agg.subBreakdown as MonthOfYearPoint[]).map((p) => ({
        label: new Intl.DateTimeFormat(i18n.language || "en", { month: "short" }).format(
          new Date(2024, p.monthIndex - 1, 1),
        ),
        income: p.income,
        expenses: p.spend,
      })),
    [agg.subBreakdown, i18n.language],
  );

  return (
    <main className="w-full">
      {/* Mobile KPI tabs */}
      <div className="md:hidden mb-[12px]">
        <MobileKpiTabs
          income={current.income}
          expenses={current.expenses}
          balance={current.balance}
          transfersIn={agg.transfersIn}
          transfersOut={agg.transfersOut}
          invested={current.sentToInvest ?? 0}
          incomeChange={incomeChange}
          expenseChange={expenseChange}
          balanceChange={balanceChange}
          investedChange={investedChange}
          prevPeriodLabel={previousPeriodLabel}
          incomeCount={agg.incomeCount}
          expenseCount={agg.expenseCount}
          transferCount={transferCount}
          investCount={investCount}
          formatCurrency={formatCurrency}
          formatNumber={formatNumber}
        />
      </div>

      <div className="flex flex-col gap-[14px]">
          {/* KPI row — desktop only */}
          <div className="hidden md:block">
          <div className={DASHBOARD_GRID}>
            <div className={KPI_LEFT_GRID}>
              <TrendKpiCard
                kind="income"
                label={t("stats.income")}
                icon={<Plus className="w-[17px] h-[17px]" strokeWidth={2.2} />}
                bgClass="bg-success"
                monthKey={selectedYear}
                previousPeriodLabel={previousPeriodLabel}
                total={current.income}
                previousTotal={hasPreviousData ? previous.income : undefined}
                formatCurrency={formatCurrency}
                positiveIsGood
              />
              <TrendKpiCard
                kind="expense"
                label={t("stats.expenses")}
                icon={<Minus className="w-[17px] h-[17px]" strokeWidth={2.2} />}
                bgClass="bg-destructive"
                monthKey={selectedYear}
                previousPeriodLabel={previousPeriodLabel}
                total={current.expenses}
                previousTotal={hasPreviousData ? previous.expenses : undefined}
                formatCurrency={formatCurrency}
                positiveIsGood={false}
              />
              <NetBalanceKpiCard
                total={current.balance}
                previousTotal={hasPreviousData ? previous.balance : undefined}
                income={current.income}
                expenses={current.expenses}
                monthKey={selectedYear}
                previousPeriodLabel={previousPeriodLabel}
                formatCurrency={formatCurrency}
              />
            </div>
            <div className={KPI_RIGHT_GRID}>
              <TransfersKpiCard
                transfersIn={agg.transfersIn}
                transfersOut={agg.transfersOut}
                formatCurrency={formatCurrency}
                formatNumber={formatNumber}
              />
              <TrendKpiCard
                kind="invest"
                label={t("stats.sentToInvest")}
                icon={<TrendingUp className="w-[17px] h-[17px]" strokeWidth={2.2} />}
                bgClass="bg-primary"
                monthKey={selectedYear}
                previousPeriodLabel={previousPeriodLabel}
                total={current.sentToInvest ?? 0}
                previousTotal={hasPreviousData ? (previous.sentToInvest ?? 0) : undefined}
                formatCurrency={formatCurrency}
                positiveIsGood
              />
            </div>
          </div>
          </div>

          {/* Row 2: Evolution by month + Accounts (year-end balance) */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] lg:h-[250px] gap-[14px]">
            <div className="order-2 md:order-none min-h-0">
              <PeriodBreakdownChart
                points={breakdownPoints}
                subtitle={t("charts.byMonthThisYear", "By month · this year")}
              />
            </div>
            <div className="order-1 md:order-none min-h-0">
              <AccountsStackCard
                startDate={range?.start}
                endDate={range?.end}
                formatCurrency={formatCurrency}
                subtitleOverride={t("charts.accountsYearSubtitle", "Year-end balance")}
              />
            </div>
          </div>

          {/* Row 3: Monthly cumulative balance + Spending by month */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] lg:h-[300px] gap-[14px]">
            <MonthlyFlowChart
              dailyTotals={agg.dailyTotals}
              yearKey={selectedYear}
            />
            <MonthlySpendingCard
              dailyTotals={agg.dailyTotals}
              yearKey={selectedYear}
            />
          </div>

          {/* Row 4: Income by category + Spending by category */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.72fr] lg:h-[370px] gap-[14px]">
            <CategoryChart data={agg.incomeCategoryData} />
            <SpendingByCategoryChart
              data={agg.expenseCategoryData}
              vsPrevLabel={t("charts.treemapVsPrevYear", "vs. prev year")}
            />
          </div>

          {/* Row 5: Yearly flow Sankey */}
          <MonthlyFlowSankey
            incomeCategories={agg.incomeCategoryData}
            expenseCategories={agg.expenseCategoryData}
            accountFlows={sankeyAccountFlows}
            openingBalance={yearOpeningBalance ?? 0}
          />

          {/* Row 6: Fixed vs discretionary + Top expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:h-[370px] gap-[14px]">
            <FixedVsDiscretionaryCard split={agg.essentialSplit} />
            <TopExpensesCard topExpenses={agg.topExpenses} />
          </div>

          {/* Row 6: Transactions table */}
          <div className="bg-card rounded-xl pt-3 pb-[6px] md:pt-[18px] shadow-section">
            <div className="max-h-[700px] overflow-y-auto">
              <TransactionTable
                transactions={transactions}
                totalCount={totalCount ?? undefined}
                openingBalance={yearOpeningBalance}
                closingBalance={yearClosingBalance}
              />
            </div>
            {totalCount != null && totalCount > PAGE_SIZE && (
              <div className="flex items-center justify-between px-1 pt-3 pb-2">
                <p className="text-xs text-muted-foreground tabular-nums">
                  {t("transactions.showing", {
                    from: (txPage - 1) * PAGE_SIZE + 1,
                    to: Math.min(txPage * PAGE_SIZE, totalCount),
                    total: totalCount,
                    defaultValue: "{{from}}–{{to}} of {{total}}",
                  })}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={txPage <= 1}
                    onClick={() => setTxPage((p) => p - 1)}
                    className="p-1 rounded-md hover:bg-muted disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={txPage * PAGE_SIZE >= totalCount}
                    onClick={() => setTxPage((p) => p + 1)}
                    className="p-1 rounded-md hover:bg-muted disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
      </div>
    </main>
  );
}
