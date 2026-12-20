import Image from "next/image";
import Link from "next/link";

export function SammyNexBadge({
  subtle = false,
  showTermsLink = true,
}: {
  subtle?: boolean;
  showTermsLink?: boolean;
}) {
  return (
    <div className={`sammynex-badge ${subtle ? "subtle" : ""}`}>
      <div className="sammynex-brand-row">
        <Image
          src="/sammynex-logo-lockup.webp"
          alt="SammyNex Technology logo"
          width={44}
          height={44}
          style={{ borderRadius: "9px", objectFit: "contain", flexShrink: 0 }}
        />
        <div className="sammynex-copy">
          <div className="sammynex-powered">
            Powered by <strong>SammyNex Technology</strong>
          </div>
          <div className="sammynex-tagline">Bringing Ideas into Reality</div>
        </div>
      </div>
      {showTermsLink && (
        <Link href="/terms" className="sammynex-terms-link">
          Terms &amp; Conditions
        </Link>
      )}
    </div>
  );
}
