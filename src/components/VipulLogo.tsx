import React from 'react';

export const VipulLogo = ({ className = "w-auto h-10", showText = true }: { className?: string, showText?: boolean }) => (
  <div className={`flex items-center justify-center ${className}`}>
    <svg viewBox={showText ? "0 0 1150 120" : "10 0 130 115"} className="w-full h-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* V Shape */}
      <path d="M 25 15 L 60 100 L 90 45" stroke="#0a1275" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 85 100 L 125 15" stroke="#e30713" strokeWidth="22" strokeLinecap="round" />
      
      {/* Text Part */}
      {showText && (
        <>
          <text x="150" y="32" fill="#333" fontSize="24" fontFamily="Arial, sans-serif">Redefining Insurance Services...</text>
          <text x="150" y="90" fontSize="56" fontFamily="Arial, sans-serif" fontWeight="bold">
            <tspan fill="#0a1275">Vipul </tspan>
            <tspan fill="#e30713">Insurance </tspan>
            <tspan fill="#0a1275">Brokers Pvt. Ltd.</tspan>
          </text>
        </>
      )}
    </svg>
  </div>
);
