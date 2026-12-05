/**
 * The WordPress controls of the design system (window.SubtleFormsExtend.ui)
 */
import { useState } from 'react';
import {
  Button,
  IconButton,
  TextControl,
  TextareaControl,
  NumberControl,
  SelectControl,
  ComboboxControl,
  CheckboxControl,
  RadioControl,
  ToggleControl,
  DateTimePicker,
  ColorPicker,
} from '../ui/controls';

export default {
  title: 'Components/Controls',
  tags: ['autodocs'],
};

const options = [
  { label: 'One', value: 'one' },
  { label: 'Two', value: 'two' },
];

function All() {
  const [text, setText] = useState('Text');
  const [area, setArea] = useState('Longer text');
  const [num, setNum] = useState(3);
  const [select, setSelect] = useState('one');
  const [combo, setCombo] = useState('one');
  const [check, setCheck] = useState(true);
  const [radio, setRadio] = useState('one');
  const [toggle, setToggle] = useState(false);
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 420 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button variant='primary'>Button</Button>
        <IconButton label='Settings' />
      </div>
      <TextControl label='TextControl' value={text} onChange={setText} />
      <TextareaControl label='TextareaControl' value={area} onChange={setArea} />
      <NumberControl label='NumberControl' value={num} onChange={setNum} />
      <SelectControl label='SelectControl' value={select} options={options} onChange={setSelect} />
      <ComboboxControl label='ComboboxControl' value={combo} options={options} onChange={setCombo} />
      <CheckboxControl label='CheckboxControl' checked={check} onChange={setCheck} />
      <RadioControl label='RadioControl' selected={radio} options={options} onChange={setRadio} />
      <ToggleControl label='ToggleControl' checked={toggle} onChange={setToggle} />
      <DateTimePicker currentDate='2026-12-05T10:00:00' onChange={() => {}} />
      <ColorPicker color='#2271b1' onChange={() => {}} />
    </div>
  );
}

export const AllControls = { render: () => <All /> };
