export const SAMPLE_PRESETS = [
  {
    id: "vague-saas",
    label: "Vague Client Email",
    projectName: "Client Portal MVP",
    requestText:
      "Hi! We need a modern, simple web portal for our consulting clients where they can log in, view their project updates, and download monthly PDF reports. Please make the UI really clean and intuitive. We also need an admin area so our team can upload files quickly. Ideally we launch ASAP, and our budget is reasonable. Can you send over a quote?",
    suggestedFollowUp:
      "We need email/password login plus Google SSO, role-based access for 3 admins and ~50 clients, and monthly PDF uploads up to 25MB stored securely. Target launch is June 15. Our marketing team will supply brand colors and copy by May 10; you handle hosting setup on Vercel + Supabase. Acceptance means all 5 test client accounts can log in and download reports without errors.",
  },
  {
    id: "agency-redesign",
    label: "Conflicting Redesign Request",
    projectName: "Boutique Storefront Redesign",
    requestText:
      "We want to redesign our online jewelry store with a sleek minimal look. Must support Shopify checkout and custom Stripe subscriptions, and load super fast on mobile. Keep it super simple with just 3 pages, though we also need a full blog, customer loyalty portal, wholesale pricing tier, and live chat widget. Need everything ready next month before our seasonal campaign.",
    suggestedFollowUp:
      "Let's drop the wholesale tier and loyalty portal for Phase 1. Keep Shopify checkout only (no Stripe subscriptions). Scope is Home, Catalog, Product Detail, and Blog. Launch target is 6 weeks from kickoff, and we will provide all product photos and copy.",
  },
  {
    id: "structured-brief",
    label: "Well-Defined Spec",
    projectName: "B2B Booking API & Dashboard",
    requestText:
      "Build a web booking dashboard using Next.js and a Python FastAPI backend for our 12 clinic locations. Confirmed features: (1) Staff login with email/password, (2) Patient appointment calendar with daily/weekly views, (3) Automated email reminders via SendGrid 24 hours before appointments, (4) CSV export of monthly bookings. Constraints: Must comply with standard TLS encryption and run on Render. Deadline: Beta release by August 30, 2026. Responsibilities: Our internal ops lead will supply clinic schedules and SendGrid API credentials by July 15; your team handles UI, backend API, and deployment. Acceptance criteria: All 12 clinic calendars load within 2 seconds and CSV exports match database booking counts.",
    suggestedFollowUp:
      "Confirmed that single-factor password login with rate limiting is acceptable for Beta, and no SMS notifications are required in Phase 1.",
  },
];
