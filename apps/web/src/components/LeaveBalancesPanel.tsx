import { format } from "date-fns";
import type { LeaveBalances } from "@/lib/leaveBalances";

export function LeaveBalancesPanel({
  balances,
}: {
  balances: LeaveBalances;
}) {
  const cards = [
    {
      key: "holiday",
      value: balances.holidayRemaining,
      label: "Holiday days left",
      detail: `${balances.holidayUsed} used of ${balances.holidayEntitlement}`,
    },
    ...(balances.duvetEnabled
      ? [
          {
            key: "duvet",
            value: balances.duvetRemaining,
            label: "Duvet days left",
            detail: `${balances.duvetUsed} used of ${balances.duvetEntitlement}`,
          },
        ]
      : []),
    {
      key: "toil",
      value: balances.toilHours,
      label: "TOIL hours",
      detail: "Available balance",
    },
    {
      key: "overtime",
      value: balances.overtimeHoursSincePayroll,
      label: "Overtime hours",
      detail: balances.lastPayrollAt
        ? `Paid overtime since ${format(balances.lastPayrollAt, "dd MMM yyyy")}`
        : "Paid overtime (no payroll date set)",
    },
  ];

  return (
    <div className="card" style={{ marginBottom: "1.25rem" }}>
      <h2>Leave &amp; time balances</h2>
      <p className="muted">
        Leave year {format(balances.leaveYearStart, "dd MMM yyyy")} –{" "}
        {format(balances.leaveYearEnd, "dd MMM yyyy")}.
        {!balances.duvetEnabled
          ? " Duvet days are switched off for this organisation."
          : ""}
      </p>
      <div className="grid">
        {cards.map((card) => (
          <div key={card.key} className="balance-stat">
            <div className="stat-value">{card.value}</div>
            <div className="stat-label">{card.label}</div>
            <div className="muted" style={{ marginTop: "0.25rem" }}>
              {card.detail}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
