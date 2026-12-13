import { useState } from 'react';
import Icon from './Icon.jsx';

/** Password <input> with a Show / Hide toggle. Takes the same props as <input>. */
export default function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <span className="pw-wrap">
      <input {...props} type={show ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="pw-toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        title={show ? 'Hide password' : 'Show password'}
      >
        <Icon name={show ? 'eye-off' : 'eye'} size={18} />
        <span>{show ? 'Hide' : 'Show'}</span>
      </button>
    </span>
  );
}
