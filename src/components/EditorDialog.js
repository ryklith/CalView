import React from 'react';
import styled from 'styled-components';
import { Modal, ModalHeader, ModalTitle, CloseButton, Button, ButtonRow, Hint } from './ui';

const Text = styled(Hint)`
  font-size: 0.95rem;
`;

// Shown when an editor taps the (unlocked) lock: who is logged in, and the
// way out, which also forgets the password on this device.
function EditorDialog({ username, onLogout, onClose }) {
  return (
    <Modal onClose={onClose} maxWidth={420} label="Bearbeitungsmodus">
      <ModalHeader>
        <ModalTitle>Bearbeitungsmodus</ModalTitle>
        <CloseButton onClick={onClose} />
      </ModalHeader>
      <Text>
        Angemeldet als <strong>{username}</strong>. Das Passwort bleibt in diesem Browser gespeichert, bis der
        Bearbeitungsmodus beendet wird.
      </Text>
      <ButtonRow>
        <Button type="button" $variant="danger" onClick={onLogout}>
          Bearbeitungsmodus beenden
        </Button>
      </ButtonRow>
    </Modal>
  );
}

export default EditorDialog;
