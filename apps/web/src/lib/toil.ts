import { prisma } from "./db";

/**
 * Approved TOIL balance in hours.
 * Claims with outcome=toil add hours; bookings subtract hours.
 */
export async function getToilBalanceHours(employeeId: string): Promise<number> {
  const entries = await prisma.toilEntry.findMany({
    where: {
      employeeId,
      status: "approved",
      OR: [
        { entryType: "claim", outcome: "toil" },
        { entryType: "booking" },
        { entryType: "adjustment" },
      ],
    },
    select: { entryType: true, hours: true, outcome: true },
  });

  return entries.reduce((balance, entry) => {
    if (entry.entryType === "booking") {
      return balance - entry.hours;
    }
    // claim (toil) or adjustment — hours are signed for adjustments
    return balance + entry.hours;
  }, 0);
}

export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}
