import { useCallback, useEffect, useState } from 'react';
import { listUsers, createUser, updateOtCap } from '../../api/users';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';

const DEPARTMENTS = ['Machining', 'Assembly', 'Quality', 'Dispatch'];

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  department: 'Machining',
  weeklyOtCapHours: 12,
};

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [capEdits, setCapEdits] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listUsers();
      setUsers(result.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { ...form };
      if (payload.role === 'admin') delete payload.department;
      if (payload.role !== 'employee') delete payload.weeklyOtCapHours;
      else payload.weeklyOtCapHours = Number(payload.weeklyOtCapHours);
      await createUser(payload);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCapSave(userId) {
    setError('');
    try {
      const value = Number(capEdits[userId]);
      await updateOtCap(userId, value);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div>
      <h1>Users</h1>

      <div className="card card-form">
        <h2>Create user</h2>
        <ErrorBanner message={formError} />
        <form onSubmit={handleCreate}>
          <label htmlFor="name">Name</label>
          <input id="name" value={form.name} onChange={(e) => update('name', e.target.value)} required />

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            required
          />

          <label htmlFor="role">Role</label>
          <select id="role" value={form.role} onChange={(e) => update('role', e.target.value)}>
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>

          {form.role !== 'admin' && (
            <>
              <label htmlFor="department">Department</label>
              <select
                id="department"
                value={form.department}
                onChange={(e) => update('department', e.target.value)}
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </>
          )}

          {form.role === 'employee' && (
            <>
              <label htmlFor="weeklyOtCapHours">Weekly OT cap (hours)</label>
              <input
                id="weeklyOtCapHours"
                type="number"
                min="0"
                max="168"
                value={form.weeklyOtCapHours}
                onChange={(e) => update('weeklyOtCapHours', e.target.value)}
              />
            </>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create user'}
          </button>
        </form>
      </div>

      <h2>All users</h2>
      {loading && <LoadingSpinner />}
      {!loading && error && <ErrorBanner message={error} />}
      {!loading && !error && users.length === 0 && <EmptyState />}
      {!loading && !error && users.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Department</th>
              <th>Weekly OT cap</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{user.role}</td>
                <td>{user.department || '-'}</td>
                <td>
                  {user.role === 'employee' ? (
                    <div className="button-row">
                      <input
                        type="number"
                        min="0"
                        max="168"
                        style={{ width: '70px' }}
                        value={capEdits[user._id] ?? user.weeklyOtCapHours}
                        onChange={(e) =>
                          setCapEdits((prev) => ({ ...prev, [user._id]: e.target.value }))
                        }
                      />
                      <button type="button" className="btn btn-secondary" onClick={() => handleCapSave(user._id)}>
                        Save
                      </button>
                    </div>
                  ) : (
                    '-'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
