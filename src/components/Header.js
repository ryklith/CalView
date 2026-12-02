import React from 'react';
import styled from 'styled-components';
import { IconButton, Spinner } from './ui';

const Bar = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 12px;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 1.4rem;
  font-weight: 700;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Actions = styled.div`
  display: flex;
  gap: 8px;
  flex-shrink: 0;
`;

const Plus = styled.span`
  font-size: 1.5rem;
  line-height: 1;
  font-weight: 400;
`;

function Header({ title, refreshing, onRefresh, onOpenGrid, editingEnabled, isEditor, onLock, onCreate }) {
  return (
    <Bar>
      <Title>{title}</Title>
      <Actions>
        {isEditor && (
          <IconButton onClick={onCreate} aria-label="Neuer Termin" title="Neuer Termin">
            <Plus>+</Plus>
          </IconButton>
        )}
        <IconButton onClick={onOpenGrid} aria-label="Datum wählen" title="Datum wählen">
          📅
        </IconButton>
        <IconButton onClick={onRefresh} disabled={refreshing} aria-label="Aktualisieren" title="Aktualisieren">
          <Spinner $spinning={refreshing}>↻</Spinner>
        </IconButton>
        {editingEnabled && (
          <IconButton
            onClick={onLock}
            $active={isEditor}
            aria-label={isEditor ? 'Bearbeitungsmodus' : 'Bearbeiten freischalten'}
            title={isEditor ? 'Bearbeitungsmodus' : 'Bearbeiten freischalten'}
          >
            {isEditor ? '🔓' : '🔒'}
          </IconButton>
        )}
      </Actions>
    </Bar>
  );
}

export default Header;
