import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { WhatsAppButton } from "./whatsapp-button";

export const metadata: Metadata = {
  title: "Kids Products Wholesale from Dubai | Dubai Wholesale Hub",
  description:
    "Wholesale kids clothes, shoes, baby accessories and toys sourced from Dubai. Contact Dubai Wholesale Hub for designs, quantities and quotations.",
};

const categories = [
  {
    name: "Kids Clothes",
    image: "/kids-wholesale/kids-clothes.jpg",
    description: "Boys' and girls' clothing, jeans, sets and more.",
    category: "kids_clothes" as const,
  },
  {
    name: "Kids Shoes",
    image: "/kids-wholesale/kids-shoes.jpg",
    description: "Sneakers, casual shoes and assorted footwear.",
    category: "kids_shoes" as const,
  },
  {
    name: "Baby Accessories",
    image: "/kids-wholesale/baby-accessories.jpg",
    description: "Baby care, feeding and everyday essentials.",
    category: "baby_accessories" as const,
  },
  {
    name: "Kids Toys",
    image: "/kids-wholesale/kids-toys.jpg",
    description: "Assorted toys, play products and gift items.",
    category: "kids_toys" as const,
  },
];

export default function KidsWholesalePage() {
  return (
    <main className="min-h-screen bg-white pb-24 text-slate-900 md:pb-0">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-extrabold tracking-tight">
            Dubai<span className="text-orange-600">Wholesale</span>Hub
          </Link>
          <span className="text-xs font-semibold text-slate-500">
            DUBAI, UAE
          </span>
        </div>
      </header>

      <section className="bg-gradient-to-b from-orange-50 to-white px-4 pb-10 pt-10 text-center sm:px-6 sm:pt-16">
        <div className="mx-auto max-w-5xl">
          <span className="inline-flex rounded-full bg-orange-100 px-4 py-2 text-xs font-bold uppercase tracking-wide text-orange-700">
            Wholesale Buyers & Resellers
          </span>

          <h1 className="mx-auto mt-5 max-w-4xl text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Kids Products
            <span className="block text-orange-600">
              Wholesale from Dubai
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Source kids clothes, shoes, baby accessories and toys
            for your shop or wholesale business.
            Explore our product categories and request a quotation.
          </p>

          <p className="mt-4 text-sm font-bold text-orange-700">
            BULK ORDERS • IMPORTERS • SHOP OWNERS • RESELLERS
          </p>

          <div className="mx-auto mt-7 max-w-sm">
            <WhatsAppButton
              placement="hero"
              className="w-full"
              label="Enquire on WhatsApp"
            />
          </div>
        </div>
      </section>

      <section className="bg-slate-50 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 text-center">
            <h2 className="text-2xl font-extrabold sm:text-3xl">
              Explore Our Wholesale Categories
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Select a category to ask about available designs,
              wholesale prices and minimum quantities.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {categories.map((item) => (
              <article
                key={item.category}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="relative aspect-square w-full bg-white">
                  <Image
                    src={item.image}
                    alt={`${item.name} wholesale product poster`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1200px) 50vw, 550px"
                    className="object-contain"
                  />
                </div>

                <div className="p-5">
                  <h3 className="text-xl font-bold">{item.name}</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {item.description}
                  </p>

                  <WhatsAppButton
                    placement="category"
                    category={item.category}
                    label={`Ask Prices - ${item.name}`}
                    className="mt-5 w-full"
                  />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-14 text-center sm:px-6">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-extrabold sm:text-3xl">
            Request Your Wholesale Quotation
          </h2>

          <p className="mt-4 leading-7 text-slate-600">
            Send us your destination country, product category,
            preferred designs and approximate order quantity.
            Our team will check availability and provide pricing.
          </p>

          <div className="mx-auto mt-7 max-w-sm">
            <WhatsAppButton
              placement="bottom"
              className="w-full"
              label="Request a Wholesale Quotation"
            />
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 px-4 py-6 text-center text-sm text-slate-500">
        Dubai Wholesale Hub | Dubai, United Arab Emirates
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-2xl backdrop-blur md:hidden">
        <div className="mx-auto max-w-lg">
          <WhatsAppButton
            placement="sticky"
            label="Get Wholesale Prices on WhatsApp"
            className="w-full"
          />
        </div>
      </div>
    </main>
  );
}
