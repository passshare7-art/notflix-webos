import React, { useEffect } from 'react';

export function IntroSplash({
  soundEnabled,
  onDone,
}: {
  soundEnabled: boolean;
  onDone: () => void;
}) {
  useEffect(() => {
    const cap = window.setTimeout(onDone, 5000);
    const skip = () => onDone();
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(cap);
      window.removeEventListener('keydown', skip);
    };
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      style={{
        position: 'fixed',
        inset: 0,
        background: '#000000',
        zIndex: 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
      }}
    >
      <video
        src="./assets/video/notflix_intro_v1.mp4"
        autoPlay
        muted={!soundEnabled}
        playsInline
        onEnded={onDone}
        onError={onDone}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </div>
  );
}
