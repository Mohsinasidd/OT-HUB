import { useCallback, useEffect, useState } from 'react';
import { listSlots, signUpForSlot } from '../../api/slots';
import { withdrawSignup } from '../../api/signups';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { durationHours } from '../../utils/date';

export default function OpenSlotsPage() {
  const [status, setStatus] = useState('open');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = status === 'all' ? {} : { status };
      const result = await listSlots(params);
      setSlots(result.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSignUp(slotId) {
    setActionError('');
    setBusyId(slotId);
    try {
      await signUpForSlot(slotId);
      await load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleWithdraw(slot) {
    setActionError('');
    setBusyId(slot._id);
    try {
      await withdrawSignup(slot.mySignupId);
      await load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Open OT Slots</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="open">Open</option>
          <option value="filled">Filled</option>
          <option value="cancelled">Cancelled</option>
          <option value="all">All</option>
        </select>
      </div>

      <ErrorBanner message={actionError} />

      {loading && <LoadingSpinner />}
      {!loading && error && <ErrorBanner message={error} />}
      {!loading && !error && slots.length === 0 && <EmptyState message="No slots match this filter." />}

      {!loading && !error && slots.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Date</th>
              <th>Time</th>
              <th>Duration</th>
              <th>Spots left</th>
              <th>Your status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot._id}>
                <td>{slot.title}</td>
                <td>{slot.date}</td>
                <td>
                  {slot.startTime} - {slot.endTime}
                </td>
                <td>{durationHours(slot.startTime, slot.endTime)}h</td>
                <td>{slot.spotsLeft}</td>
                <td>
                  {slot.mySignupStatus ? <StatusBadge status={slot.mySignupStatus} /> : '-'}
                </td>
                <td>
                  {!slot.mySignupStatus && slot.status === 'open' && slot.spotsLeft > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busyId === slot._id}
                      onClick={() => handleSignUp(slot._id)}
                    >
                      I'm available
                    </button>
                  )}
                  {(slot.mySignupStatus === 'pending' || slot.mySignupStatus === 'approved') && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busyId === slot._id}
                      onClick={() => handleWithdraw(slot)}
                    >
                      Withdraw
                    </button>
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
