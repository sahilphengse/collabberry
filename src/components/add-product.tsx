import { addProduct } from '@/app/actions/catalogue';
import { CATEGORIES, CHANNELS, label } from '@/lib/constants';
import { ActionForm } from './ui/action-form';
import { Field, Select } from './ui/fields';

export const CHANNEL_OPTIONS = CHANNELS.map((c) => [c, label(c)] as const);

export function AddProduct() {
  return (
    <ActionForm action={addProduct} submit="Add product" resetOnSuccess className="grid gap-5 sm:grid-cols-2 [&>button]:justify-self-start">
      <Field label="Product name" name="name" required maxLength={160} />
      <Select label="Category" name="category" options={CATEGORIES.map((c) => [c, label(c)] as const)} />
      <Select label="Store" name="channel" options={CHANNEL_OPTIONS} />
      <Field label="Product page link" name="url" type="url" required placeholder="https://" />
    </ActionForm>
  );
}
