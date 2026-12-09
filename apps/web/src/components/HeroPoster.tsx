/**
 * Sign-in poster, words only: "Move with purpose" set big in Anton.
 * Laid out in container units (cqw) so it scales with its column.
 * A photo can come back here later, once the owner has one to use.
 */
export function HeroPoster() {
  return (
    <div className="relative w-full max-w-[40rem] [container-type:inline-size]">
      <h2 className="sr-only">Move with purpose</h2>
      <div aria-hidden className="relative select-none">
        <p className="display split-text text-[38cqw] leading-[0.82] [--split:42%]">Move</p>
        <div className="mt-[2cqw] flex items-center gap-[3cqw]">
          <p className="display text-[15cqw] leading-none text-transparent [-webkit-text-stroke:0.4cqw_#ea580c]">With</p>
          <span className="theme-fixed h-[1.2cqw] flex-1 rounded-full bg-orange-600" />
        </div>
        <p className="display split-text mt-[2cqw] text-[29cqw] leading-[0.82] [--split:46%]">Purpose</p>
      </div>
    </div>
  );
}
