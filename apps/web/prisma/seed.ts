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
      duvetDaysEnabled: true,
      duvetDaysPerYear: 2,
      lastPayrollAt: new Date("2026-06-30T12:00:00"),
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
      duvetDaysEnabled: true,
      duvetDaysPerYear: 2,
      lastPayrollAt: new Date("2026-06-30T12:00:00"),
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
    role: "employee" | "manager" | "senior_manager" | "payroll" | "hr_admin" | "org_admin";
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

  const partTime = await upsertUser({    id: "user-pharos-pt",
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

  await upsertUser({
    id: "user-pharos-payroll",
    email: "payroll@pharos.demo",
    name: "Pat Okeke",
    role: "payroll",
    organizationId: pharos.id,
    jobTitle: "Payroll Officer",
    startDate: new Date("2022-09-01"),
  });

  await prisma.payrollGroup.deleteMany({
    where: { organizationId: pharos.id },
  });

  await prisma.user.updateMany({
    where: { organizationId: pharos.id },
    data: { departmentId: null, payrollGroupId: null },
  });

  await prisma.department.deleteMany({
    where: { organizationId: pharos.id },
  });

  const opsDept = await prisma.department.create({
    data: {
      id: "dept-pharos-ops",
      organizationId: pharos.id,
      name: "Operations",
      code: "OPS",
    },
  });

  const peopleDept = await prisma.department.create({
    data: {
      id: "dept-pharos-people",
      organizationId: pharos.id,
      name: "People & Culture",
      code: "P&C",
    },
  });

  const accountsDept = await prisma.department.create({
    data: {
      id: "dept-pharos-accounts",
      organizationId: pharos.id,
      name: "Accounts",
      code: "ACC",
    },
  });

  const salesDept = await prisma.department.create({
    data: {
      id: "dept-pharos-sales",
      organizationId: pharos.id,
      name: "Sales",
      code: "SAL",
    },
  });

  const lettingsDept = await prisma.department.create({
    data: {
      id: "dept-pharos-lettings",
      organizationId: pharos.id,
      name: "Lettings",
      code: "LET",
    },
  });

  const propertyMgmtDept = await prisma.department.create({
    data: {
      id: "dept-pharos-property",
      organizationId: pharos.id,
      name: "Property Management",
      code: "PM",
    },
  });

  const monthlySalaried = await prisma.payrollGroup.create({
    data: {
      id: "pg-pharos-monthly",
      organizationId: pharos.id,
      name: "Monthly salaried",
      code: "SAL-M",
    },
  });

  await prisma.payrollGroup.create({
    data: {
      id: "pg-pharos-weekly",
      organizationId: pharos.id,
      name: "Weekly paid",
      code: "WAGE-W",
    },
  });

  await prisma.user.update({
    where: { id: employee.id },
    data: {
      continuousEmploymentStart: new Date("2023-04-01"),
      dateOfBirth: new Date("1994-03-12"),
      gender: "prefer_not_to_say",
      payrollGroupId: monthlySalaried.id,
      departmentId: opsDept.id,
      personalEmail: "taylor.chen.personal@example.com",
      workEmail: "employee@pharos.demo",
      personalMobile: "07700 900123",
      workPhone: "020 7946 0100",
      addressLine1: "14 Maple Street",
      addressLine2: "",
      addressCity: "London",
      addressCounty: "Greater London",
      addressPostcode: "SE1 9GF",
      principalPlaceOfWork: "Riverside House portfolio",
    },
  });

  await prisma.user.update({
    where: { id: manager.id },
    data: {
      departmentId: opsDept.id,
      principalPlaceOfWork: "Head office",
      jobTitle: "Area Manager",
    },
  });

  await prisma.user.update({
    where: { id: senior.id },
    data: {
      departmentId: opsDept.id,
      principalPlaceOfWork: "Head office",
    },
  });

  await prisma.user.update({
    where: { id: partTime.id },
    data: {
      departmentId: peopleDept.id,
      principalPlaceOfWork: "Head office",
    },
  });

  await prisma.user.update({
    where: { id: compressed.id },
    data: {
      departmentId: opsDept.id,
      principalPlaceOfWork: "Field — South East",
    },
  });

  const extras = [
    {
      id: "user-pharos-accounts-1",
      email: "accounts.lead@pharos.demo",
      name: "Priya Nair",
      role: "manager" as const,
      jobTitle: "Accounts Manager",
      departmentId: accountsDept.id,
      managerId: senior.id,
      startDate: new Date("2021-09-01"),
      principalPlaceOfWork: "Head office",
    },
    {
      id: "user-pharos-accounts-2",
      email: "accounts@pharos.demo",
      name: "Owen Gallagher",
      role: "employee" as const,
      jobTitle: "Accounts Assistant",
      departmentId: accountsDept.id,
      managerId: "user-pharos-accounts-1",
      startDate: new Date("2024-02-12"),
      principalPlaceOfWork: "Head office",
    },
    {
      id: "user-pharos-sales-1",
      email: "sales@pharos.demo",
      name: "Maya Forsyth",
      role: "employee" as const,
      jobTitle: "Sales Executive",
      departmentId: salesDept.id,
      managerId: manager.id,
      startDate: new Date("2023-05-15"),
      principalPlaceOfWork: "Head office",
    },
    {
      id: "user-pharos-sales-2",
      email: "sales.bd@pharos.demo",
      name: "Leo Cartwright",
      role: "employee" as const,
      jobTitle: "Business Development",
      departmentId: salesDept.id,
      managerId: manager.id,
      startDate: new Date("2022-11-01"),
      principalPlaceOfWork: "Field — London",
    },
    {
      id: "user-pharos-lettings-1",
      email: "lettings@pharos.demo",
      name: "Hannah Brooks",
      role: "employee" as const,
      jobTitle: "Lettings Negotiator",
      departmentId: lettingsDept.id,
      managerId: manager.id,
      startDate: new Date("2024-08-01"),
      principalPlaceOfWork: "Lettings desk",
    },
    {
      id: "user-pharos-pm-1",
      email: "propertymgmt@pharos.demo",
      name: "Noah Patel",
      role: "employee" as const,
      jobTitle: "Property Manager",
      departmentId: propertyMgmtDept.id,
      managerId: manager.id,
      startDate: new Date("2020-10-20"),
      principalPlaceOfWork: "Portfolio — Central",
    },
  ];

  const extraUsers = [];
  for (const extra of extras) {
    const created = await upsertUser({
      id: extra.id,
      email: extra.email,
      name: extra.name,
      role: extra.role,
      organizationId: pharos.id,
      managerId: extra.managerId,
      jobTitle: extra.jobTitle,
      startDate: extra.startDate,
      hoursPerDay: 7.5,
      hoursPerWeek: 37.5,
    });
    await prisma.user.update({
      where: { id: created.id },
      data: {
        departmentId: extra.departmentId,
        principalPlaceOfWork: extra.principalPlaceOfWork,
        payrollGroupId: monthlySalaried.id,
      },
    });
    extraUsers.push(created);
  }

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

  for (const u of [
    employee,
    partTime,
    compressed,
    manager,
    senior,
    orgAdmin,
    ...extraUsers,
  ]) {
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

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      type: "duvet_day",
      status: "approved",
      startDate: new Date("2026-05-12"),
      endDate: new Date("2026-05-12"),
      days: 1,
      reason: "Duvet day",
      decidedById: manager.id,
      decidedAt: new Date("2026-05-11"),
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-sales-1",
      type: "annual_leave",
      status: "approved",
      startDate: new Date("2026-07-01"),
      endDate: new Date("2026-07-03"),
      days: 3,
      reason: "Long weekend",
      decidedById: manager.id,
      decidedAt: new Date("2026-06-20"),
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      type: "sickness",
      status: "approved",
      startDate: new Date("2026-07-06"),
      endDate: new Date("2026-07-07"),
      days: 2,
      reason: "Migraine",
      decidedById: manager.id,
      decidedAt: new Date("2026-07-07"),
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-lettings-1",
      type: "unpaid_leave",
      status: "approved",
      startDate: new Date("2026-07-10"),
      endDate: new Date("2026-07-10"),
      days: 1,
      reason: "Personal appointment",
      decidedById: manager.id,
      decidedAt: new Date("2026-07-08"),
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-accounts-2",
      type: "toil",
      status: "approved",
      startDate: new Date("2026-07-09"),
      endDate: new Date("2026-07-09"),
      days: 0.4,
      hours: 3,
      startTime: "09:00",
      endTime: "12:00",
      reason: "TOIL morning after month-end",
      decidedById: "user-pharos-accounts-1",
      decidedAt: new Date("2026-07-08"),
    },
  });

  await prisma.absenceRequest.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-pm-1",
      type: "annual_leave",
      status: "approved",
      startDate: new Date("2026-04-14"),
      endDate: new Date("2026-04-17"),
      days: 4,
      reason: "Family trip",
      decidedById: manager.id,
      decidedAt: new Date("2026-04-01"),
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

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: employee.id,
      entryType: "claim",
      hours: 2.5,
      note: "Late viewing support",
      workedAt: new Date("2026-07-02"),
      status: "approved",
      outcome: "paid",
      decidedById: manager.id,
      decidedAt: new Date("2026-07-03"),
    },
  });

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-lettings-1",
      entryType: "claim",
      hours: 5,
      note: "Saturday open day",
      workedAt: new Date("2026-07-05"),
      status: "approved",
      outcome: "paid",
      decidedById: manager.id,
      decidedAt: new Date("2026-07-06"),
    },
  });

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-pm-1",
      entryType: "claim",
      hours: 6,
      note: "Emergency call-out — paid overtime before payroll",
      workedAt: new Date("2026-06-20"),
      status: "approved",
      outcome: "paid",
      decidedById: manager.id,
      decidedAt: new Date("2026-06-21"),
    },
  });

  await prisma.toilEntry.create({
    data: {
      organizationId: pharos.id,
      employeeId: "user-pharos-accounts-2",
      entryType: "claim",
      hours: 3,
      note: "Month-end close",
      workedAt: new Date("2026-07-01"),
      status: "approved",
      outcome: "toil",
      decidedById: "user-pharos-accounts-1",
      decidedAt: new Date("2026-07-02"),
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
    ...extraUsers.map((u) => u.id),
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
