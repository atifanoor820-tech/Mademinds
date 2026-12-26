import "../dashboard-css";
import AuthPortal from "../../components/auth/AuthPortal";

export const metadata = {
  title: "Create your account",
  description: "Create the login you use to run your MadeMinds store.",
};

export default function SignupPage() {
  return <AuthPortal initialMode="register" />;
}
