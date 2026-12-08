// Facts only Kat can supply. Fill these in before submitting the app for review:
// the pages show a visible "to fill in" marker while a value is empty.
export const LEGAL = {
  operator: 'Kai Ho', // the person or company running GameAkashic AI, e.g. "Jane Doe" or "Example Studio Ltd"
  contactEmail: 'khoa.ho2004@gmail.com', // an inbox you read, used for privacy and deletion requests
  jurisdiction: 'Australia', // the country or state whose law governs the Terms, e.g. "Victoria, Australia"
  hosting: 'Vercel (website) and Render (API, Singapore region)', // where the website and API run once public, e.g. "Vercel and Fly.io"
  effectiveDate: '8 December 2026',
};

export function Fill({ value, label }: { value: string; label: string }) {
  return value ? <>{value}</> : <mark className="lg-fill" title="Kat: fill this in src/lib/legal.tsx">[{label}]</mark>;
}

export function Contact() {
  return LEGAL.contactEmail
    ? <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
    : <Fill value="" label="contact email" />;
}
