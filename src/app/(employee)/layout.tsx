import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { EmployeeShell } from "@/components/employee/EmployeeShell";

export const dynamic = "force-dynamic";

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <EmployeeShell
      userName={session.name}
      employeeCode={session.employeeCode}
      role={session.role}
    >
      {children}
    </EmployeeShell>
  );
}
