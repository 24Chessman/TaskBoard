// PasswordInput props: the same as Input (label, error, className, leadingIcon and native input props), without type.
// An Input with a show / hide button inside the right edge. The password starts hidden and is hidden again when the
// form is submitted (and with the component, when it unmounts). The value is not read or kept here.
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import IconButton from './IconButton.jsx';
import Input from './Input.jsx';

const PasswordInput = ({ className = '', ...rest }) => {
  const [visible, setVisible] = useState(false);
  const toggleRef = useRef(null);

  useEffect(() => {
    const form = toggleRef.current?.closest('form');
    if (!form) return undefined;
    const hide = () => setVisible(false);
    form.addEventListener('submit', hide);
    return () => form.removeEventListener('submit', hide);
  }, []);

  return (
    <Input
      {...rest}
      type={visible ? 'text' : 'password'}
      className={`password-input ${className}`}
      // while the text is visible, keep it away from spell checkers and mobile keyboard helpers
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
      trailing={
        <span ref={toggleRef} className="flex">
          <IconButton
            icon={visible ? EyeOff : Eye}
            label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          />
        </span>
      }
    />
  );
};

export default PasswordInput;
