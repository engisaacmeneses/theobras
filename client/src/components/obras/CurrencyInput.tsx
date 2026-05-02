import { useEffect, useState } from 'react';

type Props = {
  value: string;
  onChange: (numericString: string) => void;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
};

function formatBRL(num: number): string {
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function parseBRL(s: string): string {
  const onlyDigits = s.replace(/[^\d]/g, '');
  if (!onlyDigits) return '';
  const n = parseInt(onlyDigits, 10) / 100;
  return n.toString();
}

export default function CurrencyInput({ value, onChange, placeholder, className, readOnly }: Props) {
  const [display, setDisplay] = useState<string>('');

  useEffect(() => {
    const num = parseFloat(value);
    setDisplay(isNaN(num) || value === '' ? '' : formatBRL(num));
  }, [value]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const numeric = parseBRL(raw);
    onChange(numeric);
    if (numeric === '') {
      setDisplay('');
    } else {
      setDisplay(formatBRL(parseFloat(numeric)));
    }
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      value={display}
      onChange={handleChange}
      placeholder={placeholder ?? 'R$ 0,00'}
      readOnly={readOnly}
      className={className}
    />
  );
}
