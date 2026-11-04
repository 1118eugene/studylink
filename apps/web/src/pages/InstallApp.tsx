import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/Card';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches;
}

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalled);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setMessage('StudyLink is installed on this device.');
    };

    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function installApp() {
    if (!installPrompt) {
      setMessage('Use your browser menu to choose “Add to Home Screen” or “Install app”.');
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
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
          Use the browser install flow for the best experience on Android, iPhone, and desktop.
          If a dedicated APK is published later, it will be linked here from the public download route.
        </p>

        <div className="install-instructions">
          <h2>Install from your browser</h2>
          <ul>
            <li><strong>Android:</strong> open this page in Chrome, then choose “Install app” from the browser menu.</li>
            <li><strong>iPhone or iPad:</strong> open this page in Safari, tap Share, then choose “Add to Home Screen”.</li>
            <li><strong>Desktop:</strong> use the install icon in the address bar or your browser’s “Install StudyLink” menu item.</li>
          </ul>
          <p>StudyLink requires an internet connection to sign in and sync your courses, groups, and resources.</p>
        </div>
      </Card>
    </section>
  );
}
