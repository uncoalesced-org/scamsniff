// Engineered by uncoalesced
interface ScamSniffMarkProps {
  size?: number;
  framed?: boolean;
}

export function ScamSniffMark({ size = 40, framed = true }: ScamSniffMarkProps) {
  const src = framed ? '/assets/logo/scamsniff-mark.svg' : '/assets/logo/scamsniff-mark-transparent.svg';
  return (
    <img
      src={src}
      alt="ScamSniffer 18x18 mosaic exclamation mark"
      width={size}
      height={size}
      className="block shrink-0 rounded-sm border border-border-dark"
    />
  );
}
