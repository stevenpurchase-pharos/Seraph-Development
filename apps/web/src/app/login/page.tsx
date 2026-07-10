import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="login-page">
      <div className="login-card card">
        <h1>Pharos HR</h1>
        <p className="subtitle">
          People ops for multi-company teams — absences, contracts, and approvals.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
