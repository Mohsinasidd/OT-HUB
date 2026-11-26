import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSlots, cancelSlot } from '../../api/slots';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import { durationHours } from '../../utils/date';

export default function SlotsPage() {
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (status !== 'all') params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      const result = await listSlots(params);
      setSlots(result.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel(slotId) {
    setActionError('');
    try {
      await cancelSlot(slotId);
      await load();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>OT Slots</h1>
      </div>

      <div className="filter-bar">
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="filled">Filled</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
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
              <th>Headcount</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot._id}>
                <td>
                  <Link to={`/slots/${slot._id}`}>{slot.title}</Link>
                </td>
                <td>{slot.date}</td>
                <td>
                  {slot.startTime} - {slot.endTime}
                </td>
                <td>{durationHours(slot.startTime, slot.endTime)}h</td>
                <td>
                  {slot.approvedCount}/{slot.headcountRequired}
                </td>
                <td>
                  <StatusBadge status={slot.status} />
                </td>
                <td>
                  {slot.status !== 'cancelled' && (
                    <div className="button-row">
                      <Link to={`/slots/${slot._id}/edit`} className="btn btn-secondary">
                        Edit
                      </Link>
                      <button type="button" className="btn btn-danger" onClick={() => handleCancel(slot._id)}>
                        Cancel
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
