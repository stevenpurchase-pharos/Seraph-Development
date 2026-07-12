import { prisma } from "./db";

/**
 * Available TOIL hours.
 * Approved claims with outcome=toil (and adjustments) credit hours.
 * Approved and pending bookings reserve/spend hours so you cannot over-book.
 */
export async function getToilBalanceHours(employeeId: string): Promise<number> {
  const entries = await prisma.toilEntry.findMany({
    where: {
      employeeId,
      OR: [
        { entryType: "claim", status: "approved", outcome: "toil" },
        { entryType: "adjustment", status: "approved" },
        {
          entryType: "booking",
          status: { in: ["pending", "approved"] },
        },
      ],
    },
    select: { entryType: true, hours: true },
  });

  return entries.reduce((balance, entry) => {
    if (entry.entryType === "booking") {
      return balance - entry.hours;
    }
    return balance + entry.hours;
  }, 0);
}

export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}
