'use client';
import { useEffect, useState } from 'react';
export default function ProtectedPage({ role, children }: { role: string; children: React.ReactNode }) {
  const [checkedRole, setCheckedRole] = useState('');
  const [message, setMessage] = useState('Checking access...');
  useEffect(() => {
    let active = true;
    async function checkAccess() {
      try {
        const response = await fetch('/api/private/' + role, { cache: 'no-store' });
        if (response.status === 401) {
          location.replace('/login?next=' + encodeURIComponent(location.pathname)); return;
        }
        if (!response.ok) throw new Error(response.status === 403 ? 'You do not have access to this page.' : 'Unable to check access. Please refresh.');
        if (active) setCheckedRole(role);
      } catch (error) { if (active) setMessage(error instanceof Error ? error.message : 'Unable to check access'); }
    }
    void checkAccess();
    return () => { active = false; };
  }, [role]);
  return checkedRole === role ? children : <p role="status">{message}</p>;
}
