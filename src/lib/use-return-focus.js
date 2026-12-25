import { useState } from 'react';

// For a dialog that exists only while it is open. Radix gives the focus back to
// the dialog's own trigger, and a dialog opened from state has none, so a
// keyboard user would start again from the top of the page. Pass the result to
// the content's `onCloseAutoFocus`.
export function useReturnFocus() {
  const [opener] = useState(() => document.activeElement);
  return (event) => {
    event.preventDefault();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    // The button is gone with its row, or cannot be used now.
    if (document.activeElement !== opener) {
      document.getElementById('main')?.focus({ preventScroll: true });
    }
  };
}
