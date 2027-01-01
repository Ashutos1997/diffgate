import React from 'react';

export type GateLogoStatus = 'idle' | 'running' | 'blocked' | 'pass';

interface DiffGateLogoProps {
  size?: number;
  className?: string;
  /** Matches DS v2.4 GateLogoSM Rive state machine input (static SVG fallback until gate-logo.riv is added). */
  status?: GateLogoStatus;
}

export function DiffGateLogo({ size = 24, className, status = 'idle' }: DiffGateLogoProps) {
  const seamStroke = status === 'blocked' ? '#8e2420' : '#18181b';
  const outFill = status === 'blocked' ? '#ffffff' : '#e4f0e7';
  const outStroke = status === 'blocked' ? '#8e2420' : '#234d39';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      className={`dg-logo dg-logo--${status}${className ? ` ${className}` : ''}`}
      data-rive-sm="GateLogoSM"
      data-status={status}
      aria-hidden="true"
    >
      <polygon
        points="84,42 118,62 118,102 84,122 50,102 50,62"
        fill={status === 'running' ? '#e4f0e7' : '#f8e6e4'}
        stroke={status === 'running' ? '#234d39' : seamStroke}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <polygon
        points="84,134 118,154 118,194 84,214 50,194 50,154"
        fill="#f4f4f5"
        stroke={seamStroke}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <polygon
        points="172,88 206,108 206,148 172,168 138,148 138,108"
        fill={outFill}
        stroke={outStroke}
        strokeWidth="16"
        strokeLinejoin="round"
      />
      <line
        x1="118"
        y1="92"
        x2="138"
        y2="112"
        stroke={status === 'running' ? '#234d39' : seamStroke}
        strokeWidth="16"
        strokeLinecap="round"
      />
      <line
        x1="118"
        y1="164"
        x2="138"
        y2="144"
        stroke={outStroke}
        strokeWidth="16"
        strokeLinecap="round"
      />
    </svg>
  );
}
