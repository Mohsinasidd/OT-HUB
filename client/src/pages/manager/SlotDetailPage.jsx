import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getSlot, listSlotSignups } from '../../api/slots';
import { decideSignup } from '../../api/signups';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';

export default function SlotDetailPage() {
  const { id } = useParams();
  const [slot, setSlot] = useState(null);
  const [signups, setSignups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [slotResult, signupsResult] = await Promise.all([getSlot(id), listSlotSignups(id)]);
      setSlot(slotResult);
      setSignups(signupsResult);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDecision(signupId, decision) {
    setActionError('');
    setBusyId(signupId);
    try {
      await decideSignup(signupId, decision);
      await load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!slot) return <EmptyState message="Slot not found." />;

  return (
    <div>
      <p>
        <Link to="/">&larr; Back to slots</Link>
      </p>
      <div className="page-header">
        <h1>{slot.title}</h1>
        {slot.status !== 'cancelled' && (
          <Link to={`/slots/${slot._id}/edit`} className="btn btn-secondary" style={{ marginTop: 0 }}>
            Edit slot
          </Link>
        )}
      </div>
      <p className="muted">
        {slot.department} &middot; {slot.date} &middot; {slot.startTime} - {slot.endTime} &middot;{' '}
        <StatusBadge status={slot.status} /> &middot; {slot.approvedCount}/{slot.headcountRequired}{' '}
        approved
      </p>

      <ErrorBanner message={actionError} />

      <h2>Signups</h2>
      {signups.length === 0 ? (
        <EmptyState message="No one has signed up for this slot yet." />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Status</th>
              <th>Weekly hours vs cap</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {signups.map((signup) => (
              <tr key={signup._id}>
                <td>
                  {signup.employee.name}
                  <br />
                  <span className="muted">{signup.employee.email}</span>
                </td>
                <td>
                  <StatusBadge status={signup.status} />
                </td>
                <td>
                  {signup.status === 'pending'
                    ? `${signup.currentWeeklyHours}h / ${signup.employee.weeklyOtCapHours}h`
                    : '-'}
                </td>
                <td>
                  {signup.status === 'pending' && (
                    <div className="button-row">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busyId === signup._id}
                        onClick={() => handleDecision(signup._id, 'approve')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={busyId === signup._id}
                        onClick={() => handleDecision(signup._id, 'reject')}
                      >
                        Reject
                      </button>
                    </div>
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
