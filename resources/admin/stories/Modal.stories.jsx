/**
 * Modal and ConfirmModal Stories
 */
import Modal from '../ui/modals/Modal';
import ConfirmModal from '../ui/modals/ConfirmModal';

export default {
  title: 'Components/Modal',
  component: Modal,
  tags: ['autodocs'],
  argTypes: {
    size: { control: 'inline-radio', options: ['small', 'medium', 'large'] },
    onRequestClose: { action: 'closed' },
  },
};

const body = <p>Modal content goes here.</p>;

export const Small = { args: { title: 'Small (400px)', size: 'small', children: body } };
export const Medium = { args: { title: 'Medium (560px, default)', children: body } };
export const Large = { args: { title: 'Large (800px)', size: 'large', children: body } };

const confirmArgs = {
  title: 'Delete entries',
  message: 'Delete 12 entries? This cannot be undone.',
};

export const Confirm = {
  render: (args) => <ConfirmModal {...args} />,
  args: { ...confirmArgs, confirmLabel: 'Delete' },
  argTypes: { onConfirm: { action: 'confirmed' }, onCancel: { action: 'cancelled' } },
};

export const ConfirmDestructive = {
  ...Confirm,
  args: { ...confirmArgs, confirmLabel: 'Delete', destructive: true },
};

export const ConfirmBusy = {
  render: (args) => <ConfirmModal {...args} />,
  args: { ...confirmArgs, confirmLabel: 'Delete', destructive: true, onConfirm: () => new Promise(() => {}) },
  parameters: { docs: { description: { story: 'Press the confirm button: while onConfirm is pending it is busy and both buttons are disabled.' } } },
};
