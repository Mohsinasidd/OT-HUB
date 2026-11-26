import { useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorBanner from './ErrorBanner';
import { durationHours } from '../utils/date';

const EMPTY_VALUES = {
  title: '',
  date: '',
  startTime: '',
  endTime: '',
  headcountRequired: 1,
};

/**
 * Shared form for creating and editing OT slots, enforcing BR-1 and BR-8 constraints in the UI.
 */
export default function SlotForm({
  heading,
  initialValues = EMPTY_VALUES,
  approvedCount = 0,
  submitLabel,
  submittingLabel,
  onSubmit,
  cancelTo = null,
  serverError = '',
}) {
  const [form, setForm] = useState({
    title: initialValues.title ?? '',
    date: initialValues.date ?? '',
    startTime: initialValues.startTime ?? '',
    endTime: initialValues.endTime ?? '',
    headcountRequired: initialValues.headcountRequired ?? 1,
  });
  const [validationError, setValidationError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const scheduleLocked = approvedCount > 0;
  const minHeadcount = Math.max(1, approvedCount);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function validateForm() {
    if (form.title.trim().length < 2) {
      return 'Title must be at least 2 characters.';
    }
    if (!scheduleLocked) {
      const hours = durationHours(form.startTime, form.endTime);
      if (hours <= 0) {
        return 'End time must be after start time.';
      }
      if (hours > 6) {
        return 'A slot cannot last more than 6 hours.';
      }
    }
    const headcount = Number(form.headcountRequired);
    if (!Number.isInteger(headcount) || headcount < minHeadcount || headcount > 50) {
      return `Headcount must be a whole number between ${minHeadcount} and 50.`;
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientError = validateForm();
    if (clientError) {
      setValidationError(clientError);
      return;
    }

    setValidationError('');
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        headcountRequired: Number(form.headcountRequired),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card card-form">
      <h1>{heading}</h1>
      <ErrorBanner message={validationError || serverError} />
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
          disabled={scheduleLocked}
          required
        />

        <label htmlFor="startTime">Start time</label>
        <input
          id="startTime"
          type="time"
          value={form.startTime}
          onChange={(e) => update('startTime', e.target.value)}
          disabled={scheduleLocked}
          required
        />

        <label htmlFor="endTime">End time</label>
        <input
          id="endTime"
          type="time"
          value={form.endTime}
          onChange={(e) => update('endTime', e.target.value)}
          disabled={scheduleLocked}
          required
        />

        {scheduleLocked && (
          <p className="muted">
            Date and time cannot be changed because {approvedCount} signup
            {approvedCount === 1 ? ' is' : 's are'} already approved.
          </p>
        )}

        <label htmlFor="headcountRequired">Headcount required</label>
        <input
          id="headcountRequired"
          type="number"
          min={minHeadcount}
          max="50"
          value={form.headcountRequired}
          onChange={(e) => update('headcountRequired', e.target.value)}
          required
        />

        <div className="button-row" style={{ marginTop: '1rem' }}>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? submittingLabel : submitLabel}
          </button>
          {cancelTo && (
            <Link to={cancelTo} className="btn btn-secondary">
              Cancel
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
