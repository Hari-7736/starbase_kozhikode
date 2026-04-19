import { useEffect, useState } from 'react';
import Login from './Login';
import Dashboard from './Dashboard';
import { getToken } from './auth';

export default function App() {
  const [authed, setAuthed] = useState(null);

  useEffect(() => {
    getToken().then((t) => setAuthed(!!t));
  }, []);

  if (authed === null) return null;
  if (!authed) return <Login onSuccess={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => setAuthed(false)} />;
}
