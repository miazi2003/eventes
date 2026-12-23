import ProtectedPage from '../protected-page';
export default function AttendeeLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedPage role="attendee">{children}</ProtectedPage>;
}
