import type { MouseEvent, MouseEventHandler } from 'react';
import { Link, useNavigate } from 'react-router-dom';

type DownloadAppLinkProps = {
  className: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

function DownloadAppLink({ className, onClick }: DownloadAppLinkProps) {
  const navigate = useNavigate();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    const installPrompt = window.studylinkInstallPrompt;
    if (installPrompt) event.preventDefault();
    onClick?.(event);

    if (!installPrompt) return;

    void (async () => {
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        window.studylinkInstallPrompt = undefined;
        if (choice.outcome === 'dismissed') navigate('/install');
      } catch (error: unknown) {
        console.error('StudyLink could not be installed from the browser prompt.', error);
        window.studylinkInstallPrompt = undefined;
        navigate('/install');
      }
    })();
  }

  return (
    <Link to="/install" className={className} onClick={handleClick}>
      Download app
    </Link>
  );
}

export default DownloadAppLink;
