import React from 'react';

// Code 39 character patterns (narrow=1, wide=3)
// Each pattern is 9 elements: bar, space, bar, space, bar, space, bar, space, bar
// 1 = wide, 0 = narrow
const CODE39_PATTERNS: Record<string, string> = {
  '0': '001100100',
  '1': '100010001',
  '2': '010010001',
  '3': '110000001',
  '4': '000110001',
  '5': '100100001',
  '6': '010100001',
  '7': '000001101',
  '8': '100001001',
  '9': '010001001',
  'A': '100000100',
  'B': '010000100',
  'C': '110000000',
  'D': '000010100',
  'E': '100010100',
  'F': '010010100',
  'G': '000000110',
  'H': '100000110',
  'I': '010000110',
  'J': '000100110',
  'K': '100000001',
  'L': '010000001',
  'M': '110000001',
  'N': '000010001',
  'O': '100010001',
  'P': '010010001',
  'Q': '000001001',
  'R': '100001001',
  'S': '010001001',
  'T': '000101001',
  'U': '100000010',
  'V': '010000010',
  'W': '110000010',
  'X': '000010010',
  'Y': '100010010',
  'Z': '010010010',
  '-': '000000101',
  '.': '100000101',
  ' ': '010000101',
  '$': '000101010',
  '/': '100100101',
  '+': '010100101',
  '%': '000110101',
  '*': '000101010', // start/stop
};

interface Barcode39Props {
  value: string;
  width?: number;
  height?: number;
  showText?: boolean;
  className?: string;
}

export const Barcode39: React.FC<Barcode39Props> = ({ value, width = 200, height = 60, showText = true, className = '' }) => {
  // Validate characters
  const upperValue = value.toUpperCase();
  const validChars = upperValue.split('').every(c => CODE39_PATTERNS[c] !== undefined);
  
  if (!validChars || !upperValue) {
    return (
      <div className={`barcode-error ${className}`}>
        <span style={{ color: 'red', fontSize: '12px' }}>Código inválido para Code 39</span>
      </div>
    );
  }

  // Add start/stop asterisks
  const fullValue = `*${upperValue}*`;
  
  // Calculate total width
  const narrow = 2;
  const wide = 6;
  const gap = narrow; // gap between characters
  
  let totalWidth = 0;
  for (const char of fullValue) {
    const pattern = CODE39_PATTERNS[char];
    for (let i = 0; i < 9; i++) {
      totalWidth += pattern[i] === '1' ? wide : narrow;
    }
    totalWidth += gap; // inter-character gap
  }
  
  // Generate SVG bars
  const bars: { x: number; width: number }[] = [];
  let x = 0;
  
  for (const char of fullValue) {
    const pattern = CODE39_PATTERNS[char];
    for (let i = 0; i < 9; i++) {
      const isBar = i % 2 === 0; // even indices are bars, odd are spaces
      const w = pattern[i] === '1' ? wide : narrow;
      if (isBar) {
        bars.push({ x, width: w });
      }
      x += w;
    }
    x += gap; // inter-character gap
  }
  
  const svgWidth = x;
  const scale = width / svgWidth;
  
  return (
    <div className={`barcode-container ${className}`} style={{ display: 'inline-block' }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${svgWidth} ${height}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        {bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={0}
            width={bar.width}
            height={height * 0.8}
            fill="black"
          />
        ))}
      </svg>
      {showText && (
        <div style={{ textAlign: 'center', fontSize: '12px', fontFamily: 'monospace', marginTop: '4px' }}>
          {value}
        </div>
      )}
    </div>
  );
};

export default Barcode39;
