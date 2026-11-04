import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

declare global {
  interface Window {
    studylinkInstallPrompt?: InstallPromptEvent;
  }
}

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches;
}

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalled);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (window.studylinkInstallPrompt) {
      setInstallPrompt(window.studylinkInstallPrompt);
    }
    const handleInstallAvailable = () => {
      if (window.studylinkInstallPrompt) {
        setInstallPrompt(window.studylinkInstallPrompt);
      }
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      window.studylinkInstallPrompt = undefined;
      setMessage('StudyLink is installed on this device.');
    };

    window.addEventListener('studylink-install-available', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('studylink-install-available', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) {
      setMessage(import.meta.env.DEV
        ? 'This development server cannot be installed. Open the production StudyLink site over HTTPS, then use your browser menu to install the app.'
        : 'Use your browser menu to choose “Add to Home Screen” or “Install app”. The site must be opened over HTTPS.');
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      window.studylinkInstallPrompt = undefined;
      setMessage(choice.outcome === 'accepted'
        ? 'StudyLink is being installed on this device.'
        : 'Installation was cancelled. You can install StudyLink later from your browser menu.');
    } catch (error) {
      console.error('StudyLink could not be installed from the browser prompt.', error);
      setMessage('The install prompt could not be opened. Use your browser menu to install StudyLink.');
    }
  }

  return (
    <section className="install-page container">
      <Card className="install-card">
        <p className="eyebrow">StudyLink for your phone</p>
        <h1>Take StudyLink with you</h1>
        <p>
          Install StudyLink from this page for an app-style experience on your phone.
          Your account and study data stay connected to the same live service.
        </p>

        <div className="install-actions">
          <button type="button" className="button button-primary" onClick={installApp} disabled={installed}>
            {installed ? 'StudyLink is installed' : 'Install StudyLink app'}
          </button>
          <Link to="/signup" className="button button-secondary">Create free account</Link>
          <Link to="/" className="button button-secondary">Continue in browser</Link>
        </div>

        {message ? <p className="install-status" role="status">{message}</p> : null}
        <p className="install-download-note">
          StudyLink installs from its production website as a web app; it does not download an APK file.
          The site must be deployed over HTTPS. A signed native Android APK is not published yet.
        </p>

        <div className="install-instructions">
          <h2>Install from your browser</h2>
          <ul>
            <li><strong>Android:</strong> open this page in Chrome, then choose “Install app” from the browser menu.</li>
            <li><strong>iPhone or iPad:</strong> open this page in Safari, tap Share, then choose “Add to Home Screen”.</li>
            <li><strong>Desktop:</strong> use the install icon in the address bar or your browser’s “Install StudyLink” menu item.</li>
          </ul>
          <p>Local development servers are not installable. Use the deployed HTTPS website; StudyLink requires an internet connection to sign in and sync your courses, groups, and resources.</p>
        </div>
      </Card>
    </section>
  );
}
