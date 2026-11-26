import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getSlot, updateSlot } from '../../api/slots';
import { getErrorMessage } from '../../api/client';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import SlotForm from '../../components/SlotForm';

export default function EditSlotPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [slot, setSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    getSlot(id)
      .then((data) => {
        if (active) setSlot(data);
      })
      .catch((err) => {
        if (active) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleUpdate(values) {
    setSubmitError('');
    const payload = {};
    if (values.title !== slot.title) payload.title = values.title;
    if (values.headcountRequired !== slot.headcountRequired) {
      payload.headcountRequired = values.headcountRequired;
    }
    if (slot.approvedCount === 0) {
      if (values.date !== slot.date) payload.date = values.date;
      if (values.startTime !== slot.startTime) payload.startTime = values.startTime;
      if (values.endTime !== slot.endTime) payload.endTime = values.endTime;
    }

    if (Object.keys(payload).length === 0) {
      navigate(`/slots/${id}`);
      return;
    }

    try {
      await updateSlot(id, payload);
      navigate(`/slots/${id}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    }
  }

  if (loading) return <LoadingSpinner />;
  if (loadError) return <ErrorBanner message={loadError} />;
  if (!slot) return <EmptyState message="Slot not found." />;

  if (slot.status === 'cancelled') {
    return (
      <div>
        <p>
          <Link to={`/slots/${id}`}>&larr; Back to slot</Link>
        </p>
        <ErrorBanner message="Cancelled slots cannot be edited." />
      </div>
    );
  }

  return (
    <div>
      <p>
        <Link to={`/slots/${id}`}>&larr; Back to slot</Link>
      </p>
      <SlotForm
        heading="Edit OT Slot"
        initialValues={slot}
        approvedCount={slot.approvedCount}
        submitLabel="Save changes"
        submittingLabel="Saving..."
        onSubmit={handleUpdate}
        cancelTo={`/slots/${id}`}
        serverError={submitError}
      />
    </div>
  );
}
