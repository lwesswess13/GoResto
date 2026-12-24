interface RestaurantJsonLdProps {
  restaurant: {
    name: string;
    descriptionFr?: string | null;
    slug: string;
    phone: string;
    address: string;
    priceRange: number;
    latitude?: number | null;
    longitude?: number | null;
    commune: {
      nameFr: string;
      wilaya: {
        nameFr: string;
      };
    };
    photos?: { url: string }[];
  };
}

export function RestaurantJsonLd({ restaurant }: RestaurantJsonLdProps) {
  const baseUrl = process.env.AUTH_URL || "https://goresto.dz";

  const schemaData = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: restaurant.name,
    description:
      restaurant.descriptionFr ||
      `Restaurant ${restaurant.name} à ${restaurant.commune.nameFr}, Alger`,
    url: `${baseUrl}/restaurant/${restaurant.slug}`,
    telephone: restaurant.phone,
    servesCuisine: "Cuisine algérienne & méditerranéenne",
    acceptsReservations: "True",
    priceRange: "$".repeat(restaurant.priceRange),
    currenciesAccepted: "DZD",
    paymentAccepted: "Cash, CIB, Edahabia",
    address: {
      "@type": "PostalAddress",
      streetAddress: restaurant.address,
      addressLocality: restaurant.commune.nameFr,
      addressRegion: restaurant.commune.wilaya.nameFr || "Alger",
      addressCountry: "DZ",
    },
    ...(restaurant.latitude && restaurant.longitude
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: restaurant.latitude,
            longitude: restaurant.longitude,
          },
        }
      : {}),
    ...(restaurant.photos && restaurant.photos.length > 0
      ? { image: restaurant.photos.map((p) => p.url) }
      : {}),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schemaData).replace(/</g, "\\u003c"),
      }}
    />
  );
}
