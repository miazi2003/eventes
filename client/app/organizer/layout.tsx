import DashboardLayout from "../dashboard-layout";
import ProtectedPage from "../protected-page";
export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProtectedPage role="organizer"><DashboardLayout role="organizer" title="My events">{children}</DashboardLayout></ProtectedPage>;
}
