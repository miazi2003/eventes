import ProtectedPage from '../protected-page';
export default function OrganizerLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedPage role="organizer">{children}</ProtectedPage>;
}
