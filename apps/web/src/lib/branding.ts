import type { CSSProperties } from "react";
import { prisma } from "./db";
import type { OrganisationBranding } from "@pharos-hr/shared";

export async function getOrgBranding(
  organizationId: string
): Promise<OrganisationBranding | null> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
  });
  if (!org) return null;

  return {
    legalName: org.legalName,
    tradingAs: org.tradingAs,
    brandName: org.brandName,
    primaryColor: org.primaryColor,
    accentColor: org.accentColor,
    logoUrl: org.logoPath,
    leaveYearStartMonth: org.leaveYearStartMonth,
    leaveYearStartDay: org.leaveYearStartDay,
  };
}

export function brandingCssVars(branding: OrganisationBranding): CSSProperties {
  return {
    ["--brand-primary" as string]: branding.primaryColor,
    ["--brand-accent" as string]: branding.accentColor,
  };
}
