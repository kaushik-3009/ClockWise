import { cn } from '@/lib/cn';
import { Modal } from '@/components/ui/Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'default';
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} className="max-w-[420px]">
      <p className="mb-6 text-sm text-text-sub">{description}</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="button"
          data-autofocus
          onClick={onClose}
          className="btn-secondary w-full sm:w-auto sm:flex-1"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            'w-full sm:w-auto sm:flex-1',
            variant === 'danger' ? 'btn-danger-solid' : 'btn-primary'
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
