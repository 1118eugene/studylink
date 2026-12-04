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
      setMessage('Install is not available in this browser. Follow the steps below to add StudyLink to your device.');
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      window.studylinkInstallPrompt = undefined;
      setMessage(choice.outcome === 'accepted'
        ? 'StudyLink is being installed.'
        : 'Installation was cancelled. You can try again.');
    } catch (error) {
      console.error('StudyLink could not be installed from the browser prompt.', error);
      setMessage('The install prompt could not be opened. Follow the steps below to add StudyLink.');
    }
  }

  return (
    <section className="install-page container">
      <Card className="install-card">
        <p className="eyebrow">StudyLink for your phone</p>
        <h1>Install StudyLink</h1>
        <p>Add StudyLink to your device for quick access.</p>

        <div className="install-actions">
          <button type="button" className="button button-primary" onClick={installApp} disabled={installed}>
            {installed ? 'StudyLink is installed' : 'Install StudyLink app'}
          </button>
          <Link to="/signup" className="button button-secondary">Create free account</Link>
          <Link to="/" className="button button-secondary">Continue in browser</Link>
        </div>

        {message ? <p className="install-status" role="status">{message}</p> : null}

        <div className="install-instructions">
          <h2>Install steps</h2>
          <ul>
            <li><strong>Android:</strong> open this page in Chrome, then tap “Install app” in the browser menu.</li>
            <li><strong>iPhone or iPad:</strong> open this page in Safari, tap Share, then choose “Add to Home Screen”.</li>
            <li><strong>Desktop:</strong> use the install icon in the address bar or your browser’s “Install StudyLink” menu item.</li>
          </ul>
        </div>
      </Card>
    </section>
  );
}
