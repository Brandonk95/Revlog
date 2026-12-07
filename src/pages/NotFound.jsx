import { Link } from 'react-router-dom';

export default function NotFound({ what = 'page' }) {
  return (
    <div className="page">
      <div className="empty">
        That {what} doesn’t exist.{' '}
        <Link to="/" style={{ color: 'var(--accent)' }}>
          Back to the garage
        </Link>
      </div>
    </div>
  );
}
