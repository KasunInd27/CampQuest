import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { Modal, ModalHeader, ModalBody, ModalFooter } from './Modal';
import { Button } from './Button';

/**
 * Confirmation dialog built on the shared Modal primitive.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  children,
}) {
  const isDanger = variant === 'danger';

  const icon = (
    <div
      className={
        isDanger
          ? 'w-10 h-10 rounded-xl bg-danger/15 text-red-400 flex items-center justify-center'
          : 'w-10 h-10 rounded-xl bg-trail-lime/15 text-trail-lime flex items-center justify-center'
      }
      aria-hidden="true"
    >
      {isDanger ? <AlertTriangle className="w-5 h-5" /> : <Info className="w-5 h-5" />}
    </div>
  );

  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} size="md">
      <ModalHeader title={title} icon={icon} onClose={loading ? undefined : onClose} />
      <ModalBody className="space-y-4">
        {description && <p className="cq-body-sm leading-relaxed">{description}</p>}
        {children}
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={isDanger ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
