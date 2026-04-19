import { useState } from 'react';
import { signIn, completeNewPassword } from './auth';

export default function Login({ onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const token = needsNewPassword
        ? await completeNewPassword(username, password, newPassword)
        : await signIn(username, password);
      onSuccess(token);
    } catch (err) {
      if (err.message === 'NEW_PASSWORD_REQUIRED') {
        setNeedsNewPassword(true);
        setError('First-time login — please set a permanent password.');
      } else {
        setError(err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-head">
          <div className="login-mark">Fleet Control / v2.0</div>
          <div className="login-title">Operator sign-in</div>
        </div>
        <form className="login-body" onSubmit={handleSubmit}>
          {error && <div className="error-box">{error}</div>}
          <div className="field">
            <label>Username or email</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          {needsNewPassword && (
            <div className="field">
              <label>New permanent password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          )}
          <button type="submit" className="btn-fill" disabled={loading}>
            {loading ? 'Authenticating…' : needsNewPassword ? 'Set password & enter' : 'Enter'}
          </button>
        </form>
      </div>
    </div>
  );
}
