import React, { useState } from 'react';
import { AVATAR_COLORS, useApp } from '../store/AppContext';
import { t } from '../services/i18n';
import { KidsLogo, NotflixWordmark } from '../components/NotflixIcons';
import { isKidsAgeLimit, AGE_LEVEL_ORDER, AGE_LEVEL_LABEL } from '../services/ageRating';
import { AgeLevel, UserProfile } from '../types/models';

export function ProfileScreen() {
  const {
    profiles,
    switchProfile,
    createProfile,
    updateProfile,
    deleteProfile,
    settings,
    showToast,
    sound,
  } = useApp();
  const lang = settings.appearance.language;
  const [manageMode, setManageMode] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(AVATAR_COLORS[0]);
  const [newIsKids, setNewIsKids] = useState(false);
  const [pinPrompt, setPinPrompt] = useState<{ profile: UserProfile; input: string } | null>(null);
  const [newPin, setNewPin] = useState('');

  const handleSelect = (p: UserProfile) => {
    sound('select');
    if (manageMode) {
      setEditing({ ...p });
      setNewPin('');
      return;
    }
    if (p.pinEnabled && p.localPinHash) {
      setPinPrompt({ profile: p, input: '' });
      return;
    }
    switchProfile(p.id);
  };

  const handlePinSubmit = () => {
    if (!pinPrompt) return;
    if (pinPrompt.input === pinPrompt.profile.localPinHash) {
      const target = pinPrompt.profile;
      setPinPrompt(null);
      switchProfile(target.id);
    } else {
      showToast('Incorrect PIN');
      setPinPrompt({ ...pinPrompt, input: '' });
    }
  };

  return (
    <div className="nf-profiles-screen">
      <div style={{ marginBottom: 16 }}>
        <NotflixWordmark height={62} />
      </div>
      <h1 className="nf-profiles-title">{t(lang, 'whosWatching')}</h1>
      <p className="nf-profiles-sub">
        {manageMode ? 'Select a profile to edit settings, age limit, or PIN' : t(lang, 'selectProfile')}
      </p>

      <div className="nf-profiles-grid">
        {profiles.map((p, idx) => {
          const kids = isKidsAgeLimit(p.ageLimit);
          return (
            <button
              key={p.id}
              data-focusable="true"
              autoFocus={idx === 0}
              className="nf-profile-card"
              onClick={() => handleSelect(p)}
              onContextMenu={(e) => {
                e.preventDefault();
                setEditing({ ...p });
              }}
            >
              <div className="nf-profile-avatar-ring">
                <div className="nf-profile-avatar" style={{ background: p.avatarColorHex }}>
                  {kids ? <KidsLogo size={54} onAvatar /> : p.name.charAt(0).toUpperCase()}
                </div>
                {p.isPrimary && <div className="nf-profile-star">★</div>}
                {p.pinEnabled && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      background: '#18181D',
                      border: '2px solid #F4F4F5',
                      borderRadius: '50%',
                      width: 38,
                      height: 38,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 18,
                    }}
                    title="PIN Locked"
                  >
                    🔒
                  </div>
                )}
              </div>
              <div className="nf-profile-name">
                <span>{p.name}</span>
                {kids && <KidsLogo size={24} />}
              </div>
              {p.isPrimary && <div className="nf-profile-primary-tag">{t(lang, 'primary')}</div>}
              {manageMode && <div style={{ fontSize: 20, color: 'var(--nf-accent)' }}>Edit</div>}
            </button>
          );
        })}

        {profiles.length < 6 && (
          <button
            data-focusable="true"
            className="nf-profile-card"
            onClick={() => {
              sound('select');
              setNewName('');
              setNewColor(AVATAR_COLORS[profiles.length % AVATAR_COLORS.length]);
              setNewIsKids(false);
              setCreating(true);
            }}
          >
            <div className="nf-profile-avatar-ring">
              <div className="nf-profile-avatar" style={{ background: '#1E1E24', fontSize: 82, color: 'var(--nf-secondary)' }}>
                +
              </div>
            </div>
            <div className="nf-profile-name">Add profile</div>
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 22, marginTop: 28 }}>
        <button
          data-focusable="true"
          className={`nf-chip ${manageMode ? 'active' : ''}`}
          onClick={() => setManageMode((m) => !m)}
        >
          {manageMode ? 'Done managing' : 'Manage profiles'}
        </button>
      </div>

      <p style={{ position: 'absolute', bottom: 48, color: 'var(--nf-tertiary)', fontSize: 24 }}>
        {t(lang, 'holdToManage')}
      </p>

      {/* Create Profile Modal */}
      {creating && (
        <div className="nf-modal-backdrop" onClick={() => setCreating(false)}>
          <div className="nf-quickpick-modal" style={{ width: 820 }} onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-quickpick-title">Create profile</h2>
            <input
              className="nf-text-input"
              placeholder="Profile name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <div className="nf-chip-row">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  data-focusable="true"
                  onClick={() => setNewColor(c)}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: '50%',
                    background: c,
                    border: newColor === c ? '5px solid #FFFFFF' : '3px solid transparent',
                  }}
                />
              ))}
            </div>
            <button
              data-focusable="true"
              className={`nf-chip ${newIsKids ? 'active' : ''}`}
              onClick={() => setNewIsKids((k) => !k)}
              style={{ alignSelf: 'flex-start' }}
            >
              {newIsKids ? '✓ KIDS profile (Age limit: TP)' : 'Make KIDS profile'}
            </button>
            <div style={{ display: 'flex', gap: 18 }}>
              <button
                data-focusable="true"
                className="nf-btn-play accent"
                onClick={() => {
                  createProfile(newName, newColor, newIsKids);
                  setCreating(false);
                  showToast('Profile created');
                }}
              >
                Save
              </button>
              <button data-focusable="true" className="nf-btn-secondary" onClick={() => setCreating(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div className="nf-modal-backdrop" onClick={() => setEditing(null)}>
          <div className="nf-quickpick-modal" style={{ width: 900 }} onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-quickpick-title">Edit {editing.name}</h2>
            <input
              className="nf-text-input"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 24, color: 'var(--nf-secondary)' }}>Age limit</div>
              <div className="nf-chip-row">
                <button
                  data-focusable="true"
                  className={`nf-chip ${editing.ageLimit === null ? 'active' : ''}`}
                  onClick={() => setEditing({ ...editing, ageLimit: null })}
                >
                  None
                </button>
                {AGE_LEVEL_ORDER.map((lvl: AgeLevel) => (
                  <button
                    key={lvl}
                    data-focusable="true"
                    className={`nf-chip ${editing.ageLimit === lvl ? 'active' : ''}`}
                    onClick={() => setEditing({ ...editing, ageLimit: lvl })}
                  >
                    {AGE_LEVEL_LABEL[lvl]}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 24, color: 'var(--nf-secondary)' }}>
                Parental PIN (4 digits, blank to keep current)
              </div>
              <input
                className="nf-text-input"
                type="password"
                maxLength={4}
                placeholder={editing.pinEnabled ? 'PIN active — enter 4 digits to replace' : 'Optional 4-digit PIN'}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              <button
                data-focusable="true"
                className="nf-btn-play accent"
                onClick={() => {
                  const next: UserProfile = {
                    ...editing,
                    ...(newPin.length === 4 ? { pinEnabled: true, localPinHash: newPin } : {}),
                  };
                  updateProfile(next);
                  setEditing(null);
                  showToast('Profile saved');
                }}
              >
                Save changes
              </button>
              {editing.pinEnabled && (
                <button
                  data-focusable="true"
                  className="nf-btn-secondary"
                  onClick={() => {
                    updateProfile({ ...editing, pinEnabled: false, localPinHash: undefined });
                    setEditing(null);
                    showToast('PIN removed');
                  }}
                >
                  Remove PIN
                </button>
              )}
              {!editing.isPrimary && (
                <button
                  data-focusable="true"
                  className="nf-btn-secondary"
                  style={{ color: '#FF6B6B' }}
                  onClick={() => {
                    deleteProfile(editing.id);
                    setEditing(null);
                    showToast('Profile deleted');
                  }}
                >
                  Delete profile
                </button>
              )}
              <button data-focusable="true" className="nf-btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PIN Unlock Modal */}
      {pinPrompt && (
        <div className="nf-modal-backdrop" onClick={() => setPinPrompt(null)}>
          <div className="nf-quickpick-modal" style={{ width: 640, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-quickpick-title">Enter PIN for {pinPrompt.profile.name}</h2>
            <input
              className="nf-text-input"
              type="password"
              maxLength={4}
              autoFocus
              style={{ textAlign: 'center', fontSize: 48, letterSpacing: 18 }}
              value={pinPrompt.input}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                setPinPrompt({ ...pinPrompt, input: v });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handlePinSubmit();
              }}
            />
            <div style={{ display: 'flex', gap: 18, justifyContent: 'center' }}>
              <button data-focusable="true" className="nf-btn-play accent" onClick={handlePinSubmit}>
                Unlock
              </button>
              <button data-focusable="true" className="nf-btn-secondary" onClick={() => setPinPrompt(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
