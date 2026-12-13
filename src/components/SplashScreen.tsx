import React from 'react';

export const TOURNY_CALC_APP_LOGO =
  './assets/aistudio/IMG_20261206_144952_29210acc.jpg';

interface SplashScreenProps {
  fadingOut: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ fadingOut }) => {
  return (
    <div
      className={`fixed inset-0 z-[100] flex min-h-screen min-h-dvh w-full flex-col items-center justify-center bg-[#0f172a] px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="TournyCalc loading screen"
    >
      <div className="flex flex-col items-center justify-center text-center animate-splash-fade-in">
        <div className="relative rounded-[28px] p-1 bg-gradient-to-b from-amber-400/35 via-amber-500/15 to-transparent shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
          <img
            src={TOURNY_CALC_APP_LOGO}
            alt="TournyCalc"
            className="h-44 w-44 sm:h-52 sm:w-52 rounded-[24px] object-cover block select-none"
          />
        </div>
        <p className="mt-5 font-display text-sm sm:text-base font-semibold tracking-[0.22em] uppercase text-amber-400 drop-shadow-[0_2px_10px_rgba(245,158,11,0.28)]">
          Powered by D.A.G
        </p>
      </div>
    </div>
  );
};
