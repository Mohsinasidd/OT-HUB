import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSlot } from '../../api/slots';
import { getErrorMessage } from '../../api/client';
import ErrorBanner from '../../components/ErrorBanner';

export default function CreateSlotPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    date: '',
    startTime: '',
    endTime: '',
    headcountRequired: 1,
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await createSlot({ ...form, headcountRequired: Number(form.headcountRequired) });
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card card-form">
      <h1>Create OT Slot</h1>
      <ErrorBanner message={error} />
      <form onSubmit={handleSubmit}>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          value={form.title}
          onChange={(e) => update('title', e.target.value)}
          required
        />

        <label htmlFor="date">Date</label>
        <input
          id="date"
          type="date"
          value={form.date}
          onChange={(e) => update('date', e.target.value)}
          required
        />

        <label htmlFor="startTime">Start time</label>
        <input
          id="startTime"
          type="time"
          value={form.startTime}
          onChange={(e) => update('startTime', e.target.value)}
          required
        />

        <label htmlFor="endTime">End time</label>
        <input
          id="endTime"
          type="time"
          value={form.endTime}
          onChange={(e) => update('endTime', e.target.value)}
          required
        />

        <label htmlFor="headcountRequired">Headcount required</label>
        <input
          id="headcountRequired"
          type="number"
          min="1"
          max="50"
          value={form.headcountRequired}
          onChange={(e) => update('headcountRequired', e.target.value)}
          required
        />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create slot'}
        </button>
      </form>
    </div>
  );
}
