import DashboardLayout from "../dashboard-layout";
import ProtectedPage from "../protected-page";
export default function AttendeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProtectedPage role="attendee"><DashboardLayout role="attendee" title="Bookings">{children}</DashboardLayout></ProtectedPage>;
}
