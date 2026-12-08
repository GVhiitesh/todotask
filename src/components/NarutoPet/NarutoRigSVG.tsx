import type { PetAnimationState } from './petEngine';

interface NarutoRigSVGProps {
  state: PetAnimationState;
  sageUnlocked: boolean;
  size?: number;
}

export function NarutoRigSVG({
  state,
  sageUnlocked,
  size = 148,
}: NarutoRigSVGProps) {
  const isSage = state === 'SAGE_MODE' || sageUnlocked;
  const isShadowClone = state === 'SHADOW_CLONE';
  const isRasengan = state === 'RASENGAN';
  const isSleeping = state === 'SLEEPING';
  const isDisappointed = state === 'DISAPPOINTED';

  return (
    <div
      style={{ width: isShadowClone ? size * 1.48 : size, height: size }}
      className="naruto-stage relative flex items-end justify-center select-none"
    >
      {/* Ground contact shadow */}
      <div
        className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-black/20 blur-[3px]"
        style={{ width: size * 0.56, height: 10 }}
      />

      {/* Sage Mode glowing orange aura */}
      {isSage && (
        <div
          className="naruto-sage-aura pointer-events-none absolute inset-2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(249,115,22,0.34) 0%, rgba(251,146,60,0.12) 55%, rgba(249,115,22,0) 75%)',
          }}
        />
      )}

      {/* Shadow Clones */}
      {isShadowClone && (
        <img
          src="/naruto-pet.png"
          alt="Naruto Shadow Clone"
          draggable={false}
          className="naruto-svg-clone pointer-events-none absolute bottom-2 left-0 w-[60%] object-contain opacity-90 drop-shadow-md"
        />
      )}

      {/* Main 3D Chibi Naruto Sprite */}
      <div
        style={{ width: size, height: size }}
        className={`naruto-body-rig relative z-10 flex items-end justify-center naruto-state-${state.toLowerCase()}`}
      >
        <img
          src="/naruto-pet.png"
          alt="Naruto"
          draggable={false}
          className={`h-full w-full cursor-pointer object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.18)] transition-all duration-300 ${
            isSleeping
              ? 'brightness-90 saturate-90'
              : isDisappointed
                ? 'saturate-75'
                : ''
          }`}
        />

        {/* Rasengan glowing spinning orb at his hand */}
        {isRasengan && (
          <div
            className="naruto-rasengan-orb pointer-events-none absolute"
            style={{
              right: '4%',
              bottom: '18%',
              width: size * 0.28,
              height: size * 0.28,
              borderRadius: '9999px',
              background:
                'radial-gradient(circle, #ffffff 0%, #bae6fd 35%, #38bdf8 70%, rgba(2,132,199,0) 100%)',
              boxShadow: '0 0 18px 6px rgba(56, 189, 248, 0.75)',
            }}
          />
        )}
      </div>

      {isShadowClone && (
        <img
          src="/naruto-pet.png"
          alt="Naruto Shadow Clone"
          draggable={false}
          className="naruto-svg-clone pointer-events-none absolute bottom-2 right-0 w-[60%] object-contain opacity-90 drop-shadow-md"
        />
      )}
    </div>
  );
}
