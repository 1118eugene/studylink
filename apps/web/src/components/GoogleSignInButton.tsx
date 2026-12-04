import { useEffect, useRef, useState } from 'react';

type GoogleCredentialResponse = {
  credential?: string;
};

type GoogleIdentityApi = {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        auto_select: false;
      }) => void;
      renderButton: (
        element: HTMLElement,
        options: { theme: 'outline'; size: 'large'; text: 'signin_with' | 'signup_with'; width: number },
      ) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

type GoogleSignInButtonProps = {
  clientId: string;
  text: 'signin_with' | 'signup_with';
  disabled?: boolean;
  onCredential: (credential: string) => void;
};

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function GoogleSignInButton({
  clientId,
  text,
  disabled = false,
  onCredential,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const [scriptError, setScriptError] = useState('');

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId || disabled || !containerRef.current) return;

    let active = true;
    let script = document.querySelector<HTMLScriptElement>(`script[src="${GOOGLE_SCRIPT_URL}"]`);

    const renderGoogleButton = () => {
      const element = containerRef.current;
      if (!active || !element || !window.google) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) onCredentialRef.current(response.credential);
          else setScriptError('Google did not return a sign-in credential. Please try again.');
        },
        auto_select: false,
      });
      element.replaceChildren();
      window.google.accounts.id.renderButton(element, {
        theme: 'outline',
        size: 'large',
        text,
        width: Math.min(Math.max(element.clientWidth, 240), 400),
      });
    };

    const onScriptLoad = () => {
      if (window.google) renderGoogleButton();
      else if (active) setScriptError('Google sign-in could not be initialized. Please use email and password.');
    };
    const onScriptError = () => {
      if (active) setScriptError('Google sign-in could not be loaded. Please use email and password.');
    };

    if (window.google) {
      renderGoogleButton();
    } else {
      if (!script) {
        script = document.createElement('script');
        script.src = GOOGLE_SCRIPT_URL;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', onScriptLoad);
      script.addEventListener('error', onScriptError);
    }

    return () => {
      active = false;
      script?.removeEventListener('load', onScriptLoad);
      script?.removeEventListener('error', onScriptError);
    };
  }, [clientId, disabled, text]);

  if (!clientId) {
    return <p className="form-help google-signin-note">Google sign-in is not configured for this deployment. Email sign-in is still available.</p>;
  }

  return (
    <div className="google-signin-wrap">
      <div ref={containerRef} className="google-signin-button" />
      {scriptError ? <p className="form-help google-signin-note" role="status">{scriptError}</p> : null}
    </div>
  );
}

export default GoogleSignInButton;
