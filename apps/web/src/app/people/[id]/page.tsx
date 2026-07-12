import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PhotoUpload } from "@/components/PhotoUpload";
import { WorkingPatternForm } from "@/components/WorkingPatternForm";
import { PersonalDetailsForm } from "@/components/PersonalDetailsForm";
import {
  BankHolidaysPanel,
  type BankHolidayRow,
} from "@/components/BankHolidaysPanel";
import { AbsenceActions } from "@/components/AbsenceWidgets";
import { LeaveBalancesPanel } from "@/components/LeaveBalancesPanel";
import { AccountCard } from "@/components/AccountCard";
import { EmploymentCard } from "@/components/EmploymentCard";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { syncBankHolidayDeductions } from "@/lib/bankHolidays";
import { getLeaveBalances } from "@/lib/leaveBalances";
import { canViewPerson, getTeamMemberIds } from "@/lib/team";
import {
  ABSENCE_TYPE_LABELS,
  bankHolidaysInRange,
  canManageDepartments,
  canManagePayroll,
  describeWorkingPattern,
  formatAbsenceDuration,
  getLeaveYearBounds,
  parseWorkDaysMask,
  roleAtLeast,
  toDateKey,
  type AbsenceType,
  type UserRole,
  type WorkingPatternType,
} from "@pharos-hr/shared";
import { format } from "date-fns";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  if (!(await canViewPerson(session, id))) {
    redirect("/people");
  }

  const existing = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId },
    select: { isEmployee: true },
  });
  if (existing?.isEmployee) {
    await syncBankHolidayDeductions(id);
  }

  const person = await prisma.user.findFirst({
    where: { id, organizationId: session.organizationId, archivedAt: null },
    include: {
      manager: { select: { id: true, name: true } },
      contract: { include: { template: true } },
      organization: true,
      bankHolidayOverrides: true,
      payrollGroup: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true, code: true } },
      absenceRequests: {
        orderBy: { startDate: "desc" },
        take: 15,
      },
    },
  });

  if (!person) notFound();

  const isOwn = session.id === person.id;
  const canEditProfile = isOwn || roleAtLeast(session.role, "hr_admin");
  const canEditStaffDetails = roleAtLeast(session.role, "hr_admin");
  const canEditPayrollGroup = canManagePayroll(session.role);
  const canEditDepartment = canManageDepartments(session.role);
  const isHr = roleAtLeast(session.role, "hr_admin");
  const isManager = roleAtLeast(session.role, "manager");
  const teamIds = isManager
    ? await getTeamMemberIds(session.id, session.organizationId)
    : [];
  const canManageBankHolidays =
    isHr || (isManager && !isOwn && teamIds.includes(person.id));
  const title = isOwn ? "My profile" : person.name;

  const payrollGroups = await prisma.payrollGroup.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });
  const departments = await prisma.department.findMany({
    where: {
      organizationId: session.organizationId,
      archivedAt: null,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });
  const managerOptions = canEditStaffDetails
    ? await prisma.user.findMany({
        where: {
          organizationId: session.organizationId,
          archivedAt: null,
          isEmployee: true,
          NOT: { id: person.id },
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, jobTitle: true },
      })
    : [];

  const patternSummary = describeWorkingPattern({
    type: person.workingPatternType as WorkingPatternType,
    workDaysMask: person.workDaysMask,
    compressedDayOff: person.compressedDayOff,
    hoursPerDay: person.hoursPerDay,
    hoursPerWeek: person.hoursPerWeek,
  });

  const leaveBounds = getLeaveYearBounds(
    person.organization.leaveYearStartMonth,
    person.organization.leaveYearStartDay
  );
  const workDays = parseWorkDaysMask(person.workDaysMask);
  const overrideKeys = new Set(
    person.bankHolidayOverrides.map((o) => toDateKey(o.holidayDate))
  );
  const bankHolidayRows: BankHolidayRow[] = bankHolidaysInRange(
    leaveBounds.start,
    leaveBounds.end
  ).map((h) => {
    const date = new Date(`${h.date}T12:00:00`);
    if (person.worksBankHolidays) {
      return { ...h, status: "works_bank_holidays" as const };
    }
    if (!workDays[date.getDay()]) {
      return { ...h, status: "not_applicable" as const };
    }
    if (overrideKeys.has(h.date)) {
      return { ...h, status: "worked_override" as const };
    }
    return { ...h, status: "deducted" as const };
  });

  const leaveBalances = person.isEmployee
    ? await getLeaveBalances(person.id)
    : null;

  return (
    <AppShell active={isOwn ? `/people/${person.id}` : "/people"}>
      <div className="page-header">
        <div>
          <p className="muted" style={{ marginBottom: "0.35rem" }}>
            <Link href="/people">← People</Link>
          </p>
          <h1>{title}</h1>
          <p>
            {person.isEmployee
              ? "Employee record"
              : "Software user account (basic details only)"}
          </p>
        </div>
        <PhotoUpload
          personId={person.id}
          photoPath={person.photoPath}
          canEdit={canEditProfile}
          name={person.name}
        />
      </div>

      {leaveBalances ? <LeaveBalancesPanel balances={leaveBalances} /> : null}

      <div className="grid" style={{ marginBottom: "1.25rem" }}>
        <AccountCard
          personId={person.id}
          canEdit={canEditStaffDetails}
          createdAt={person.createdAt}
          role={person.role as UserRole}
          initial={{
            name: person.name,
            email: person.email,
            jobTitle: person.jobTitle ?? "",
          }}
        />

        {person.isEmployee ? (
          <EmploymentCard
            personId={person.id}
            canEditPersonal={canEditProfile}
            canEditManager={canEditStaffDetails}
            canEditDepartment={canEditDepartment}
            canEditPayrollGroup={canEditPayrollGroup}
            managers={managerOptions}
            departments={departments}
            payrollGroups={payrollGroups}
            initial={{
              name: person.name,
              email: person.email,
              jobTitle: person.jobTitle ?? "",
              managerId: person.managerId ?? "",
              managerName: person.manager?.name ?? null,
              organisationLabel: `${person.organization.legalName}${
                person.organization.tradingAs
                  ? ` t/a ${person.organization.tradingAs}`
                  : ""
              }`,
              startDate: person.startDate
                ? format(person.startDate, "yyyy-MM-dd")
                : "",
              continuousEmploymentStart: person.continuousEmploymentStart
                ? format(person.continuousEmploymentStart, "yyyy-MM-dd")
                : "",
              principalPlaceOfWork: person.principalPlaceOfWork ?? "",
              departmentId: person.departmentId ?? "",
              departmentName: person.department?.name ?? null,
              gender: person.gender ?? "",
              payrollGroupId: person.payrollGroupId ?? "",
              payrollGroupName: person.payrollGroup?.name ?? null,
              fte: person.fte,
              hoursPerWeek: person.hoursPerWeek,
              proRataHolidayDays: person.contract?.proRataHolidayDays ?? null,
              patternSummary,
              worksBankHolidays: person.worksBankHolidays,
            }}
          />
        ) : null}
      </div>

      {person.isEmployee ? (
        <>
          <PersonalDetailsForm
            personId={person.id}
            canEdit={canEditProfile}
            initial={{
              dateOfBirth: person.dateOfBirth
                ? format(person.dateOfBirth, "yyyy-MM-dd")
                : "",
              personalEmail: person.personalEmail ?? "",
              workEmail: person.workEmail ?? person.email,
              personalMobile: person.personalMobile ?? "",
              workPhone: person.workPhone ?? "",
              addressLine1: person.addressLine1 ?? "",
              addressLine2: person.addressLine2 ?? "",
              addressCity: person.addressCity ?? "",
              addressCounty: person.addressCounty ?? "",
              addressPostcode: person.addressPostcode ?? "",
            }}
          />
          <WorkingPatternForm
            personId={person.id}
            canEdit={canEditProfile}
            initial={{
              type: person.workingPatternType as WorkingPatternType,
              workDays: parseWorkDaysMask(person.workDaysMask),
              compressedDayOff: person.compressedDayOff,
              hoursPerDay: person.hoursPerDay,
              hoursPerWeek: person.hoursPerWeek,
              worksBankHolidays: person.worksBankHolidays,
              notes: person.workPatternNotes ?? "",
            }}
          />
          <BankHolidaysPanel
            personId={person.id}
            worksBankHolidays={person.worksBankHolidays}
            canManage={canManageBankHolidays}
            rows={bankHolidayRows}
          />
        </>
      ) : null}

      {person.isEmployee && person.contract ? (
        <div className="card" style={{ marginBottom: "1.25rem" }}>
          <h2>Contract</h2>
          <dl className="detail-list">
            <div>
              <dt>Template</dt>
              <dd>{person.contract.template?.name ?? "Custom"}</dd>
            </div>
            <div>
              <dt>Full-time entitlement</dt>
              <dd>{person.contract.fullTimeDays} days</dd>
            </div>
            <div>
              <dt>Contract FTE</dt>
              <dd>{person.contract.fte}</dd>
            </div>
            <div>
              <dt>Contract start</dt>
              <dd>{format(person.contract.startDate, "dd MMM yyyy")}</dd>
            </div>
            <div>
              <dt>Extra clauses</dt>
              <dd>{person.contract.extraClauses?.trim() || "None"}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {person.isEmployee ? (
        <div className="card">
          <h2>Recent absences</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {person.absenceRequests.map((a) => {
                  const canDecide =
                    a.employeeId !== session.id &&
                    a.type !== "bank_holiday" &&
                    (isHr || (isManager && teamIds.includes(a.employeeId)));
                  return (
                    <tr key={a.id}>
                      <td>{ABSENCE_TYPE_LABELS[a.type as AbsenceType]}</td>
                      <td>
                        {format(a.startDate, "dd MMM yyyy")}
                        {a.startDate.getTime() !== a.endDate.getTime() ? (
                          <> – {format(a.endDate, "dd MMM yyyy")}</>
                        ) : null}
                        {a.startTime && a.endTime ? (
                          <div className="muted">
                            {a.startTime}–{a.endTime}
                          </div>
                        ) : null}
                        {a.reason ? (
                          <div className="muted">{a.reason}</div>
                        ) : null}
                      </td>
                      <td>{formatAbsenceDuration(a.days, a.hours)}</td>
                      <td>
                        <span className={`badge ${a.status}`}>
                          {a.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td>
                        {a.type === "bank_holiday" ? (
                          <span className="muted">Managed above</span>
                        ) : (
                          <AbsenceActions
                            absenceId={a.id}
                            status={a.status}
                            isOwner={isOwn && a.employeeId === session.id}
                            canDecide={canDecide}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
                {person.absenceRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted">
                      No absence requests yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            This account is for using the software only. There is no employee
            file, contract, or absence history attached.
          </p>
        </div>
      )}
    </AppShell>
  );
}
