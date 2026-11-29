import React from 'react';
import { useNavigate } from 'react-router-dom';

interface ServicesBannerProps {
  title?: string;
  subtitle?: string;
  image?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Services Banner - styled identically to HomeHeroBanner, but with the
 * Corporate Memphis illustration positioned on the LEFT and the copy on the RIGHT.
 */
export const ServicesBanner: React.FC<ServicesBannerProps> = ({
  title = 'Trusted Artisans & Home Services',
  subtitle = 'Vetted professionals at your doorstep',
  image = '/images/services/services_banner.png',
  onClick,
  className = '',
}) => {
  const navigate = useNavigate();
  const handleClick = onClick || (() => navigate('/services'));

  return (
    <div className={`w-full px-5 ${className}`}>
      <div
        onClick={handleClick}
        className="w-full h-[155px] rounded-[24px] bg-gradient-to-br from-[#3E1F0A] to-[#2a1406] relative overflow-hidden flex flex-row items-center p-5 shadow-clay cursor-pointer active:scale-[0.98] transition-transform"
      >
        {/* Illustration on the LEFT - mirroring the HomeHeroBanner */}
        <div className="absolute left-[-10px] top-[10%] w-[140px] h-[140px] flex items-center justify-center">
          <img
            src={image}
            alt=""
            className="w-full h-full object-contain drop-shadow-md select-none pointer-events-none"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>

        {/* Text on the RIGHT */}
        <div className="ml-auto w-[55%] z-10 flex flex-col justify-center">
          <span className="bg-[#E1AD01] text-[#3E1F0A] text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full mb-1.5 w-max">
            Coming Soon
          </span>
          <h2 className="text-[#E8DCC4] text-[19px] font-black tracking-tight leading-[25px]">
            {title}
          </h2>
          <p className="text-[#C4A88A] text-[11px] mt-1 font-medium leading-tight">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ServicesBanner;
