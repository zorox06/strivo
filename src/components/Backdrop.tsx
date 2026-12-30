import Image from 'next/image';

/** A full-bleed photograph with a wide and a tall crop. */
export default function Backdrop({ wide, tall, position = '50% 50%', tallPosition = '50% 50%', className = '', children }: {
  wide: string; tall?: string; position?: string; tallPosition?: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 -z-10 overflow-hidden ${/(^| )-?!?top-/.test(className) ? '' : 'top-0'} ${/(^| )!?bottom-/.test(className) ? '' : 'bottom-0'} ${className}`}>
      <Image src={`/img/${wide}.jpg`} alt="" fill priority sizes="100vw" style={{ objectPosition: position }} className={`settle object-cover ${tall ? 'hidden md:block' : ''}`} />
      {tall && <Image src={`/img/${tall}.jpg`} alt="" fill priority sizes="100vw" style={{ objectPosition: tallPosition }} className="settle object-cover md:hidden" />}
      {children}
    </div>
  );
}
