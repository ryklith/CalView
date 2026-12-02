import React, { useEffect, useRef } from 'react';
import styled, { css, keyframes } from 'styled-components';

// Shared visual building blocks. Colors follow the existing dark theme:
// page #121212, surfaces #1e1e1e, controls #2a2a2a/#333, accent #4ea8ff.

// ---- Modal ---------------------------------------------------------------

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  z-index: ${({ $layer }) => 100 + $layer * 10};
  display: flex;
  align-items: flex-end;
  justify-content: center;

  @media (min-width: 700px) {
    align-items: center;
  }
`;

const Panel = styled.div`
  background: #1e1e1e;
  color: white;
  width: 100%;
  max-width: ${({ $maxWidth }) => $maxWidth}px;
  max-height: 92vh;
  overflow-y: auto;
  border-radius: 16px 16px 0 0;
  padding: ${({ $compact }) => ($compact ? '16px' : '24px 20px 28px')};
  box-sizing: border-box;
  box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.4);

  @media (min-width: 700px) {
    border-radius: 12px;
    padding: ${({ $compact }) => ($compact ? '16px' : '28px')};
    box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
  }
`;

// Open modals, innermost last: Escape closes only the top one.
const openModals = [];

// closeOnBackdrop: false for forms, where a stray tap must not throw away
// what was typed.
export function Modal({ onClose, children, maxWidth = 560, compact = false, layer = 0, label, closeOnBackdrop = true }) {
  const token = useRef({});
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const me = token.current;
    openModals.push(me);
    const handler = (e) => {
      if (e.key === 'Escape' && openModals[openModals.length - 1] === me) onCloseRef.current();
    };
    document.addEventListener('keydown', handler);
    return () => {
      document.removeEventListener('keydown', handler);
      openModals.splice(openModals.indexOf(me), 1);
    };
  }, []);

  return (
    <Backdrop
      $layer={layer}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <Panel role="dialog" aria-modal="true" aria-label={label} $maxWidth={maxWidth} $compact={compact}>
        {children}
      </Panel>
    </Backdrop>
  );
}

export const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
`;

export const ModalTitle = styled.h2`
  margin: 0;
  font-size: 1.35rem;
  line-height: 1.3;
  font-weight: 700;
  overflow-wrap: break-word;
  min-width: 0;
`;

const CloseX = styled.button`
  background: none;
  border: none;
  color: #aaa;
  font-size: 1.6rem;
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
  flex-shrink: 0;

  &:hover {
    color: white;
  }
`;

export function CloseButton({ onClick }) {
  return (
    <CloseX type="button" onClick={onClick} aria-label="Schließen">
      ×
    </CloseX>
  );
}

// ---- Buttons -------------------------------------------------------------

const variants = {
  primary: css`
    background: #4ea8ff;
    border-color: #4ea8ff;
    color: #0b1a2a;
    &:hover:not(:disabled) {
      background: #6cb8ff;
      border-color: #6cb8ff;
    }
  `,
  secondary: css`
    background: #2a2a2a;
    border-color: #333;
    color: #ddd;
    &:hover:not(:disabled) {
      background: #333;
      color: white;
    }
  `,
  danger: css`
    background: #3a1f1f;
    border-color: #5a2a2a;
    color: #f5b8b8;
    &:hover:not(:disabled) {
      background: #4a2525;
      color: #ffd0d0;
    }
  `,
};

export const Button = styled.button`
  border: 1px solid;
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 0.95rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
  ${({ $variant = 'secondary' }) => variants[$variant]}

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const ButtonRow = styled.div`
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;
`;

export const IconButton = styled.button`
  background: ${({ $active }) => ($active ? '#16304a' : '#2a2a2a')};
  border: 1px solid ${({ $active }) => ($active ? '#2e5f8f' : '#333')};
  color: ${({ $active }) => ($active ? '#9fd0ff' : '#ddd')};
  width: 40px;
  height: 40px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 1.1rem;
  font-family: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, color 0.15s;

  &:hover:not(:disabled) {
    background: ${({ $active }) => ($active ? '#1b3a59' : '#333')};
    color: white;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

export const Spinner = styled.span`
  display: inline-block;
  animation: ${({ $spinning = true }) => ($spinning ? spin : 'none')} 0.9s linear infinite;
`;

// ---- Form controls ---------------------------------------------------------

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  min-width: 0;
`;

export const Label = styled.label`
  color: #888;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
`;

const control = css`
  background: #121212;
  border: 1px solid ${({ $invalid }) => ($invalid ? '#a04545' : '#333')};
  border-radius: 8px;
  color: #eee;
  font-family: inherit;
  font-size: 1rem;
  padding: 10px 12px;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: #4ea8ff;
  }

  &:disabled {
    color: #777;
    border-color: #2a2a2a;
  }
`;

export const Input = styled.input`
  ${control}
  min-height: 44px;
`;

export const TextArea = styled.textarea`
  ${control}
  min-height: 96px;
  resize: vertical;
  line-height: 1.45;
`;

export const FieldError = styled.div`
  color: #f5b8b8;
  font-size: 0.85rem;
`;

export const Hint = styled.div`
  color: #999;
  font-size: 0.85rem;
  line-height: 1.4;
`;

export const ErrorBanner = styled.div`
  background: #3a1f1f;
  color: #f5b8b8;
  border: 1px solid #5a2a2a;
  border-radius: 8px;
  padding: 12px 14px;
  font-size: 0.9rem;
  line-height: 1.4;
`;
