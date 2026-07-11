import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  calculateProRataHoliday,
  getLeaveYearBounds,
} from "@pharos-hr/shared";
import { syncBankHolidayDeductions } from "../src/lib/bankHolidays";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("demo1234", 12);

  const pharos = await prisma.organization.upsert({
    where: { slug: "pharos" },
    update: {
      legalName: "Pharos Provisions Ltd",
      tradingAs: "Pharos",
      brandName: "Pharos HR",
      primaryColor: "#0B3D4A",
      accentColor: "#2EC4B6",
      leaveYearStartMonth: 4,
      leaveYearStartDay: 1,
      defaultFullTimeDays: 28,
    },
    create: {
      id: "org-pharos",
      slug: "pharos",
      legalName: "Pharos Provisions Ltd",
      tradingAs: "Pharos",
      brandName: "Pharos HR",
      primaryColor: "#0B3D4A",
      accentColor: "#2EC4B6",
      leaveYearStartMonth: 4,
      leaveYearStartDay: 1,
      defaultFullTimeDays: 28,
    },
  });

  // Second tenant to demonstrate white-label / multi-company
  const northline = await prisma.organization.upsert({
    where: { slug: "northline" },
    update: {
      legalName: "Northline Facilities Ltd",
      tradingAs: "Northline",
      brandName: "Northline People",
      primaryColor: "#1B2A4A",
      accentColor: "#E8A838",
      leaveYearStartMonth: 1,
      leaveYearStartDay: 1,
      defaultFullTimeDays: 25,
    },
    create: {
      id: "org-northline",
      slug: "northline",
      legalName: "Northline Facilities Ltd",
      tradingAs: "Northline",
      brandName: "Northline People",
      primaryColor: "#1B2A4A",
      accentColor: "#E8A838",
      leaveYearStartMonth: 1,
      leaveYearStartDay: 1,
      defaultFullTimeDays: 25,
    },
  });

  const template = await prisma.contractTemplate.upsert({
    where: { id: "tpl-pharos-standard" },
    update: {},
    create: {
      id: "tpl-pharos-standard",
      organizationId: pharos.id,
      name: "Standard employee contract",
      description: "Full-time / part-time with holiday entitlement",
      defaultFullTimeDays: 28,
      defaultFte: 1,
      bodyMarkdown: `## Employment contract

This agreement is between **{{legalName}}** (t/a {{tradingAs}}) and **{{employeeName}}**.

- Start date: {{startDate}}
- FTE: {{fte}}
- Full-time holiday entitlement: {{fullTimeDays}} days
- Pro-rata holiday (current leave year): {{proRataDays}} days
- Working pattern: {{workingPattern}}

{{extraClauses}}`,
    },
  });

  const leaveBounds = getLeaveYearBounds(4, 1);

  async function upsertUser(data: {
    id: string;
    email: string;
    name: string;
    role: "employee" | "manager" | "senior_manager" | "hr_admin" | "org_admin";
    organizationId: string;
    managerId?: string;
    jobTitle?: string;
    fte?: number;
    startDate?: Date;
    isEmployee?: boolean;
    workingPatternType?: "monday_friday" | "compressed_week" | "hourly" | "custom";
    workDaysMask?: string;
    compressedDayOff?: number | null;
    hoursPerDay?: number | null;
    hoursPerWeek?: number | null;
    worksBankHolidays?: boolean;
  }) {
    const isEmployee = data.isEmployee ?? true;
    return prisma.user.upsert({
      where: { email: data.email },
      update: {
        name: data.name,
        role: data.role,
        managerId: data.managerId ?? null,
        jobTitle: data.jobTitle ?? null,
        fte: data.fte ?? 1,
        startDate: data.startDate ?? null,
        organizationId: data.organizationId,
        passwordHash,
        isEmployee,
        workingPatternType: data.workingPatternType ?? "monday_friday",
        workDaysMask: data.workDaysMask ?? "0,1,1,1,1,1,0",
        compressedDayOff: data.compressedDayOff ?? null,
        hoursPerDay: data.hoursPerDay ?? null,
        hoursPerWeek: data.hoursPerWeek ?? (data.fte ? data.fte * 37.5 : 37.5),
        worksBankHolidays: data.worksBankHolidays ?? false,
      },
      create: {
        id: data.id,
        email: data.email,
        passwordHash,
        name: data.name,
        role: data.role,
        managerId: data.managerId ?? null,
        jobTitle: data.jobTitle ?? null,
        fte: data.fte ?? 1,
        startDate: data.startDate ?? null,
        organizationId: data.organizationId,
        isEmployee,
        workingPatternType: data.workingPatternType ?? "monday_friday",
        workDaysMask: data.workDaysMask ?? "0,1,1,1,1,1,0",
        compressedDayOff: data.compressedDayOff ?? null,
        hoursPerDay: data.hoursPerDay ?? null,
        hoursPerWeek: data.hoursPerWeek ?? (data.fte ? data.fte * 37.5 : 37.5),
        worksBankHolidays: data.worksBankHolidays ?? false,
      },
    });
  }

  const orgAdmin = await upsertUser({
    id: "user-pharos-admin",
    email: "admin@pharos.demo",
    name: "Alex Rivera",
    role: "org_admin",
    organizationId: pharos.id,
    jobTitle: "People Director",
    startDate: new Date("2020-04-01"),
  });

  const senior = await upsertUser({
    id: "user-pharos-senior",
    email: "senior@pharos.demo",
    name: "Jordan Blake",
    role: "senior_manager",
    organizationId: pharos.id,
    jobTitle: "Operations Director",
    startDate: new Date("2021-04-01"),
  });

  const manager = await upsertUser({
    id: "user-pharos-manager",
    email: "manager@pharos.demo",
    name: "Sam Okonkwo",
    role: "manager",
    organizationId: pharos.id,
    managerId: senior.id,
    jobTitle: "Area Manager",
    startDate: new Date("2022-06-01"),
  });

  const employee = await upsertUser({
    id: "user-pharos-employee",
    email: "employee@pharos.demo",
    name: "Taylor Chen",
    role: "employee",
    organizationId: pharos.id,
    managerId: manager.id,
    jobTitle: "Site Operative",
    fte: 1,
    startDate: new Date("2025-07-01"),
    workingPatternType: "monday_friday",
    hoursPerDay: 8,
    hoursPerWeek: 40,
    worksBankHolidays: false,
  });

  const partTime = await upsertUser({
    id: "user-pharos-pt",
    email: "parttime@pharos.demo",
    name: "Riley Patel",
    role: "employee",
    organizationId: pharos.id,
    managerId: manager.id,
    jobTitle: "Administrator",
    fte: 0.6,
    startDate: new Date("2025-10-01"),
    workingPatternType: "hourly",
    workDaysMask: "0,1,1,1,0,0,0",
    hoursPerWeek: 22.5,
    worksBankHolidays: false,
  });

  const compressed = await upsertUser({
    id: "user-pharos-compressed",
    email: "compressed@pharos.demo",
    name: "Jamie Frost",
    role: "employee",
    organizationId: pharos.id,
    managerId: manager.id,
    jobTitle: "Maintenance Lead",
    fte: 1,
    startDate: new Date("2024-04-01"),
    workingPatternType: "compressed_week",
    compressedDayOff: 5,
    hoursPerDay: 10,
    hoursPerWeek: 40,
    workDaysMask: "0,1,1,1,1,0,0",
    worksBankHolidays: true,
  });

  await upsertUser({
    id: "user-pharos-hr",
    email: "hr@pharos.demo",
    name: "Morgan Ellis",
    role: "hr_admin",
    organizationId: pharos.id,
    jobTitle: "HR Manager",
    startDate: new Date("2023-01-15"),
  });

  // Software-only account: can use the app, no employee file
  await upsertUser({
    id: "user-pharos-software",
    email: "software@pharos.demo",
    name: "Platform Support",
    role: "org_admin",
    organizationId: pharos.id,
    jobTitle: "System access only",
    isEmployee: false,
  });

  for (const u of [employee, partTime, compressed, manager, senior, orgAdmin]) {
    if (!u.startDate) continue;
    const proRata = calculateProRataHoliday({
      fullTimeDays: 28,
      fte: u.fte,
      startDate: u.startDate,
      leaveYearStart: leaveBounds.start,
      leaveYearEnd: leaveBounds.end,
    });

    const patternLabel =
      u.workingPatternType === "compressed_week"
        ? "Compressed week"
        : u.workingPatternType === "hourly"
          ? "Hourly"
          : u.fte < 1
            ? "Part-time"
            : "Monday–Friday";

    await prisma.employeeContract.upsert({
      where: { userId: u.id },
      update: {
        fullTimeDays: 28,
        fte: u.fte,
        startDate: u.startDate,
        proRataHolidayDays: proRata,
        templateId: template.id,
        workingPattern: patternLabel,
      },
      create: {
        userId: u.id,
        templateId: template.id,
        fullTimeDays: 28,
        fte: u.fte,
        startDate: u.startDate,
        proRataHolidayDays: proRata,
        workingPattern: patternLabel,
        extraClauses: null,
      },
    });
  }

  await prisma.absenceRequest.deleteMany({
    where: { organizationId: pharos.id },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      type: "annual_leave",
      status: "pending",
      startDate: new Date("2026-08-10"),
      endDate: new Date("2026-08-14"),
      days: 5,
      reason: "Summer break",
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: partTime.id,
      type: "sickness",
      status: "approved",
      startDate: new Date("2026-06-02"),
      endDate: new Date("2026-06-03"),
      days: 2,
      reason: "Flu",
      decidedById: manager.id,
      decidedAt: new Date("2026-06-03"),
    },
  });

  await prisma.toilEntry.deleteMany({
    where: { organizationId: pharos.id },
  });

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      entryType: "claim",
      hours: 3,
      note: "Evening call-out at Riverside House",
      workedAt: new Date("2026-07-08"),
      status: "pending",
    },
  });

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      entryType: "claim",
      hours: 4,
      note: "Weekend boiler emergency",
      workedAt: new Date("2026-06-28"),
      status: "approved",
      outcome: "toil",
      decidedById: manager.id,
      decidedAt: new Date("2026-06-29"),
    },
  });

  await upsertUser({
    id: "user-northline-admin",
    email: "admin@northline.demo",
    name: "Casey Wright",
    role: "org_admin",
    organizationId: northline.id,
    jobTitle: "Managing Director",
    startDate: new Date("2019-01-01"),
  });

  for (const id of [
    employee.id,
    partTime.id,
    compressed.id,
    manager.id,
    senior.id,
    orgAdmin.id,
  ]) {
    await syncBankHolidayDeductions(id);
  }

  console.log("Seeded Pharos Provisions Ltd t/a Pharos + Northline demo tenant");
  console.log("Password for all demo users: demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
