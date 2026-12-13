import React from 'react';

export const PatternBorder: React.FC<{ height?: number }> = ({ height = 10 }) => {
  return (
    <div
      aria-hidden="true"
      style={{
        height: `${height}px`,
        width: '100%',
        backgroundColor: '#3B2417',
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='10' viewBox='0 0 36 10'%3E%3Crect width='36' height='10' fill='%233B2417'/%3E%3Cpolygon points='0,5 6,0 12,5 6,10' fill='%23C6892B'/%3E%3Cpolygon points='12,5 18,0 24,5 18,10' fill='%232F6B4F'/%3E%3Cpolygon points='24,5 30,0 36,5 30,10' fill='%23FBF5EA'/%3E%3Ccircle cx='6' cy='5' r='1.5' fill='%233B2417'/%3E%3Ccircle cx='18' cy='5' r='1.5' fill='%23FBF5EA'/%3E%3Ccircle cx='30' cy='5' r='1.5' fill='%233B2417'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: '36px 100%',
      }}
    />
  );
};
