import React, { useState } from 'react';
import styled from 'styled-components';
import { errorMessage } from '../editing/messages';
import { Modal, ModalHeader, ModalTitle, CloseButton, Button, ButtonRow, Field, Label, Input, Hint, ErrorBanner } from './ui';

const Intro = styled(Hint)`
  margin-bottom: 16px;
`;

const LoginError = styled(ErrorBanner)`
  margin-bottom: 8px;
`;

// Asks for the editor password (and the username, unless the instance
// configures one). `onLogin(username, password)` returns a promise that
// rejects if the server refuses. A real <form> with autocomplete hints lets
// password managers fill and remember it.
function LoginDialog({ presetUsername, notice, onLogin, onClose, layer = 0 }) {
  const [username, setUsername] = useState(presetUsername || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError(presetUsername ? 'Bitte das Passwort eingeben.' : 'Bitte Benutzername und Passwort eingeben.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} maxWidth={420} layer={layer} label="Bearbeiten freischalten">
      <form onSubmit={handleSubmit} noValidate>
        <ModalHeader>
          <ModalTitle>Bearbeiten freischalten</ModalTitle>
          <CloseButton onClick={onClose} />
        </ModalHeader>
        <Intro>{notice || 'Mit dem Bearbeitungs-Passwort können Termine angelegt, geändert und gelöscht werden.'}</Intro>

        {presetUsername ? (
          // Hidden but present, so password managers store the pair.
          <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        ) : (
          <Field>
            <Label htmlFor="login-username">Benutzername</Label>
            <Input
              id="login-username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={busy}
              autoFocus
            />
          </Field>
        )}

        <Field>
          <Label htmlFor="login-password">Passwort</Label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            $invalid={!!error}
            disabled={busy}
            autoFocus={!!presetUsername}
          />
        </Field>

        {error && <LoginError role="alert">{error}</LoginError>}

        <ButtonRow>
          <Button type="button" onClick={onClose} disabled={busy}>
            Abbrechen
          </Button>
          <Button type="submit" $variant="primary" disabled={busy}>
            {busy ? 'Prüfe…' : 'Freischalten'}
          </Button>
        </ButtonRow>
      </form>
    </Modal>
  );
}

export default LoginDialog;
