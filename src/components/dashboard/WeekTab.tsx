import { useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Minus, TrendingUp } from "lucide-react";

import { TrendKpiCard } from "@/components/dashboard/TrendKpiCard";
import { NetBalanceKpiCard } from "@/components/dashboard/NetBalanceKpiCard";
import { TransfersKpiCard } from "@/components/dashboard/TransfersKpiCard";
import { PeriodBreakdownChart } from "@/components/dashboard/PeriodBreakdownChart";
import { AccountsStackCard } from "@/components/dashboard/AccountsStackCard";
import { DailyFlowChart } from "@/components/dashboard/DailyFlowChart";
import { DailyHeatmapCard } from "@/components/dashboard/DailyHeatmapCard";
import { SpendingByCategoryChart } from "@/components/dashboard/SpendingByCategoryChart";
import { CategoryChart } from "@/components/dashboard/CategoryChart";
import { TopExpensesCard } from "@/components/dashboard/TopExpensesCard";
import { FixedVsDiscretionaryCard } from "@/components/dashboard/FixedVsDiscretionaryCard";
import { TransactionTable } from "@/components/dashboard/TransactionTable";
import { MobileKpiTabs } from "@/components/dashboard/MobileKpiTabs";
import { DASHBOARD_GRID, KPI_LEFT_GRID, KPI_RIGHT_GRID } from "@/components/dashboard/kpiGridLayout";

import { useTransactions } from "@/hooks/useTransactions";
import { useDashboardData, useOpeningBalance, usePeriodSummaryByRange } from "@/hooks/useDashboardData";
import { useLocalization } from "@/hooks/useLocalization";
import { useUserPreferences } from "@/hooks/useUserPreferences";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { usePeriodSelection } from "@/hooks/usePeriodSelection";
import { usePeriodAggregates } from "@/hooks/usePeriodAggregates";
import { periodRangeOf, formatPeriodLabel } from "@/lib/analytics";

/** Dashboard's "week" tab — current ISO week vs. previous week. */
export function WeekTab() {
  const { t, i18n } = useTranslation("dashboard");
  const { monthlyData: weeklyData, isLoading: isDashLoading } = useDashboardData({ granularity: "week" });
  const { formatCurrency, formatNumber } = useLocalization();
  const { preferences, isLoading: prefsLoading } = useUserPreferences();
  const { convertAmount } = useExchangeRates("EUR");
  const { selectedPeriod, setSelectedPeriod, setAvailablePeriods, setOpeningBalance, setTransactionCount } = usePeriodSelection();

  const userCurrency = preferences?.base_currency || "EUR";
  const convertToUserCurrency = useCallback(
    (amount: number, currency: string = "EUR") => convertAmount(amount, currency, userCurrency),
    [convertAmount, userCurrency],
  );

  const availableWeeks = useMemo(() => weeklyData.map((w) => w.month), [weeklyData]);

  const selectedWeek =
    selectedPeriod.week && availableWeeks.includes(selectedPeriod.week)
      ? selectedPeriod.week
      : availableWeeks[availableWeeks.length - 1] ?? null;

  const currentIndex = weeklyData.findIndex((w) => w.month === selectedWeek);
  const current =
    currentIndex >= 0 ? weeklyData[currentIndex] : { month: "", income: 0, expenses: 0, balance: 0, sentToInvest: 0 };
  const previous =
    currentIndex > 0 ? weeklyData[currentIndex - 1] : { month: "", income: 0, expenses: 0, balance: 0, sentToInvest: 0 };
  const hasPreviousData = currentIndex > 0;

  const range = selectedWeek ? periodRangeOf(selectedWeek, "week") : null;
  const prevRange = hasPreviousData ? periodRangeOf(previous.month, "week") : null;

  const { transactions, isLoading } = useTransactions({
    startDate: range?.start,
    endDate: range?.end,
    excludeHiddenAccounts: true,
  });

  const agg = usePeriodAggregates({
    startDate: range?.start,
    endDate: range?.end,
    prevStartDate: prevRange?.start,
    prevEndDate: prevRange?.end,
    granularity: "week",
    convert: convertToUserCurrency,
  });

  useEffect(() => {
    setAvailablePeriods("week", availableWeeks);
  }, [availableWeeks.join("|")]);

  useEffect(() => {
    if (selectedWeek && selectedPeriod.week !== selectedWeek) {
      setSelectedPeriod("week", selectedWeek);
    }
  }, [selectedWeek]);

  const { openingBalance: weekOpeningBalance } = useOpeningBalance(range?.start ?? null);
  const { closingBalance: weekClosingBalance } = usePeriodSummaryByRange(range?.start ?? null, range?.end ?? null);

  useEffect(() => {
    if (weekOpeningBalance != null) {
      setOpeningBalance(weekOpeningBalance);
    } else {
      setOpeningBalance(null);
    }
  }, [weekOpeningBalance, userCurrency]);

  useEffect(() => {
    setTransactionCount(transactions.length);
  }, [transactions.length]);

  const previousPeriodLabel = hasPreviousData
    ? formatPeriodLabel(previous.month, "week", i18n.language)
    : undefined;

  const displayMonthKey = useMemo(() => {
    if (!transactions.length) return selectedWeek ? null : null;
    const latest = transactions.reduce((a, b) => (a.date > b.date ? a : b));
    return latest.date.slice(0, 7);
  }, [transactions, selectedWeek]);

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

  const weeklyEvolutionPoints = useMemo(() => {
    const idx = currentIndex >= 0 ? currentIndex : weeklyData.length - 1;
    const start = Math.max(0, idx - 11);
    return weeklyData.slice(start, idx + 1).map((w) => ({
      label: formatPeriodLabel(w.month, "week", i18n.language),
      income: w.income,
      expenses: w.expenses,
    }));
  }, [weeklyData, currentIndex, i18n.language]);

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

      <div className="flex flex-col gap-3 md:gap-[14px]">
          {/* KPI row — desktop only */}
          <div className="hidden md:block">
          <div className={DASHBOARD_GRID}>
            <div className={KPI_LEFT_GRID}>
              <TrendKpiCard
                kind="income"
                label={t("stats.income")}
                icon={<Plus className="w-[17px] h-[17px]" strokeWidth={2.2} />}
                bgClass="bg-success"
                monthKey={selectedWeek}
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
                monthKey={selectedWeek}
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
                monthKey={selectedWeek}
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
                monthKey={selectedWeek}
                previousPeriodLabel={previousPeriodLabel}
                total={current.sentToInvest ?? 0}
                previousTotal={hasPreviousData ? (previous.sentToInvest ?? 0) : undefined}
                formatCurrency={formatCurrency}
                positiveIsGood
              />
            </div>
          </div>
          </div>

          {/* Row 2: weekly evolution + accounts */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] lg:h-[250px] gap-3 md:gap-[14px]">
            <div className="order-2 md:order-none min-h-0">
              <PeriodBreakdownChart points={weeklyEvolutionPoints} subtitle={t("charts.weeklyEvolution", "Week by week")} />
            </div>
            <div className="order-1 md:order-none min-h-0">
              <AccountsStackCard
                startDate={range?.start}
                endDate={range?.end}
                formatCurrency={formatCurrency}
                subtitleOverride={t("charts.accountsWeekSubtitle", "Week-end balance")}
              />
            </div>
          </div>

          {/* Row 3: balance line + heatmap */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] lg:h-[300px] gap-3 md:gap-[14px]">
            <DailyFlowChart
              dailyTotals={agg.dailyTotals}
              monthKey={displayMonthKey}
            />
            <DailyHeatmapCard
              dailyTotals={agg.dailyTotals}
              monthKey={displayMonthKey}
            />
          </div>

          {/* Row 4: Income by category + Spending by category */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.72fr] lg:h-[370px] gap-3 md:gap-[14px]">
            <CategoryChart data={agg.incomeCategoryData} />
            <SpendingByCategoryChart data={agg.expenseCategoryData} />
          </div>

          {/* Row 5: Fixed vs discretionary + Top expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:h-[370px] gap-3 md:gap-[14px]">
            <FixedVsDiscretionaryCard split={agg.essentialSplit} />
            <TopExpensesCard topExpenses={agg.topExpenses} />
          </div>

          {/* Row 6: Transactions table */}
          <div className="bg-card rounded-xl pt-3 pb-[6px] md:pt-[18px] shadow-section">
            <div className="max-h-[700px] overflow-y-auto">
              <TransactionTable
                transactions={transactions}
                openingBalance={weekOpeningBalance}
                closingBalance={weekClosingBalance}
              />
            </div>
          </div>
      </div>
    </main>
  );
}
