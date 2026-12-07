/** Label and value pairs in a `<dl>`. Items with an empty value are skipped. */
export default function KeyValueList({ items = [] }) {
  const shown = items.filter((item) => item.value !== undefined && item.value !== null && item.value !== '');
  return (
    <dl className='sf-key-value-list'>
      {shown.map((item) => (
        <div className='sf-key-value-list__row' key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
