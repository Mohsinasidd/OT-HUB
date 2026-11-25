import { useEffect, useState } from 'react';
import { listMySignups, getMyWeeklySummary } from '../../api/signups';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';
import ProgressBar from '../../components/ProgressBar';
import { durationHours } from '../../utils/date';

export default function MyOTPage() {
  const [signups, setSignups] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [signupsResult, summaryResult] = await Promise.all([
          listMySignups(),
          getMyWeeklySummary(),
        ]);
        setSignups(signupsResult.items);
        setSummary(summaryResult);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <div>
      <h1>My OT</h1>

      {summary && (
        <div className="card">
          <h2>This week's OT</h2>
          <ProgressBar value={summary.currentWeeklyHours} max={summary.weeklyOtCapHours} />
        </div>
      )}

      <h2>Signup history</h2>
      {signups.length === 0 ? (
        <EmptyState message="You have not signed up for any OT slots yet." />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Slot</th>
              <th>Date</th>
              <th>Time</th>
              <th>Duration</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {signups.map((signup) => (
              <tr key={signup._id}>
                <td>{signup.slot?.title || 'Slot removed'}</td>
                <td>{signup.slot?.date}</td>
                <td>
                  {signup.slot?.startTime} - {signup.slot?.endTime}
                </td>
                <td>
                  {signup.slot ? `${durationHours(signup.slot.startTime, signup.slot.endTime)}h` : '-'}
                </td>
                <td>
                  <StatusBadge status={signup.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
