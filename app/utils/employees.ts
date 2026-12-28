// utils/employees.ts — اسم الموظف كما يظهر في سجلاته، وبحث القوائم به

interface EmployeeRef {
  fullName?: string | null;
  employeeCode?: string | null;
  jobTitle?: string | null;
  phone?: string | null;
  deletedAt?: string | Date | null;
}

/** صاحب السجل يصل معه من السيرفر، والمحذوف يُعرف بعلامته */
export const employeeName = (employee?: EmployeeRef | null): string =>
  employee?.fullName
    ? employee.deletedAt
      ? `${employee.fullName} (محذوف)`
      : employee.fullName
    : "—";

export const employeeSearch = (
  employee?: EmployeeRef | null,
  extra: (string | null | undefined)[] = [],
) => ({
  text: [employee?.fullName, employee?.jobTitle, ...extra],
  phone: [employee?.phone],
  exact: [employee?.employeeCode],
});
