export default function EmptyState({ message = 'Nothing to show here yet.' }) {
  return <div className="state-message">{message}</div>;
}
