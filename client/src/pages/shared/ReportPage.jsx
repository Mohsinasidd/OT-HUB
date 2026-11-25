import { useEffect, useState } from 'react';
import { getMonthlyReport } from '../../api/reports';
import { getErrorMessage } from '../../api/client';
import { currentMonthValue } from '../../utils/date';
import { downloadCsv } from '../../utils/csv';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';

export default function ReportPage() {
  const [month, setMonth] = useState(currentMonthValue());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await getMonthlyReport(month);
        setReport(data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [month]);

  function handleExport() {
    if (!report) return;
    downloadCsv(
      `ot-report-${report.month}.csv`,
      ['Employee', 'Email', 'Department', 'Slots', 'Total hours', 'Weekly cap'],
      report.rows.map((row) => [
        row.name,
        row.email,
        row.department,
        row.slotCount,
        row.totalHours,
        row.weeklyOtCapHours,
      ])
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Monthly OT Report</h1>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>

      {loading && <LoadingSpinner />}
      {!loading && error && <ErrorBanner message={error} />}

      {!loading && !error && report && report.rows.length === 0 && (
        <EmptyState message="No approved OT hours for this month." />
      )}

      {!loading && !error && report && report.rows.length > 0 && (
        <>
          <button type="button" className="btn btn-secondary" onClick={handleExport}>
            Export CSV
          </button>
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                <th>Slots</th>
                <th>Total hours</th>
                <th>Weekly cap</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.employeeId}>
                  <td>
                    {row.name}
                    <br />
                    <span className="muted">{row.email}</span>
                  </td>
                  <td>{row.department}</td>
                  <td>{row.slotCount}</td>
                  <td>{row.totalHours}</td>
                  <td>{row.weeklyOtCapHours}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Grand total</td>
                <td>{report.grandTotalHours}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </>
      )}
    </div>
  );
}
