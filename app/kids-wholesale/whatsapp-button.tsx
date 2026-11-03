"use client";

type Category =
  | "kids_products"
  | "kids_clothes"
  | "kids_shoes"
  | "baby_accessories"
  | "kids_toys";

type Props = {
  placement: "hero" | "bottom" | "category" | "sticky";
  category?: Category;
  label?: string;
  className?: string;
};

const messages: Record<Category, string> = {
  kids_products:
    "Hello Dubai Wholesale Hub, I'm interested in kids products wholesale. Please share available products, MOQ and prices.",
  kids_clothes:
    "Hello Dubai Wholesale Hub, I'm interested in wholesale kids clothes. Please share available designs, MOQ and prices.",
  kids_shoes:
    "Hello Dubai Wholesale Hub, I'm interested in wholesale kids shoes. Please share available designs, MOQ and prices.",
  baby_accessories:
    "Hello Dubai Wholesale Hub, I'm interested in wholesale baby accessories. Please share available products, MOQ and prices.",
  kids_toys:
    "Hello Dubai Wholesale Hub, I'm interested in wholesale kids toys. Please share available products, MOQ and prices.",
};

export function WhatsAppButton({
  placement,
  category = "kids_products",
  label = "Get Wholesale Prices on WhatsApp",
  className = "",
}: Props) {
  const url =
    "https://wa.me/971559319338?text=" +
    encodeURIComponent(messages[category]);

  function handleClick() {
    const analyticsWindow = window as typeof window & {
      gtag?: (...args: unknown[]) => void;
    };

    analyticsWindow.gtag?.("event", "whatsapp_click", {
      page_name: "kids_wholesale",
      button_placement: placement,
      product_category: category,
    });
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-center text-sm font-bold text-white shadow-md transition hover:bg-green-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
      >
        <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3a8.5 8.5 0 0 1 8.5 8.5Z" />
        <path d="M9 9.5c.6 2.5 2 3.9 4.5 4.5l1.5-1 2 1.5c-.6 1.7-1.8 2.3-3.5 1.8-3.5-1-5.8-3.3-6.8-6.8-.5-1.7.1-2.9 1.8-3.5L9 9.5Z" />
      </svg>
      {label}
    </a>
  );
}
