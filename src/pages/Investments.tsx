import { useSearchParams } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DashboardFooter } from "@/components/layout/DashboardFooter";
import { PortfolioTab } from "@/components/investments/portfolio/PortfolioTab";
import { ActivityTab } from "@/components/investments/ActivityTab";
import { InvestmentsFilters } from "@/components/investments/InvestmentsFilters";

export default function Investments() {
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = searchParams.get("tab") ?? "portfolio";
  const accountId = searchParams.get("account") || null;
  const monthKey = searchParams.get("month") || null;

  const setAccountId = (id: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id) next.set("account", id);
      else next.delete("account");
      next.delete("month");
      return next;
    });
  };

  const setMonthKey = (key: string | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key) next.set("month", key);
      else next.delete("month");
      return next;
    });
  };

  return (
    <DashboardLayout>
      <main className="w-full px-3 md:px-[34px]">
        <InvestmentsFilters
          tab={tab}
          accountId={accountId}
          onAccountChange={setAccountId}
          monthKey={monthKey}
          onMonthChange={setMonthKey}
        />
        {tab === "portfolio" && <PortfolioTab accountId={accountId} />}
        {tab === "activity" && <ActivityTab accountId={accountId} monthKey={monthKey} />}
      </main>
      <DashboardFooter />
    </DashboardLayout>
  );
}
