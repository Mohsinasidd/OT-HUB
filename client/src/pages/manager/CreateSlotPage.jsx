import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSlot } from '../../api/slots';
import { getErrorMessage } from '../../api/client';
import SlotForm from '../../components/SlotForm';

export default function CreateSlotPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  async function handleCreate(values) {
    setError('');
    try {
      await createSlot(values);
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <SlotForm
      heading="Create OT Slot"
      submitLabel="Create slot"
      submittingLabel="Creating..."
      onSubmit={handleCreate}
      serverError={error}
    />
  );
}
