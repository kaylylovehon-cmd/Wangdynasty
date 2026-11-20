import React from 'react';
import type { StoreDef } from '../types';

interface StoreLogoProps {
  store: StoreDef;
  sizeClass?: string;
}

export const StoreLogo: React.FC<StoreLogoProps> = ({
  store,
  sizeClass = 'w-11 h-11',
}) => {
  if (store?.logo) {
    return (
      <img
        src={store.logo}
        alt={store.name}
        className={`${sizeClass} object-contain rounded-xl shrink-0`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
    );
  }
  return <span className="text-3xl shrink-0">{store?.icon || '🏪'}</span>;
};
