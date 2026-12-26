import "../dashboard-css";
import AuthPortal from "../../components/auth/AuthPortal";

export const metadata = {
  title: "Sign In",
  description: "Sign in to run your MadeMinds store.",
};

export default function LoginPage() {
  return <AuthPortal initialMode="login" />;
}
